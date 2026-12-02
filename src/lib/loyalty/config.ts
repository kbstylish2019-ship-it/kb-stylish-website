import { createClient } from '@supabase/supabase-js';

/**
 * Public view of the loyalty programme settings (item 7, 2 Dec 2026).
 *
 * The homepage and /join said "5 stamps" in hard-coded text, so changing stamps_required with
 * admin_update_loyalty_config_v1 would have left them wrong. loyalty_config is readable by anon
 * (policy "Loyalty config readable by everyone"), so a plain anon client works on the server.
 * If the read fails we fall back to the shipped default (5) and say so via `fromDb`.
 */
export interface LoyaltyProgramConfig {
  stampsRequired: number;
  isActive: boolean;
  fromDb: boolean;
}

export const DEFAULT_LOYALTY_CONFIG: LoyaltyProgramConfig = { stampsRequired: 5, isActive: true, fromDb: false };

export async function getLoyaltyProgramConfig(): Promise<LoyaltyProgramConfig> {
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return DEFAULT_LOYALTY_CONFIG;
    const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data, error } = await supabase.from('loyalty_config').select('stamps_required, is_active').eq('id', 1).maybeSingle();
    if (error || !data) return DEFAULT_LOYALTY_CONFIG;
    const n = Number(data.stamps_required);
    return {
      stampsRequired: Number.isInteger(n) && n >= 1 ? n : DEFAULT_LOYALTY_CONFIG.stampsRequired,
      isActive: data.is_active !== false,
      fromDb: true,
    };
  } catch {
    return DEFAULT_LOYALTY_CONFIG;
  }
}
