import React from "react";
import { redirect } from "next/navigation";
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import DashboardLayout from "@/components/layout/DashboardLayout";
import StylistSidebar from "@/components/stylist/StylistSidebar";
import { format } from 'date-fns';

/**
 * Stylist "My work" page (Server Component) - route kept at /stylist/earnings so old links still work.
 *
 * Build C (2 Dec 2026): stylists are SALARIED, so this page no longer talks about "earnings" or money owed.
 * It shows the work they did: services completed and the value of that work. No payout wording anywhere.
 */
async function createClient() {
  const cookieStore = await cookies();
  
  return createServerClient(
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
            // Server Component - can't set cookies
          }
        },
      },
    }
  );
}

export default async function StylistEarningsPage() {
  // ========================================================================
  // AUTHENTICATION & AUTHORIZATION
  // ========================================================================
  
  const supabase = await createClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect('/auth/login?redirect=/stylist/earnings');
  }

  // Verify stylist role
  const { data: isStylist, error: roleError } = await supabase
    .rpc('user_has_role', {
      user_uuid: user.id,
      role_name: 'stylist'
    });

  if (roleError || !isStylist) {
    redirect('/?error=unauthorized');
  }

  const { data: bookings, error: bookingsError } = await supabase
    .from('bookings')
    .select(`
      id,
      customer_name,
      start_time,
      end_time,
      status,
      price_cents,
      services(
        name,
        duration_minutes,
        category
      )
    `)
    .eq('stylist_user_id', user.id)
    .order('start_time', { ascending: false });

  const completedBookings = (bookings || []).filter((booking: any) => booking.status === 'completed');
  const upcomingBookings = (bookings || []).filter((booking: any) => ['confirmed', 'in_progress'].includes(booking.status));
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const sumCents = (list: any[]) => list.reduce((sum: number, b: any) => sum + (b.price_cents || 0), 0);
  const completedThisMonth = completedBookings.filter((b: any) => new Date(b.start_time) >= monthStart);
  const recentCompleted = completedBookings.slice(0, 8);

  const formatCurrency = (cents: number) => `NPR ${(cents / 100).toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;

  // ========================================================================
  // RENDER
  // ========================================================================

  const stat = (label: string, value: string, note: string) => (
    <div className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm ring-1 ring-gray-100">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold text-gray-900">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{note}</p>
    </div>
  );

  return (
    <DashboardLayout sidebar={<StylistSidebar />}>
      <div className="p-2 sm:p-6">
        <div className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">My work</h1>
          <p className="mt-1 text-gray-600">
            The services you have done, and the value of that work. This is not a pay slip — your salary is handled by your salon.
          </p>
        </div>

        {bookingsError ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6" role="alert">
            <h2 className="text-lg font-semibold text-red-800">We couldn&apos;t load your work</h2>
            <p className="mt-2 text-sm text-red-800">Please refresh the page and try again.</p>
          </div>
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {stat('Services done this month', String(completedThisMonth.length), `Since ${format(monthStart, 'MMM d')}`)}
              {stat('Value of work this month', formatCurrency(sumCents(completedThisMonth)), 'What customers were charged for those services')}
              {stat('Services done in total', String(completedBookings.length), `Worth ${formatCurrency(sumCents(completedBookings))} altogether`)}
              {stat('Still to do', String(upcomingBookings.length), upcomingBookings.length > 0 ? `Worth ${formatCurrency(sumCents(upcomingBookings))}` : 'No confirmed appointments waiting')}
            </div>

            <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm ring-1 ring-gray-100">
              <div className="border-b border-gray-200 px-5 py-4">
                <h2 className="text-lg font-semibold text-gray-900">Recently finished</h2>
                <p className="mt-1 text-sm text-gray-600">Your latest completed appointments</p>
              </div>

              {recentCompleted.length === 0 ? (
                <div className="p-8 text-center">
                  <p className="text-gray-700">No finished appointments yet</p>
                  <p className="mt-2 text-sm text-gray-500">
                    When you mark an appointment as done, it will show up here.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {recentCompleted.map((booking: any) => {
                    const service = Array.isArray(booking.services) ? booking.services[0] : booking.services;
                    return (
                      <div key={booking.id} className="flex flex-col gap-2 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-gray-900">{booking.customer_name || 'Customer'}</p>
                          <p className="mt-1 text-sm text-gray-600">
                            {service?.name || 'Service'}
                            {service?.duration_minutes ? ` • ${service.duration_minutes} min` : ''}
                          </p>
                          <p className="mt-1 text-xs text-gray-500">
                            {format(new Date(booking.start_time), 'MMM d, yyyy • h:mm a')}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 sm:text-right">{formatCurrency(booking.price_cents || 0)}</p>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
