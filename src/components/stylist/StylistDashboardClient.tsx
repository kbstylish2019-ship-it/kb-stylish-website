'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { 
  Card, 
  CardContent, 
  CardHeader, 
  CardTitle,
  Badge,
  Avatar,
  AvatarFallback,
  Button
} from '@/components/ui/custom-ui';
import { 
  AlertTriangle, 
  Star, 
  Calendar,
  Clock,
  Loader2,
  Bell,
  Shield,
  Banknote,
  CheckCircle2
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import toast from 'react-hot-toast';
import SafetyDetailsModal from './SafetyDetailsModal';
import BookingActionsModal from './BookingActionsModal';
import { groupByToday, PAYMENT_WORDS, type PaymentStatus } from '@/lib/stylist/dashboard';

const STATUS_WORDS: Record<string, string> = {
  pending: 'Waiting for confirmation',
  confirmed: 'Confirmed',
  in_progress: 'Happening now',
  completed: 'Done',
  cancelled: 'Cancelled',
  no_show: "Didn't come",
};

interface Booking {
  id: string;
  customerUserId: string;
  customerName: string;
  customerPhone?: string;
  customerEmail?: string;
  customerNotes?: string;
  serviceName: string;
  serviceDuration: number;
  startTime: string;
  endTime: string;
  status: string;
  priceCents: number;
  paymentStatus: PaymentStatus;
  isNew: boolean;
  isRepeatCustomer: boolean;
  history: {
    totalBookings: number;
    lastVisit?: string;
    lastService?: string;
    hasAllergies: boolean;
    allergySummary?: string;
    hasSafetyNotes: boolean;
  };
}

interface StylistDashboardClientProps {
  userId: string;
}

export default function StylistDashboardClient({ userId }: StylistDashboardClientProps) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newBookingAlert, setNewBookingAlert] = useState(false);
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);
  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showActionsModal, setShowActionsModal] = useState(false);
  const supabase = createClient();

  // ========================================================================
  // DATA FETCHING
  // ========================================================================
  
  async function loadDashboardData() {
    try {
      setError(null);
      // S-09: a request that hangs used to leave "Loading dashboard…" on screen forever with no way out.
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      let response: Response;
      try {
        response = await fetch('/api/stylist/dashboard', { signal: controller.signal });
      } finally {
        clearTimeout(timer);
      }

      if (!response.ok) {
        throw new Error('Failed to fetch dashboard data');
      }

      const data = await response.json();
      setBookings(data.bookings || []);
    } catch (err) {
      console.error('Dashboard error:', err);
      setError(
        err instanceof DOMException && err.name === 'AbortError'
          ? 'This is taking too long. Please check your internet and try again.'
          : "We couldn't load your appointments. Please try again."
      );
    } finally {
      setIsLoading(false);
    }
  }

  // ========================================================================
  // REAL-TIME SUBSCRIPTION
  // ========================================================================
  
  useEffect(() => {
    loadDashboardData();

    // Subscribe to new bookings for this stylist
    const channel = supabase
      .channel('stylist-bookings')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'bookings',
        filter: `stylist_user_id=eq.${userId}`
      }, (payload) => {
        console.log('New booking received:', payload);
        setNewBookingAlert(true);
        toast.success('New booking received!');
        loadDashboardData();
        
        // Auto-dismiss alert after 10 seconds
        setTimeout(() => setNewBookingAlert(false), 10000);
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Real-time subscription active');
        }
        if (status === 'CHANNEL_ERROR') {
          console.warn('Real-time connection failed, using polling fallback');
          // Fallback to polling every 30 seconds
          const interval = setInterval(loadDashboardData, 30000);
          return () => clearInterval(interval);
        }
      });

    return () => {
      channel.unsubscribe();
    };
  }, [userId]);

  // ========================================================================
  // HELPERS
  // ========================================================================
  
  function formatTime(datetime: string) {
    return format(parseISO(datetime), 'h:mm a');
  }

  function formatDate(datetime: string) {
    return format(parseISO(datetime), 'MMM d, yyyy');
  }

  function getStatusBadge(status: string) {
    const variants: Record<string, string> = {
      confirmed: 'bg-green-50 text-green-700 border-green-200',
      pending: 'bg-yellow-50 text-yellow-700 border-yellow-200',
      completed: 'bg-blue-50 text-blue-700 border-blue-200',
      cancelled: 'bg-red-50 text-red-700 border-red-200'
    };
    return variants[status] || 'bg-gray-50 text-gray-700 border-gray-200';
  }

  function openSafetyDetails(booking: Booking) {
    setSelectedBooking(booking);
    setShowSafetyModal(true);
  }

  function openActionsModal(booking: Booking) {
    setSelectedBooking(booking);
    setShowActionsModal(true);
  }

  function closeActionsModal() {
    setShowActionsModal(false);
  }

  function handleBookingUpdate() {
    loadDashboardData(); // Refresh after action
  }

  // ========================================================================
  // RENDER: LOADING STATE
  // ========================================================================
  
  if (isLoading) {
    return (
      <div className="space-y-6" role="status" aria-live="polite" aria-label="Loading your appointments" data-testid="dashboard-skeleton">
        <div className="h-32 animate-pulse rounded-2xl border border-gray-200 bg-white" />
        <div className="space-y-4">
          <div className="h-6 w-56 animate-pulse rounded bg-gray-200" />
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 sm:p-6">
              <div className="flex justify-between">
                <div className="h-5 w-40 animate-pulse rounded bg-gray-200" />
                <div className="h-5 w-20 animate-pulse rounded-full bg-gray-200" />
              </div>
              <div className="h-4 w-56 animate-pulse rounded bg-gray-100" />
              <div className="h-16 animate-pulse rounded-lg bg-gray-100" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading…</span>
      </div>
    );
  }

  // ========================================================================
  // RENDER: ERROR STATE
  // ========================================================================
  
  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <div className="flex items-center">
          <AlertTriangle className="w-5 h-5 text-red-600 mr-2" />
          <span className="text-red-700">{error}</span>
        </div>
        <Button 
          onClick={loadDashboardData} 
          variant="outline" 
          size="md"
          className="mt-3 min-h-11"
        >
          Try again
        </Button>
      </div>
    );
  }

  // ========================================================================
  // RENDER: MAIN DASHBOARD
  // ========================================================================

  const { today, upcoming } = groupByToday(bookings);
  const newCount = [...today, ...upcoming].filter((b) => b.isNew).length;

  function renderBooking(booking: Booking, showDate: boolean) {
    const paid = booking.paymentStatus === 'paid_online';
    return (
      <div
        key={booking.id}
        className={`rounded-2xl border bg-white ring-1 p-4 sm:p-6 shadow-sm ${
          booking.isNew ? 'border-blue-300 ring-blue-100' : 'border-gray-200 ring-gray-100'
        }`}
      >
        {/* Time & Service */}
        <div className="flex flex-wrap justify-between items-start gap-2 mb-3">
          <div className="min-w-0">
            {showDate && (
              <div className="text-sm font-medium text-gray-700 mb-0.5">
                {format(parseISO(booking.startTime), 'EEEE, MMM d')}
              </div>
            )}
            <div className="text-lg font-semibold text-gray-900 flex items-center">
              <Clock className="w-4 h-4 mr-2 text-gray-500 shrink-0" />
              {formatTime(booking.startTime)} - {formatTime(booking.endTime)}
            </div>
            <div className="text-sm text-gray-600 mt-1">
              {booking.serviceName} • {booking.serviceDuration} mins
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 justify-end">
            {booking.isNew && (
              <Badge className="bg-blue-600 text-white">New</Badge>
            )}
            <Badge className={getStatusBadge(booking.status)}>
              {STATUS_WORDS[booking.status] ?? booking.status}
            </Badge>
          </div>
        </div>

        {/* Payment: most customers pay at the salon (cash on delivery) */}
        <div
          className={`mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium ${
            paid ? 'border-green-200 bg-green-50 text-green-800' : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
          data-testid="payment-status"
        >
          {paid ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <Banknote className="w-4 h-4 shrink-0" />}
          <span>{PAYMENT_WORDS[booking.paymentStatus]}</span>
          <span className="ml-auto font-semibold">NPR {Math.round((booking.priceCents || 0) / 100).toLocaleString('en-IN')}</span>
        </div>

        {/* Customer Info with History */}
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
          <div className="flex items-center gap-3 mb-3">
            <Avatar>
              <AvatarFallback className="bg-blue-100 text-blue-700">
                {(booking.customerName || '?')[0]}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <div className="font-medium text-gray-900 flex items-center gap-2 flex-wrap">
                <span className="truncate">{booking.customerName}</span>
                {booking.isRepeatCustomer && (
                  <Badge variant="secondary" className="text-xs bg-purple-50 text-purple-700 border-purple-200 shrink-0">
                    <Star className="w-3 h-3 mr-1" />
                    Comes back often
                  </Badge>
                )}
              </div>
              {booking.customerPhone && (
                <div className="text-sm text-gray-600">{booking.customerPhone}</div>
              )}
            </div>
          </div>

          {booking.history.totalBookings > 0 && (
            <div className="mt-3 pt-3 border-t border-gray-200 space-y-2">
              <div className="text-xs font-medium text-gray-500 uppercase">Before</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-gray-600">Visits so far:</span>
                  <span className="font-medium text-gray-900 ml-2">{booking.history.totalBookings}</span>
                </div>
                {booking.history.lastVisit && (
                  <div>
                    <span className="text-gray-600">Last visit:</span>
                    <span className="font-medium text-gray-900 ml-2">{formatDate(booking.history.lastVisit)}</span>
                  </div>
                )}
              </div>

              {/* Safety Information (Privacy-by-Design) */}
              {booking.history.hasAllergies && (
                <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded">
                  <div className="flex items-start">
                    <AlertTriangle className="w-4 h-4 text-amber-600 mr-2 mt-0.5 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-amber-700">{booking.history.allergySummary}</p>
                      <Button
                        variant="link"
                        size="sm"
                        className="text-xs p-0 h-auto text-amber-600 hover:text-amber-700"
                        onClick={() => openSafetyDetails(booking)}
                      >
                        <Shield className="w-3 h-3 mr-1" />
                        See allergy details (we keep a record of who looks)
                      </Button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {booking.customerNotes && (
            <div className="mt-3 pt-3 border-t border-gray-200">
              <p className="text-xs text-gray-500 uppercase mb-1">Notes</p>
              <p className="text-sm text-gray-700">{booking.customerNotes}</p>
            </div>
          )}
        </div>

        {booking.status === 'confirmed' && (
          <div className="mt-4">
            <Button
              onClick={() => openActionsModal(booking)}
              size="lg"
              className="w-full min-h-12 text-base"
            >
              Mark done, or change this booking
            </Button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* New Booking Alert */}
      {newBookingAlert && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 flex items-center justify-between">
          <div className="flex items-center">
            <Bell className="w-5 h-5 text-blue-600 mr-2" />
            <span className="text-blue-700 font-medium">New booking received!</span>
          </div>
          <Button variant="ghost" size="sm" onClick={() => setNewBookingAlert(false)}>
            Dismiss
          </Button>
        </div>
      )}

      {/* Summary line */}
      <div className="rounded-2xl border border-gray-200 bg-white ring-1 ring-gray-100 p-4 shadow-sm">
        <p className="text-base font-semibold text-gray-900">
          {today.length === 0
            ? 'Nothing booked for today'
            : `${today.length} appointment${today.length === 1 ? '' : 's'} today`}
          {upcoming.length > 0 && <span className="font-normal text-gray-600"> · {upcoming.length} coming up</span>}
        </p>
        {newCount > 0 && (
          <p className="mt-1 text-sm text-blue-700">
            {newCount} new booking{newCount === 1 ? '' : 's'} in the last 24 hours
          </p>
        )}
      </div>

      {/* Today */}
      <section aria-labelledby="today-heading">
        <h2 id="today-heading" className="text-xl font-semibold text-gray-900 mb-3">
          Today ({today.length})
        </h2>
        {today.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white ring-1 ring-gray-100 py-8 text-center shadow-sm">
            <Calendar className="w-10 h-10 text-gray-300 mx-auto mb-2" />
            <p className="text-gray-600">No appointments today</p>
          </div>
        ) : (
          <div className="space-y-4">{today.map((b) => renderBooking(b, false))}</div>
        )}
      </section>

      {/* Upcoming */}
      <section aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="text-xl font-semibold text-gray-900 mb-3">
          Coming up ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white ring-1 ring-gray-100 py-8 text-center shadow-sm">
            <p className="text-gray-600">Nothing else booked for the next 30 days</p>
          </div>
        ) : (
          <div className="space-y-4">{upcoming.map((b) => renderBooking(b, true))}</div>
        )}
      </section>

      {/* Safety Details Modal */}
      {selectedBooking && (
        <SafetyDetailsModal
          booking={selectedBooking}
          isOpen={showSafetyModal}
          onClose={() => {
            setShowSafetyModal(false);
            setSelectedBooking(null);
          }}
        />
      )}

      {/* Booking Actions Modal */}
      {selectedBooking && (
        <BookingActionsModal
          booking={{
            id: selectedBooking.id,
            customerName: selectedBooking.customerName,
            serviceName: selectedBooking.serviceName,
            startTime: selectedBooking.startTime,
            endTime: selectedBooking.endTime,
            status: selectedBooking.status,
            customerNotes: selectedBooking.customerNotes,
            stylistNotes: undefined
          }}
          isOpen={showActionsModal}
          onClose={closeActionsModal}
          onSuccess={handleBookingUpdate}
        />
      )}
    </div>
  );
}
