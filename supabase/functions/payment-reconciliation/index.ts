import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { getCorsHeaders } from '../_shared/cors.ts';
import { checkTransactionStatus, validateNPXAmount, type NPXConfig } from '../_shared/npx.ts';
import { verifyKhaltiTransaction, compareKhaltiAmount } from '../_shared/khalti.ts';

function getNPXConfig(): NPXConfig {
  return {
    merchantId: Deno.env.get('NPX_MERCHANT_ID') || '8574',
    apiUsername: Deno.env.get('NPX_API_USERNAME') || 'kbstylishapi',
    apiPassword: Deno.env.get('NPX_API_PASSWORD') || 'Kb$tylish123',
    securityKey: Deno.env.get('NPX_SECURITY_KEY') || 'Tg9#xKp3!rZq7@Lm2S',
    testMode: Deno.env.get('NPX_TEST_MODE') !== 'false'
  };
}

interface IntentRow {
  payment_intent_id: string;
  user_id: string;
  cart_id: string;
  amount_cents: number;
  provider: string;
  status: string;
  external_transaction_id: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

Deno.serve(async (req) => {
  const origin = req.headers.get('origin');
  const corsHeaders = getCorsHeaders(origin);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const url = new URL(req.url);
  const dryRun = url.searchParams.get('dry_run') === 'true';
  const maxAgeHours = parseInt(url.searchParams.get('max_age_hours') || '24');
  const minAgeSecs = parseInt(url.searchParams.get('min_age_secs') || '90');
  const singleIntentId = url.searchParams.get('intent_id');

  const serviceClient = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  try {
    let query = serviceClient
      .from('payment_intents')
      .select('payment_intent_id, user_id, cart_id, amount_cents, provider, status, external_transaction_id, metadata, created_at')
      .in('provider', ['npx', 'khalti'])
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (singleIntentId) {
      query = serviceClient
        .from('payment_intents')
        .select('payment_intent_id, user_id, cart_id, amount_cents, provider, status, external_transaction_id, metadata, created_at')
        .eq('payment_intent_id', singleIntentId);
    } else {
      const nowMs = Date.now();
      const maxAgeIso = new Date(nowMs - maxAgeHours * 60 * 60 * 1000).toISOString();
      const minAgeIso = new Date(nowMs - minAgeSecs * 1000).toISOString();
      query = query.gte('created_at', maxAgeIso).lte('created_at', minAgeIso).limit(50);
    }

    const { data: intents, error: intentsError } = await query;

    if (intentsError) {
      console.error('[Reconcile] Failed to load intents:', intentsError);
      return json({ success: false, error: intentsError.message }, 500, corsHeaders);
    }

    const npxConfig = getNPXConfig();
    const results: Array<Record<string, unknown>> = [];
    let finalizedCount = 0;

    for (const intent of (intents || []) as IntentRow[]) {
      if (intent.provider === 'khalti') {
        const r = await reconcileKhalti(serviceClient, intent, dryRun);
        results.push(r);
        if (r.action === 'FINALIZED' || r.action === 'WOULD_FINALIZE') finalizedCount++;
        continue;
      }
      if (intent.provider !== 'npx' || intent.status !== 'pending') {
        results.push({ intent: intent.payment_intent_id, action: 'skipped', reason: `not a pending npx/khalti intent (${intent.provider}/${intent.status})` });
        continue;
      }
      const merchantTxnId = intent.payment_intent_id;

      const v = await checkTransactionStatus(npxConfig, merchantTxnId);

      if (!v.success) {
        results.push({ intent: merchantTxnId, action: 'skipped', reason: `status_check_failed: ${v.error}` });
        continue;
      }

      if (v.status !== 'Success') {
        if (v.status === 'Fail' && !dryRun) {
          await serviceClient
            .from('payment_intents')
            .update({
              status: 'failed',
              metadata: {
                ...(intent.metadata || {}),
                reconciled_at: new Date().toISOString(),
                reconcile_status: 'Fail'
              }
            })
            .eq('payment_intent_id', merchantTxnId);
        }
        results.push({ intent: merchantTxnId, action: v.status === 'Fail' ? 'marked_failed' : 'left_pending', npx_status: v.status });
        continue;
      }

      const expectedNPR = intent.amount_cents / 100;
      const amountOk = validateNPXAmount(expectedNPR, v.amount!);
      const gatewayTxnId = v.gatewayTxnId!;

      if (!amountOk) {
        results.push({
          intent: merchantTxnId,
          action: 'amount_mismatch',
          expected_npr: expectedNPR,
          npx_amount: v.amount,
          gateway_txn_id: gatewayTxnId
        });
        if (!dryRun) {
          await serviceClient
            .from('payment_intents')
            .update({
              status: 'failed',
              external_transaction_id: gatewayTxnId,
              metadata: {
                ...(intent.metadata || {}),
                reconciled_at: new Date().toISOString(),
                reconcile_status: 'amount_mismatch',
                npx_amount: v.amount
              }
            })
            .eq('payment_intent_id', merchantTxnId);
        }
        continue;
      }

      if (dryRun) {
        results.push({
          intent: merchantTxnId,
          action: 'WOULD_FINALIZE',
          amount_npr: expectedNPR,
          gateway_txn_id: gatewayTxnId,
          customer: (intent.metadata as any)?.shipping_address?.name ?? null
        });
        finalizedCount++;
        continue;
      }

      const { error: verifErr } = await serviceClient
        .from('payment_gateway_verifications')
        .insert({
          provider: 'npx',
          external_transaction_id: gatewayTxnId,
          payment_intent_id: merchantTxnId,
          verification_response: v,
          amount_verified: Math.round(parseFloat(v.amount!) * 100),
          status: 'success'
        });
      if (verifErr && verifErr.code !== '23505') {
        console.error('[Reconcile] verification insert error:', verifErr);
      }

      await serviceClient
        .from('payment_intents')
        .update({
          status: 'succeeded',
          external_transaction_id: gatewayTxnId,
          metadata: {
            ...(intent.metadata || {}),
            npx_gateway_txn_id: gatewayTxnId,
            npx_transaction_date: v.transactionDate,
            reconciled_at: new Date().toISOString(),
            gateway_verification: v
          }
        })
        .eq('payment_intent_id', merchantTxnId);

      const idempotencyKey = `payment_npx_${gatewayTxnId}`;
      const { error: jobError } = await serviceClient
        .from('job_queue')
        .insert({
          job_type: 'finalize_order',
          payload: {
            payment_intent_id: merchantTxnId,
            user_id: intent.user_id,
            cart_id: intent.cart_id,
            provider: 'npx',
            external_transaction_id: gatewayTxnId,
            amount_cents: intent.amount_cents,
            reconciled: true
          },
          priority: 1,
          status: 'pending',
          idempotency_key: idempotencyKey,
          max_attempts: 3
        });

      if (jobError && jobError.code !== '23505') {
        console.error('[Reconcile] job enqueue error:', jobError);
        results.push({ intent: merchantTxnId, action: 'verified_but_enqueue_failed', error: jobError.message, gateway_txn_id: gatewayTxnId });
        continue;
      }

      finalizedCount++;
      results.push({ intent: merchantTxnId, action: 'FINALIZED', amount_npr: expectedNPR, gateway_txn_id: gatewayTxnId });
    }

    if (!dryRun && finalizedCount > 0) {
      try {
        await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/order-worker`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ max_jobs: 20 })
        });
      } catch (err) {
        console.error('[Reconcile] Failed to trigger order-worker:', err);
      }
    }

    return json({
      success: true,
      dry_run: dryRun,
      candidates: (intents || []).length,
      finalized: finalizedCount,
      results
    }, 200, corsHeaders);

  } catch (error) {
    console.error('[Reconcile] Unexpected error:', error);
    return json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' }, 500, corsHeaders);
  }
});

// Khalti backstop (8 Dec 2026): same contract as the NPX sweep above and as verify-payment's
// Khalti branch: lookup by pidx (stored as external_transaction_id), exact paisa amount match,
// verification row, intent -> succeeded, finalize_order job keyed payment_khalti_<pidx> so a
// concurrent in-app verify and this sweep can never create two orders.
async function reconcileKhalti(serviceClient: any, intent: IntentRow, dryRun: boolean): Promise<Record<string, unknown>> {
  const id = intent.payment_intent_id;
  if (intent.status !== 'pending') return { intent: id, action: 'skipped', reason: `status ${intent.status}` };
  const pidx = intent.external_transaction_id;
  if (!pidx) return { intent: id, action: 'skipped', reason: 'no pidx on intent' };

  const secretKey = Deno.env.get('KHALTI_SECRET_KEY');
  if (!secretKey) return { intent: id, action: 'skipped', reason: 'KHALTI_SECRET_KEY not set' };
  const testMode = Deno.env.get('KHALTI_TEST_MODE') !== 'false';

  const v = await verifyKhaltiTransaction(secretKey, pidx, testMode);
  if (!v.success || !v.data) return { intent: id, action: 'skipped', reason: `lookup_failed: ${v.error}` };

  const st = v.data.status;
  if (st === 'User canceled' || st === 'Expired') {
    if (!dryRun) {
      await serviceClient.from('payment_intents').update({
        status: 'failed',
        metadata: { ...(intent.metadata || {}), reconciled_at: new Date().toISOString(), reconcile_status: st }
      }).eq('payment_intent_id', id).eq('status', 'pending');
    }
    return { intent: id, action: 'marked_failed', khalti_status: st };
  }
  if (st !== 'Completed') return { intent: id, action: 'left_pending', khalti_status: st };

  const expectedNPR = intent.amount_cents / 100;
  if (!compareKhaltiAmount(v.data.total_amount, expectedNPR)) {
    if (!dryRun) {
      await serviceClient.from('payment_intents').update({
        status: 'failed',
        metadata: { ...(intent.metadata || {}), reconciled_at: new Date().toISOString(), reconcile_status: 'amount_mismatch', khalti_amount_paisa: v.data.total_amount }
      }).eq('payment_intent_id', id).eq('status', 'pending');
    }
    return { intent: id, action: 'amount_mismatch', expected_npr: expectedNPR, khalti_amount_paisa: v.data.total_amount };
  }

  if (dryRun) return { intent: id, action: 'WOULD_FINALIZE', amount_npr: expectedNPR, pidx };

  const { error: verifErr } = await serviceClient.from('payment_gateway_verifications').insert({
    provider: 'khalti',
    external_transaction_id: pidx,
    payment_intent_id: id,
    verification_response: v,
    amount_verified: v.data.total_amount,
    status: 'success'
  });
  if (verifErr && verifErr.code !== '23505') console.error('[Reconcile] khalti verification insert error:', verifErr);

  await serviceClient.from('payment_intents').update({
    status: 'succeeded',
    metadata: {
      ...(intent.metadata || {}),
      khalti_transaction_id: v.data.transaction_id,
      reconciled_at: new Date().toISOString(),
      gateway_verification: v
    }
  }).eq('payment_intent_id', id);

  const { error: jobError } = await serviceClient.from('job_queue').insert({
    job_type: 'finalize_order',
    payload: {
      payment_intent_id: id,
      user_id: intent.user_id,
      cart_id: intent.cart_id,
      provider: 'khalti',
      external_transaction_id: pidx,
      amount_cents: intent.amount_cents,
      reconciled: true
    },
    priority: 1,
    status: 'pending',
    idempotency_key: `payment_khalti_${pidx}`,
    max_attempts: 3
  });
  if (jobError && jobError.code !== '23505') {
    console.error('[Reconcile] khalti job enqueue error:', jobError);
    return { intent: id, action: 'verified_but_enqueue_failed', error: jobError.message, pidx };
  }
  return { intent: id, action: 'FINALIZED', amount_npr: expectedNPR, pidx };
}

function json(body: unknown, status: number, corsHeaders: Record<string, string>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}
