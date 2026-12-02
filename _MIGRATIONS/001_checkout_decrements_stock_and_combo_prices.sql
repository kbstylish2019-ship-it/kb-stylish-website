-- 001 — Checkout must actually take sold items out of stock (combos and normal products).
-- WHY: live process_order_with_occ only wrote an inventory_movements 'sale' row; nothing in the DB
-- decremented inventory.quantity_available (checked 2 Dec: no function does `quantity_available = quantity_available -`).
-- Combo order_items were also stored at FULL price (pv.price) while create-order-intent charges SUM(price_snapshot*qty).
--
-- REBASED 2 Dec on the LIVE body (pg_get_functiondef), which already has the confirm_booking_reservation
-- booking branch and a pinned search_path. Only these changes (marked "B-001"):
--   1. order_items price = COALESCE(cart price_snapshot, variant price)  (= what create-order-intent charged)
--   2. stock decremented per variant (never below 0), reservation released, movement records the real after-qty
--   3. orders.metadata.stock_deducted = true (+ stock_shortfalls if any)
--   4. increment_combo_sold no longer callable by anon/authenticated

CREATE OR REPLACE FUNCTION public.process_order_with_occ(p_payment_intent_id text, p_webhook_event_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'private', 'metrics', 'pg_temp'
AS $function$
DECLARE
    v_order_id UUID;
    v_payment_intent RECORD;
    v_total_amount DECIMAL(12,2);
    v_product_items_needed INT;
    v_booking_items_needed INT;
    v_items_needed INT;
    v_product_items_processed INT;
    v_booking_items_processed INT;
    v_items_processed INT;
    v_cart_id UUID;
    v_user_id UUID;
    v_booking_id UUID;
    v_booking_reservation RECORD;
    v_confirm_result JSONB;
    v_order_number TEXT;
    v_subtotal_cents INT;
    v_tax_cents INT;
    v_shipping_cents INT;
    v_shipping_address JSONB;
    v_requested_booking_ids UUID[];
    -- B-001
    v_line RECORD;
    v_inv_id UUID;
    v_inv_location UUID;
    v_inv_before INT;
    v_inv_after INT;
    v_shortfalls JSONB := '[]'::JSONB;
BEGIN
    SELECT id INTO v_order_id
    FROM orders
    WHERE payment_intent_id = p_payment_intent_id;

    IF v_order_id IS NOT NULL THEN
        IF p_webhook_event_id IS NOT NULL THEN
            UPDATE webhook_events
            SET status = 'completed', processed_at = NOW(), updated_at = NOW()
            WHERE id = p_webhook_event_id;
        END IF;

        RETURN jsonb_build_object(
            'success', true,
            'order_id', v_order_id,
            'message', 'Order already exists (idempotent)',
            'idempotent', true
        );
    END IF;

    SELECT * INTO v_payment_intent
    FROM payment_intents
    WHERE payment_intent_id = p_payment_intent_id
      AND status = 'succeeded';

    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'message', 'Payment intent not found or not succeeded'
        );
    END IF;

    v_cart_id := v_payment_intent.cart_id;
    v_user_id := v_payment_intent.user_id;
    v_subtotal_cents := COALESCE((v_payment_intent.metadata->>'subtotal_cents')::INTEGER, 0);
    v_tax_cents := COALESCE((v_payment_intent.metadata->>'tax_cents')::INTEGER, 0);
    v_shipping_cents := COALESCE((v_payment_intent.metadata->>'shipping_cents')::INTEGER, 0);
    v_shipping_address := v_payment_intent.metadata->'shipping_address';
    v_requested_booking_ids := ARRAY(
        SELECT jsonb_array_elements_text(COALESCE(v_payment_intent.metadata->'booking_reservation_ids', '[]'::jsonb))::uuid
    );

    v_order_number := 'ORD-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 99999)::TEXT, 5, '0');

    SELECT COUNT(*) INTO v_product_items_needed
    FROM cart_items
    WHERE cart_id = v_cart_id;

    SELECT COUNT(*) INTO v_booking_items_needed
    FROM booking_reservations
    WHERE customer_user_id = v_user_id
      AND status = 'reserved'
      AND expires_at > NOW()
      AND id = ANY(v_requested_booking_ids);

    IF COALESCE(array_length(v_requested_booking_ids, 1), 0) != v_booking_items_needed THEN
        RAISE EXCEPTION 'Booking reservation mismatch: Expected %, Found %',
            COALESCE(array_length(v_requested_booking_ids, 1), 0),
            v_booking_items_needed;
    END IF;

    v_items_needed := v_product_items_needed + v_booking_items_needed;
    v_total_amount := v_payment_intent.amount_cents;

    IF v_total_amount <= 0 THEN
        RAISE EXCEPTION 'Order total must be greater than zero. Calculated amount: %', v_total_amount;
    END IF;

    INSERT INTO orders (
        order_number, user_id, status, subtotal_cents, tax_cents, shipping_cents, discount_cents, total_cents,
        payment_intent_id, payment_method,
        shipping_name, shipping_phone, shipping_address_line1, shipping_address_line2,
        shipping_city, shipping_state, shipping_postal_code, shipping_country,
        notes, metadata, created_at, confirmed_at
    ) VALUES (
        v_order_number,
        v_user_id,
        'confirmed',
        v_subtotal_cents,
        v_tax_cents,
        v_shipping_cents,
        0,
        v_total_amount::INTEGER,
        p_payment_intent_id,
        v_payment_intent.provider,
        COALESCE(v_shipping_address->>'name', 'N/A'),
        COALESCE(v_shipping_address->>'phone', 'N/A'),
        COALESCE(v_shipping_address->>'address_line1', 'N/A'),
        v_shipping_address->>'address_line2',
        COALESCE(v_shipping_address->>'city', 'N/A'),
        COALESCE(v_shipping_address->>'state', 'N/A'),
        COALESCE(v_shipping_address->>'postal_code', 'N/A'),
        COALESCE(v_shipping_address->>'country', 'Nepal'),
        COALESCE(v_payment_intent.metadata->>'notes', ''),
        COALESCE(v_payment_intent.metadata, '{}'::jsonb) || jsonb_build_object(
            'payment_provider', v_payment_intent.provider,
            'processed_at', NOW(),
            'booking_items_count', v_booking_items_needed,
            'booking_reservation_ids', COALESCE(v_payment_intent.metadata->'booking_reservation_ids', '[]'::jsonb)
        ),
        NOW(),
        NOW()
    ) RETURNING id INTO v_order_id;

    v_product_items_processed := 0;
    IF v_product_items_needed > 0 THEN
        WITH product_insert AS (
            INSERT INTO order_items (
                order_id, product_id, variant_id, vendor_id, product_name, product_slug,
                variant_sku, quantity, unit_price_cents, total_price_cents, fulfillment_status,
                combo_id, combo_group_id
            )
            SELECT
                v_order_id,
                pv.product_id,
                ci.variant_id,
                p.vendor_id,
                p.name,
                p.slug,
                pv.sku,
                ci.quantity,
                -- B-001: same per-line amount create-order-intent charged (round(snapshot*100)*qty)
                ROUND(COALESCE(ci.price_snapshot, pv.price) * 100)::INTEGER,
                (ci.quantity * ROUND(COALESCE(ci.price_snapshot, pv.price) * 100))::INTEGER,
                'pending',
                ci.combo_id,
                ci.combo_group_id
            FROM cart_items ci
            JOIN product_variants pv ON pv.id = ci.variant_id
            JOIN products p ON p.id = pv.product_id
            WHERE ci.cart_id = v_cart_id
            RETURNING id
        )
        SELECT COUNT(*) INTO v_product_items_processed FROM product_insert;
    END IF;

    v_booking_items_processed := 0;
    IF v_booking_items_needed > 0 THEN
        FOR v_booking_reservation IN
            SELECT id
            FROM booking_reservations
            WHERE customer_user_id = v_user_id
              AND status = 'reserved'
              AND expires_at > NOW()
              AND id = ANY(v_requested_booking_ids)
            ORDER BY id
        LOOP
            SELECT public.confirm_booking_reservation(v_booking_reservation.id, p_payment_intent_id)
            INTO v_confirm_result;

            IF NOT COALESCE((v_confirm_result->>'success')::boolean, false) THEN
                RAISE EXCEPTION 'Failed to confirm booking reservation %: %',
                    v_booking_reservation.id,
                    COALESCE(v_confirm_result->>'error', 'Unknown confirmation error');
            END IF;

            v_booking_id := NULL;
            IF v_confirm_result ? 'booking_id' THEN
                v_booking_id := (v_confirm_result->>'booking_id')::uuid;
            END IF;

            IF v_booking_id IS NOT NULL THEN
                UPDATE bookings
                SET metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
                    'order_id', v_order_id,
                    'reservation_id', v_booking_reservation.id,
                    'finalized_by', 'process_order_with_occ'
                )
                WHERE id = v_booking_id;
            END IF;

            v_booking_items_processed := v_booking_items_processed + 1;
        END LOOP;
    END IF;

    v_items_processed := v_product_items_processed + v_booking_items_processed;

    IF v_items_processed != v_items_needed THEN
        RAISE EXCEPTION 'Item processing mismatch: Expected %, Processed %', v_items_needed, v_items_processed;
    END IF;

    DELETE FROM cart_items
    WHERE cart_id = v_cart_id;

    -- B-001: take sold units out of stock, one row per variant, deterministic order (no deadlocks).
    -- The customer has already committed by now, so a shortfall is clamped at 0 and recorded, not raised.
    IF v_product_items_processed > 0 THEN
        FOR v_line IN
            SELECT oi.variant_id, SUM(oi.quantity)::INT AS qty
            FROM order_items oi
            WHERE oi.order_id = v_order_id AND oi.variant_id IS NOT NULL
            GROUP BY oi.variant_id
            ORDER BY oi.variant_id
        LOOP
            v_inv_id := NULL;
            SELECT id, location_id, quantity_available INTO v_inv_id, v_inv_location, v_inv_before
            FROM inventory
            WHERE variant_id = v_line.variant_id
            ORDER BY quantity_available DESC, id
            LIMIT 1
            FOR UPDATE;

            IF v_inv_id IS NULL THEN
                v_shortfalls := v_shortfalls || jsonb_build_object('variant_id', v_line.variant_id, 'requested', v_line.qty, 'had', 0, 'reason', 'no inventory row');
                CONTINUE;
            END IF;

            v_inv_after := GREATEST(v_inv_before - v_line.qty, 0);
            IF v_inv_before < v_line.qty THEN
                v_shortfalls := v_shortfalls || jsonb_build_object('variant_id', v_line.variant_id, 'requested', v_line.qty, 'had', v_inv_before);
            END IF;

            UPDATE inventory
            SET quantity_available = v_inv_after,
                quantity_reserved  = GREATEST(quantity_reserved - v_line.qty, 0),
                updated_at = NOW()
            WHERE id = v_inv_id;

            INSERT INTO inventory_movements (variant_id, location_id, movement_type, quantity_change, quantity_after, reference_id, reference_type, notes, created_by)
            VALUES (v_line.variant_id, v_inv_location, 'sale', -(v_inv_before - v_inv_after), v_inv_after, v_order_id, 'order',
                    'Order ' || v_order_number, v_user_id);
        END LOOP;

        UPDATE orders
        SET metadata = COALESCE(metadata, '{}'::jsonb)
                       || jsonb_build_object('stock_deducted', true)
                       || CASE WHEN jsonb_array_length(v_shortfalls) > 0
                               THEN jsonb_build_object('stock_shortfalls', v_shortfalls) ELSE '{}'::jsonb END
        WHERE id = v_order_id;
    END IF;

    IF p_webhook_event_id IS NOT NULL THEN
        UPDATE webhook_events
        SET status = 'completed', processed_at = NOW(), updated_at = NOW()
        WHERE id = p_webhook_event_id;
    END IF;

    UPDATE payment_intents
    SET status = 'succeeded', updated_at = NOW()
    WHERE payment_intent_id = p_payment_intent_id;

    RETURN jsonb_build_object(
        'success', true,
        'order_id', v_order_id,
        'order_number', v_order_number,
        'items_processed', v_items_processed,
        'product_items_processed', v_product_items_processed,
        'booking_items_processed', v_booking_items_processed,
        'total_cents', v_total_amount::INTEGER,
        'user_id', v_user_id
    );
EXCEPTION
    WHEN OTHERS THEN
        IF v_order_id IS NOT NULL THEN
            UPDATE orders
            SET status = 'canceled',
                metadata = COALESCE(metadata, '{}'::jsonb) || jsonb_build_object(
                    'error', SQLERRM,
                    'error_detail', SQLSTATE
                )
            WHERE id = v_order_id;
        END IF;

        IF p_webhook_event_id IS NOT NULL THEN
            UPDATE webhook_events
            SET status = 'failed', error_message = SQLERRM, updated_at = NOW()
            WHERE id = p_webhook_event_id;
        END IF;

        RAISE;
END;
$function$;

-- B-001: increment_combo_sold was executable by anon/authenticated. Only the order-worker (service_role) needs it.
REVOKE EXECUTE ON FUNCTION public.increment_combo_sold(uuid, integer) FROM anon, authenticated, PUBLIC;
GRANT EXECUTE ON FUNCTION public.increment_combo_sold(uuid, integer) TO service_role;
