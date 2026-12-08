"use client";
import * as React from "react";
import FocusTrap from "focus-trap-react";
import { CalendarDays, Clock, Scissors, X, Loader2, Check, Trash2, MapPin } from "lucide-react";
import { useRouter } from "next/navigation";
import { useDecoupledCartStore } from "@/lib/store/decoupledCartStore";
import {
  fetchAvailableSlots,
  createBookingReservation
} from "@/lib/api/bookingClient";
import type {
  StylistWithServices,
  BookingService,
  AvailableSlot
} from "@/lib/apiClient";
import { cn } from "@/lib/utils";

function nextNDates(n: number): Date[] {
  const list: Date[] = [];
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  // Start from tomorrow (min advance booking is 2 hours, so tomorrow is safer)
  base.setDate(base.getDate() + 1);
  for (let i = 0; i < n; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    list.push(d);
  }
  return list;
}

// QA W-16 / S-19 (2026-11-30): the date picker showed bare numbers 1-14, so "4" was ambiguous at a month boundary,
// and the chosen date/time/price was never repeated next to "Confirm". Chips now read "Wed / 2 / Dec" and the summary
// line above the button echoes "Wed 2 Dec · 09:00 AM · NPR 4,000".
const WEEKDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short" });
const MONTH = new Intl.DateTimeFormat("en-GB", { month: "short" });
const fullDate = (d: Date) => `${WEEKDAY.format(d)} ${d.getDate()} ${MONTH.format(d)}`;

