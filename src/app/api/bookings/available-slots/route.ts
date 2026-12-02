import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

/**
 * API Route: GET /api/bookings/available-slots
 * Fetches available time slots for a stylist and service
 * 
 * Always computed live from get_available_slots (no slot cache) - see comment at the RPC call.
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const stylistId = searchParams.get('stylistId');
    const serviceId = searchParams.get('serviceId');
    const targetDate = searchParams.get('targetDate');
    const customerTimezone = searchParams.get('customerTimezone') || 'Asia/Kathmandu';

    if (!stylistId || !serviceId || !targetDate) {
      return NextResponse.json(
        { error: 'Missing required parameters' },
        { status: 400 }
      );
    }

    // Create Supabase client
    const cookieStore = await cookies();
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll()
          },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              )
            } catch {
              // The `setAll` method was called from a Server Component.
            }
          },
        },
      }
    );

    // Build E (2 Dec 2026): call the LIVE function, not get_available_slots_v2. v2 reads a 5-minute
    // private.availability_cache that is never cleared on a new booking (the bookings trigger only
    // pg_notify's, and nothing listens) and has no trigger at all on booking_reservations (slot holds).
    // So a held/booked slot showed "available" for up to 5 min and the customer then hit SLOT_UNAVAILABLE.
    // At ~3-4 bookings/day the ~145ms live computation is irrelevant. Double-booking is still prevented
    // by create_booking_reservation (advisory lock per stylist + overlap re-check), not by this read.
    const { data: slots, error } = await supabase
      .rpc('get_available_slots', {
        p_stylist_id: stylistId,
        p_service_id: serviceId,
        p_target_date: targetDate,
        p_customer_timezone: customerTimezone
      });

    if (error || !Array.isArray(slots)) {
      console.error('Error fetching slots:', error);
      return NextResponse.json(
        { error: 'Failed to fetch available slots' },
        { status: 500 }
      );
    }

    // Transform snake_case to camelCase (slots are JSONB objects from v2)
    const transformedSlots = slots.map((slot: any) => ({
      slotStartUtc: slot.slot_start_utc,
      slotEndUtc: slot.slot_end_utc,
      slotStartLocal: slot.slot_start_local,
      slotEndLocal: slot.slot_end_local,
      slotDisplay: slot.slot_display,
      status: slot.status,
      isAvailable: slot.status === 'available',
      priceCents: slot.price_cents
    }));

    // Return slots with cache metadata headers (for monitoring)
    return NextResponse.json(transformedSlots, {
      headers: {
        // Prevent client-side caching (always fetch fresh data)
        'Cache-Control': 'no-store, no-cache, must-revalidate, max-age=0',
        'Pragma': 'no-cache',
        'Expires': '0',
        'X-Computed-At': new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('API error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