export default function BookingModal({
  stylist,
  open,
  onClose,
}: {
  stylist: StylistWithServices;
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  // Use individual selectors to avoid infinite loop
  const addBookingItem = useDecoupledCartStore((state) => state.addBookingItem);
  const removeBookingItem = useDecoupledCartStore((state) => state.removeBookingItem);
  // The cart store is the single source of truth for what will reach checkout, so
  // read the running list from it rather than mirroring it in local state.
  const bookingItems = useDecoupledCartStore((state) => state.bookingItems);
  const [selectedService, setSelectedService] = React.useState<BookingService | null>(null);
  const [selectedDate, setSelectedDate] = React.useState<Date | null>(null);
  const [selectedSlot, setSelectedSlot] = React.useState<AvailableSlot | null>(null);
  const [availableSlots, setAvailableSlots] = React.useState<AvailableSlot[]>([]);
  const [isLoadingSlots, setIsLoadingSlots] = React.useState(false);
  const [isProcessing, setIsProcessing] = React.useState(false);
  const [bookingError, setBookingError] = React.useState<string | null>(null);
  const [justAdded, setJustAdded] = React.useState<string | null>(null);
  const closeButtonRef = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    if (!open) {
      setSelectedService(null);
      setSelectedDate(null);
      setSelectedSlot(null);
      setAvailableSlots([]);
      setBookingError(null);
      setJustAdded(null);
    } else if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  // Lock page scroll behind the modal (phones scrolled the page underneath).
  React.useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  // Fetch available slots when date and service are selected
  React.useEffect(() => {
    async function loadSlots() {
      if (!selectedDate || !selectedService) {
        setAvailableSlots([]);
        return;
      }

      setIsLoadingSlots(true);
      setBookingError(null);

      try {
        // Format date as YYYY-MM-DD
        const year = selectedDate.getFullYear();
        const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
        const day = String(selectedDate.getDate()).padStart(2, '0');
        const targetDate = `${year}-${month}-${day}`;

        const slots = await fetchAvailableSlots({
          stylistId: stylist.id,
          serviceId: selectedService.id,
          targetDate,
          customerTimezone: 'Asia/Kathmandu'
        });

        setAvailableSlots(slots);
      } catch (error) {
        console.error('Error fetching slots:', error);
        setBookingError('Failed to load available time slots. Please try again.');
      } finally {
        setIsLoadingSlots(false);
      }
    }

    loadSlots();
  }, [selectedDate, selectedService, stylist.id]);

  const days = React.useMemo(() => nextNDates(14), []);

  const canConfirm = Boolean(selectedService && selectedDate && selectedSlot) && !isProcessing;

  const handleConfirm = async () => {
    if (!selectedService || !selectedDate || !selectedSlot) {
      setBookingError('Please complete all required fields');
      return;
    }

    setIsProcessing(true);
    setBookingError(null);

    try {
      // THE GREAT DECOUPLING: Create a booking reservation
      // Note: Customer data will be collected at checkout
      const reservationResponse = await createBookingReservation({
        stylistId: stylist.id,
        serviceId: selectedService.id,
        startTime: selectedSlot.slotStartUtc,
        customerName: 'Customer', // Placeholder - real data from checkout
        customerPhone: '',
        customerEmail: '',
        customerNotes: ''
      });

      if (reservationResponse.success && reservationResponse.reservation_id) {
        // Add the booking to the decoupled cart store (not as a product!)
        const success = await addBookingItem({
          reservation_id: reservationResponse.reservation_id,
          service_id: selectedService.id,
          service_name: reservationResponse.service_name || selectedService.name,
          stylist_id: stylist.id,
          stylist_name: reservationResponse.stylist_name || stylist.displayName,
          start_time: reservationResponse.start_time || selectedSlot.slotStartUtc,
          end_time: reservationResponse.end_time || selectedSlot.slotEndUtc,
          price: (reservationResponse.price_cents || selectedSlot.priceCents) / 100,
          customer_name: 'Customer', // Collected at checkout
          customer_phone: '',
          customer_email: '',
          customer_notes: '',
          expires_at: reservationResponse.expires_at || '',
          // Where the appointment happens - checkout shows this as "Service location" (no shipping address).
          branch_name: stylist.branch?.name || undefined,
          branch_address: stylist.branch?.address || undefined,
        });

        if (success) {
          // Stay in the modal so several services can be reserved in one visit.
          // Each add creates its own reservation; checkout receives them together.
          setJustAdded(reservationResponse.service_name || selectedService.name);
          setSelectedService(null);
          setSelectedDate(null);
          setSelectedSlot(null);
          setAvailableSlots([]);
        } else {
          setBookingError('Failed to add booking to cart. Please try again.');
        }
      } else if (reservationResponse.code === 'AUTH_REQUIRED') {
        onClose();
        const redirectPath = typeof window !== 'undefined' ? window.location.pathname : '/book-a-stylist';
        router.push(`/auth/login?redirect=${encodeURIComponent(redirectPath)}`);
      } else {
        setBookingError(reservationResponse.error || 'Failed to create booking reservation. Please try again.');
      }
    } catch (error) {
      console.error('Booking error:', error);
      setBookingError('An unexpected error occurred. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (!open) return null;

  const branchLabel = stylist.branch?.name?.replace('KB Stylish_', 'KB Stylish ');
  const slotPrice = selectedSlot
    ? selectedSlot.priceCents / 100
    : selectedService
      ? selectedService.priceCents / 100
      : null;
  const summary = selectedService && selectedDate && selectedSlot
    ? `${fullDate(selectedDate)} · ${selectedSlot.slotDisplay.split(' - ')[0]} · NPR ${(slotPrice ?? 0).toLocaleString("en-NP")}`
    : null;

  return (
    <FocusTrap active={open} focusTrapOptions={{ allowOutsideClick: true, fallbackFocus: "[data-testid='booking-modal']" }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-modal-title"
        className="fixed inset-0 z-[80] flex items-end justify-center sm:items-center"
        data-testid="booking-modal"
        tabIndex={-1}
      >
        <div
          className="absolute inset-0 bg-black/60"
          onClick={onClose}
          role="button"
          tabIndex={0}
          aria-label="Close overlay"
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onClose();
            }
          }}
        />
        <div className="relative z-10 flex max-h-[94dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-border bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-2xl">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-5">
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
                <Scissors className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <div className="text-xs text-muted-foreground">Book with</div>
                <div id="booking-modal-title" className="truncate text-base font-semibold text-foreground">
                  {stylist.displayName}
                </div>
                {branchLabel && (
                  <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    <MapPin className="h-3 w-3 shrink-0" /> {branchLabel}
                  </div>
                )}
              </div>
            </div>
            <button
              ref={closeButtonRef}
              type="button"
              aria-label="Close"
              onClick={onClose}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-5">
            {/* 1. Service */}
            <div>
              <div className="mb-2 text-sm font-semibold text-foreground">1. Select a service</div>
              <div className="space-y-2" data-testid="service-list">
                {stylist.services.map((svc) => {
                  const active = selectedService?.id === svc.id;
                  return (
                    <label
                      key={svc.id}
                      className={cn(
                        "flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-xl border-2 px-3 py-2 text-sm transition-colors focus-within:ring-2 focus-within:ring-brand-blue/40",
                        active ? "border-primary bg-secondary" : "border-border hover:border-primary/40"
                      )}
                    >
                      <input
                        type="radio"
                        name="service"
                        className="sr-only"
                        checked={active}
                        onChange={() => {
                          setSelectedService(svc);
                          setSelectedSlot(null);
                          setJustAdded(null);
                        }}
                        aria-label={`Service ${svc.name}`}
                      />
                      <div className="min-w-0">
                        <div className="font-medium text-foreground">{svc.name}</div>
                        <div className="text-xs text-muted-foreground">{svc.durationMinutes} mins</div>
                      </div>
                      <div className="price shrink-0 text-primary">NPR {(svc.priceCents / 100).toLocaleString("en-NP")}</div>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* 2. Date: weekday + day + month chips (W-16) */}
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <CalendarDays className="h-4 w-4 text-gold-dark" />
                2. Pick a date
              </div>
              <div className="snap-rail -mx-1 gap-2 px-1 pb-1" data-testid="date-grid">
                {days.map((d) => {
                  const key = d.toISOString().slice(0, 10);
                  const active = selectedDate?.toDateString() === d.toDateString();
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => {
                        setSelectedDate(d);
                        setSelectedSlot(null);
                      }}
                      aria-pressed={active}
                      aria-label={`Date ${d.toDateString()}`}
                      className={cn(
                        "flex h-[72px] min-w-[60px] flex-col items-center justify-center rounded-xl border-2 transition-colors",
                        active
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-white text-foreground hover:border-primary/40"
                      )}
                    >
                      <span className={cn("text-[11px] font-medium uppercase", active ? "text-white/80" : "text-muted-foreground")}>
                        {WEEKDAY.format(d)}
                      </span>
                      <span className="text-xl font-bold leading-none tabular-nums">{d.getDate()}</span>
                      <span className={cn("text-[11px] font-medium", active ? "text-white/80" : "text-muted-foreground")}>
                        {MONTH.format(d)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Time */}
            <div>
              <div className="mb-2 inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Clock className="h-4 w-4 text-gold-dark" />
                3. Select a time
              </div>
              {!selectedService || !selectedDate ? (
                <p className="rounded-xl border border-dashed border-border p-4 text-center text-sm text-muted-foreground">
                  Choose a service and a date to see free times.
                </p>
              ) : isLoadingSlots ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                </div>
              ) : bookingError ? (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {bookingError}
                </div>
              ) : availableSlots.length === 0 ? (
                <div className="rounded-xl border border-border bg-muted/50 p-4 text-center text-sm text-muted-foreground">
                  No available time slots for {fullDate(selectedDate)}. Try another date.
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4" data-testid="time-grid">
                    {availableSlots.map((slot: AvailableSlot) => {
                      const active = selectedSlot?.slotStartUtc === slot.slotStartUtc;
                      const status = slot.status || (slot.isAvailable ? 'available' : 'unavailable');
                      const disabled = status !== 'available';

                      const stateClass =
                        status === 'available'
                          ? active
                            ? "border-primary bg-primary text-primary-foreground shadow"
                            : "border-border bg-white text-foreground hover:border-primary/50"
                          : "cursor-not-allowed border-border bg-muted/60 text-muted-foreground/70 line-through";

                      return (
                        <button
                          key={slot.slotStartUtc}
                          type="button"
                          onClick={() => !disabled && setSelectedSlot(slot)}
                          disabled={disabled}
                          aria-pressed={active}
                          className={cn("min-h-11 rounded-xl border-2 px-2 text-sm font-semibold tabular-nums transition-colors", stateClass)}
                          aria-label={`Time ${slot.slotDisplay} - ${status}`}
                          title={
                            status === 'booked' ? 'Already booked'
                              : status === 'reserved' ? 'Held by another customer for a few minutes'
                                : status === 'in_break' ? 'Break time'
                                  : status === 'unavailable' ? 'Unavailable'
                                    : 'Available'
                          }
                        >
                          {slot.slotDisplay.split(' - ')[0]}
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground">Crossed-out times are already taken.</p>
                </>
              )}
            </div>
          </div>

          {/* Appointments reserved so far. Each one is a separate reservation; they
              all travel to checkout together. */}
          {bookingItems.length > 0 && (
            <div className="shrink-0 border-t border-border bg-muted/40 px-4 py-3 sm:px-5" data-testid="booking-cart-summary">
              <div className="mb-2 flex items-center justify-between">
                <div className="text-sm font-semibold text-foreground">
                  {bookingItems.length} appointment{bookingItems.length === 1 ? "" : "s"} ready
                </div>
                <div className="price text-primary">
                  NPR {bookingItems.reduce((sum, b) => sum + b.price, 0).toLocaleString("en-NP")}
                </div>
              </div>
              <ul className="max-h-24 space-y-0.5 overflow-y-auto">
                {bookingItems.map((b) => (
                  <li key={b.reservation_id} className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                    <span className="truncate">
                      {b.service_name}
                      {b.start_time && (
                        <span>
                          {" · "}
                          {new Date(b.start_time).toLocaleString("en-GB", {
                            timeZone: "Asia/Kathmandu",
                            weekday: "short",
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeBookingItem(b.reservation_id)}
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-red-50 hover:text-sale"
                      aria-label={`Remove ${b.service_name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Footer: summary echo (S-19) + actions */}
          <div className="shrink-0 border-t border-border bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
            <div className="mb-2 min-h-5 text-sm" aria-live="polite">
              {justAdded ? (
                <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                  <Check className="h-4 w-4" />
                  {justAdded} added — pick another service or check out
                </span>
              ) : selectedService ? (
                <span className="text-foreground">
                  <span className="font-semibold">{selectedService.name}</span>
                  <span className="text-muted-foreground"> · {selectedService.durationMinutes} mins</span>
                  {summary && <span className="block font-semibold text-primary">{summary}</span>}
                </span>
              ) : (
                <span className="text-muted-foreground">Select a service, date and time</span>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              {bookingItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    router.push("/checkout");
                  }}
                  className="inline-flex min-h-12 items-center justify-center rounded-[10px] bg-gold px-5 text-sm font-semibold text-gold-ink hover:bg-gold-bright sm:order-2"
                  data-testid="booking-go-to-checkout"
                >
                  Go to checkout ({bookingItems.length})
                </button>
              )}
              <button
                type="button"
                onClick={handleConfirm}
                disabled={!canConfirm}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-[10px] bg-primary px-5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50 sm:order-1"
              >
                {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
                {bookingItems.length > 0 ? "Add another" : "Confirm & add to cart"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </FocusTrap>
  );
}
