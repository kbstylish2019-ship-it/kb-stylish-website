"use client";
import { devLog } from '@/lib/devLog';
import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import type { Address, CartProductItem, OrderCosts, PaymentMethod, CartBookingItem as CheckoutBookingItem } from "@/lib/types";
import type { CartBookingItem as StoreCartBookingItem } from "@/lib/store/decoupledCartStore";
import BookingDetails from "@/components/checkout/BookingDetails";
import ProductList from "@/components/checkout/ProductList";
import ComboGroup from "@/components/cart/ComboGroup";
import ShippingForm from "@/components/checkout/ShippingForm";
import ServiceDetailsForm, { serviceDetailsErrors, type ServiceLocation } from "@/components/checkout/ServiceDetailsForm";
import OrderSummary from "@/components/checkout/OrderSummary";
import ChangeAppointmentModal from "@/components/booking/ChangeAppointmentModal";
import type { StylistWithServices } from "@/lib/apiClient";
import useDecoupledCartStore, { groupCartItemsByCombo } from "@/lib/store/decoupledCartStore";
import { cartAPI } from "@/lib/api/cartClient";
import {
  getEmptyAddress,
  validateAddress,
  calculateCosts,
} from "@/lib/mock/checkout";
import { describeMissing, isInsideValley, validateAddressFields } from "@/lib/checkout/address";

export default function CheckoutClient() {
  const router = useRouter();
  // Use the new decoupled store with separated products and bookings
  const productItems = useDecoupledCartStore((state) => state.productItems);
  const bookingItems = useDecoupledCartStore((state) => state.bookingItems);
  const updateProductQuantity = useDecoupledCartStore((state) => state.updateProductQuantity);
  const removeProductItem = useDecoupledCartStore((state) => state.removeProductItem);
  const removeBookingItem = useDecoupledCartStore((state) => state.removeBookingItem);
  const removeComboItem = useDecoupledCartStore((state) => state.removeComboItem);
  const updateComboQuantity = useDecoupledCartStore((state) => state.updateComboQuantity);
  const isRemovingCombo = useDecoupledCartStore((state) => state.isRemovingCombo);
  const isUpdatingItem = useDecoupledCartStore((state) => state.isUpdatingItem);
  const clearCart = useDecoupledCartStore((state) => state.clearCart);
  const grandTotal = useDecoupledCartStore((state) => state.grandTotal);

  // Group items by combo
  const { comboGroups, regularItems } = React.useMemo(
    () => groupCartItemsByCombo(productItems),
    [productItems]
  );

  // Combine items for display (temporarily for compatibility)
  const items = [...productItems, ...bookingItems];

  // Debug logging to identify items
  React.useEffect(() => {
    devLog('[CheckoutClient] Product items:', productItems);
    devLog('[CheckoutClient] Combo groups:', comboGroups);
    devLog('[CheckoutClient] Regular items:', regularItems);
    devLog('[CheckoutClient] Booking items:', bookingItems);
  }, [productItems, bookingItems, comboGroups, regularItems]);

  const [address, setAddress] = React.useState<Address>(getEmptyAddress());
  const [discountCode, setDiscountCode] = React.useState<string>("");
  // QA W-02 (2 Dec 2026): Cash on delivery / Pay at the salon is always offered and tagged EASIEST, so it starts
  // selected. Leaving it blank added a required tap that the disabled button did not explain (W-01).
  const [payment, setPayment] = React.useState<PaymentMethod | undefined>("cod");

  // Persist the address across reloads. Sessions expire after ~1 hour, and placing
  // an order while logged out bounces to /auth/login?redirect=/checkout; on return
  // the form was blank (getEmptyAddress on remount), so everything typed was lost.
  const ADDRESS_KEY = "kb_checkout_address";
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(ADDRESS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        // Merge over the default so a stored older shape (pre-district/landmark) still loads.
        setAddress((prev) => ({ ...prev, ...parsed }));
      }
    } catch { /* ignore corrupt storage */ }
  }, []);
  React.useEffect(() => {
    try { localStorage.setItem(ADDRESS_KEY, JSON.stringify(address)); } catch { /* quota / private mode */ }
  }, [address]);

  // Enhanced state management for order processing
  const [isProcessingOrder, setIsProcessingOrder] = useState(false);
  // QA W-03 (2 Dec 2026): state updates are async, so two taps inside one render could both pass the
  // `isProcessingOrder` check and send two create-order-intent requests. A ref flips synchronously.
  const placingRef = React.useRef(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  // The real ORD-... number. It is the only identifier /track-order accepts, so it
  // has to reach the confirmation page -- the payment intent id is meaningless there.
  const [orderNumber, setOrderNumber] = useState<string | null>(null);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderTotal, setOrderTotal] = useState<number>(0); // Store the total before clearing cart
  // Set when the customer presses a disabled Place Order, so every outstanding
  // field error is revealed at once rather than only on blur.
  const [attemptedSubmit, setAttemptedSubmit] = useState(false);
  // Captured at placement time (the cart is cleared by the worker after success,
  // so it can't be read from the delayed redirect).
  const [orderKind, setOrderKind] = useState<'product' | 'booking' | 'mixed'>('product');

  // Change appointment modal state
  const [changeModalOpen, setChangeModalOpen] = useState(false);
  const [selectedBookingToChange, setSelectedBookingToChange] = useState<StoreCartBookingItem | null>(null);

  // Mock stylist data for the change modal (in production, fetch from API)
  const mockStylist: StylistWithServices = {
    id: bookingItems[0]?.stylist_id || '19d02e52-4bb3-4bd6-ae4c-87e3f1543968',
    displayName: bookingItems[0]?.stylist_name || 'Sarah Johnson',
    title: 'Senior Stylist',
    bio: 'Expert stylist with years of experience',
    yearsExperience: 5,
    specialties: ['Hair', 'Makeup'],
    timezone: 'Asia/Kathmandu',
    isActive: true,
    isFeatured: false,
    avatarUrl: '',
    ratingAverage: 4.9,
    totalBookings: 150,
    services: [
      {
        id: '3c203cca-fbe9-411c-bd6c-c03b8c1128fd',
        name: 'Haircut & Style',
        durationMinutes: 60,
        priceCents: 150000,
        slug: 'haircut-style',
        description: 'Professional haircut and styling',
        category: 'Hair',
        requiresConsultation: false
      },
      {
        id: '2ea00cdd-390c-4cfb-9c31-ce77ec7ea074',
        name: 'Bridal Makeup',
        durationMinutes: 90,
        priceCents: 500000,
        slug: 'bridal-makeup',
        description: 'Complete bridal makeup service',
        category: 'Makeup',
        requiresConsultation: true
      },
      {
        id: '30dc36d1-f970-494b-90a0-aa14881daf0a',
        name: 'Hair Color',
        durationMinutes: 120,
        priceCents: 350000,
        slug: 'hair-color',
        description: 'Professional hair coloring',
        category: 'Hair',
        requiresConsultation: true
      },
      {
        id: '9f18f1b3-47f2-4450-a7ed-26c531933f86',
        name: 'Facial Treatment',
        durationMinutes: 60,
        priceCents: 200000,
        slug: 'facial-treatment',
        description: 'Relaxing facial treatment',
        category: 'Skincare',
        requiresConsultation: false
      },
      {
        id: 'ce7ec3b7-c363-404b-a682-be54a3e0312c',
        name: 'Manicure',
        durationMinutes: 45,
        priceCents: 80000,
        slug: 'manicure',
        description: 'Professional nail care',
        category: 'Nails',
        requiresConsultation: false
      }
    ]
  };

  // Map the decoupled store items to the expected format
  const products = React.useMemo(
    () => productItems.map((item): CartProductItem => {
      // 🔍 DEBUG: Log each item transformation
      devLog('[CheckoutClient] Transforming item:', {
        id: item.id,
        product_name: item.product_name,
        store_price: item.price,
        quantity: item.quantity
      });

      // Transform from CartProductItem to display format
      return {
        type: "product",
        id: item.id,
        name: item.product_name || 'Product',
        variant: item.variant_name,
        variantId: item.variant_id,
        variantData: item.variant_data,  // ⭐ Include structured variant data
        imageUrl: item.image_url,
        price: item.price,
        quantity: item.quantity,
      };
    }),
    [productItems]
  );

  const bookings = React.useMemo(
    () => bookingItems.map((item): CheckoutBookingItem => ({
      type: "booking",
      booking: {
        id: item.reservation_id,
        service: item.service_name,
        stylist: item.stylist_name,
        date: item.start_time,
        time: new Date(item.start_time).toLocaleTimeString('en-US', {
          hour: '2-digit',
          minute: '2-digit'
        }),
        durationMins: Math.round(
          (new Date(item.end_time).getTime() - new Date(item.start_time).getTime()) / 60000
        ),
        price: item.price,
      },
    })),
    [bookingItems]
  );

  // Remove firstBooking - we'll show all bookings

  const discountAmount = React.useMemo(() => {
    // Discount codes feature - Coming soon
    return 0;
  }, [discountCode]);

  const costs: OrderCosts = React.useMemo(
    () => calculateCosts(
      products,
      bookings.reduce((total, item) => total + item.booking.price, 0),
      discountAmount
    ),
    [products, bookings, discountAmount]
  );

  const onQtyChange = (id: string, qty: number, variant?: string) => {
    // Update product quantity
    updateProductQuantity(id, qty);
  };

  const onRemove = (id: string, variant?: string, itemType?: 'product' | 'booking') => {
    devLog('[CheckoutClient] onRemove called:', { id, variant, itemType });
    devLog('[CheckoutClient] Current productItems:', productItems);
    devLog('[CheckoutClient] Current regularItems:', regularItems);

    // Find the item to verify it exists
    const itemToRemove = productItems.find(item => item.id === id);
    devLog('[CheckoutClient] Item to remove:', itemToRemove);

    // FIXED: Use explicit type parameter to avoid ID collision
    if (itemType === 'booking') {
      // For bookings, id is the reservation_id
      removeBookingItem(id);
    } else {
      // For products, use the product removal
      devLog('[CheckoutClient] Removing product with id:', id);
      removeProductItem(id);
    }
  };

  // items.length guard added: the "Your cart is empty" panel used to render above a
  // fully live form, so the button read "Place Order • NPR 0.00" and was clickable.
  // A cart with ONLY appointments is not a delivery: it asks for name + phone and shows the salon as the
  // "Service location" (DESIGN-SYSTEM.md copy rules, 2 Dec 2026). Mixed carts keep the delivery address.
  const servicesOnly = productItems.length === 0 && bookingItems.length > 0;

  // Branches, for the "Service location" block. Bookings made in this browser already carry branch_name/address;
  // bookings re-synced from the server do not, so fall back to the active-branch list.
  const [activeBranches, setActiveBranches] = useState<ServiceLocation[]>([]);
  useEffect(() => {
    if (bookingItems.length === 0) return;
    let cancelled = false;
    fetch('/api/branches')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (cancelled || !d?.success) return;
        setActiveBranches(
          (d.branches || []).map((b: { name: string; address: string | null }) => ({
            name: String(b.name || '').replace('KB Stylish_', 'KB Stylish '),
            address: b.address || null,
          }))
        );
      })
      .catch(() => { /* location block degrades to generic wording */ });
    return () => { cancelled = true; };
  }, [bookingItems.length]);

  const serviceLocations: ServiceLocation[] = React.useMemo(() => {
    const fromItems = new Map<string, ServiceLocation>();
    for (const b of bookingItems) {
      if (b.branch_name) {
        const name = b.branch_name.replace('KB Stylish_', 'KB Stylish ');
        fromItems.set(name, { name, address: b.branch_address || null });
      }
    }
    if (fromItems.size > 0) return [...fromItems.values()];
    // Only name a branch when it is unambiguous (exactly one active branch).
    return activeBranches.length === 1 ? activeBranches : [];
  }, [bookingItems, activeBranches]);

  const addressValid = servicesOnly
    ? Object.keys(serviceDetailsErrors(address)).length === 0
    : validateAddress(address);
  const canPlaceOrder = addressValid && Boolean(payment) && items.length > 0;

  // Why the button is disabled, in words. Previously it just greyed out, with the
  // fields a long scroll away on mobile and nothing marked required.
  const blockedReason = React.useMemo(() => {
    if (items.length === 0) return 'Your cart is empty.';
    if (servicesOnly) {
      const errs = serviceDetailsErrors(address);
      if (errs.fullName && errs.phone) return 'Add your name and mobile number to continue.';
      if (errs.fullName) return 'Add your name to continue.';
      if (errs.phone) return 'Add a valid mobile number to continue.';
    } else {
      const missing = describeMissing(address);
      if (missing) return missing;
    }
    if (!payment) return 'Choose how you want to pay.';
    return null;
  }, [items.length, address, payment, servicesOnly]);

  // QA W-04: undefined district (not chosen yet) counts as inside, so the summary keeps the neutral "Free" + policy line.
  const outsideValley = !servicesOnly && Boolean(address.district?.trim()) && !isInsideValley(address.district);

  // QA W-01 (2 Dec 2026): tapping the greyed Place order now takes the customer to the first thing that is missing
  // (scroll + focus), instead of leaving them to find it. Field ids are the ones ShippingForm/ServiceDetailsForm render.
  const onBlockedAttempt = React.useCallback(() => {
    setAttemptedSubmit(true);
    let targetId: string | null = null;
    if (servicesOnly) {
      const errs = serviceDetailsErrors(address);
      if (errs.fullName) targetId = 'svc-fullName';
      else if (errs.phone) targetId = 'svc-phone';
    } else {
      const errs = validateAddressFields(address);
      const order = ['fullName', 'phone', 'region', 'district', 'city', 'area', 'landmark'] as const;
      const first = order.find((k) => errs[k]);
      if (first) targetId = first;
    }
    if (!targetId && !payment) targetId = 'payment-methods';
    if (!targetId) return;
    // Next frame, so the newly revealed error messages are laid out before we scroll.
    requestAnimationFrame(() => {
      const el = document.getElementById(targetId!);
      if (!el) return;
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const focusable = el.matches('input,select,textarea,button')
        ? el
        : el.querySelector<HTMLElement>('input,select,textarea,button');
      focusable?.focus({ preventScroll: true });
    });
  }, [servicesOnly, address, payment]);

  /**
   * Production-ready order placement with real payment gateway integration
   */
  // Redirect to order confirmation after success
  useEffect(() => {
    if (orderSuccess && paymentIntentId) {
      const timer = setTimeout(() => {
        const params = new URLSearchParams({ payment_intent_id: paymentIntentId });
        if (orderNumber) params.set('order_number', orderNumber);
        // Tell the confirmation page what this order is, so it shows appointment
        // language for bookings instead of "out for delivery / pay cash to the rider".
        params.set('kind', orderKind);
        router.push(`/order-confirmation?${params.toString()}`);
        // QA W-03 (2 Dec 2026): was a fixed 3000 ms on top of the order call and the polling - about 3 s of the
        // ~7 s the buyer waited. The success modal already shows the number; 1.5 s is enough to read it.
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [orderSuccess, paymentIntentId, orderNumber, orderKind, router]);

  const onPlaceOrder = async () => {
    if (!canPlaceOrder || isProcessingOrder || placingRef.current || !payment) return;
    placingRef.current = true;

    setIsProcessingOrder(true);
    setOrderError(null);

    try {
      const bookingReservationIds = bookingItems
        .map((item) => item.reservation_id || item.id)
        .filter(Boolean);

      // Snapshot what this order is before the cart is cleared on success.
      setOrderKind(
        bookingItems.length > 0
          ? (productItems.length > 0 ? 'mixed' : 'booking')
          : 'product'
      );

      // Step 1: Create order intent with backend (includes payment gateway integration)
      devLog('[CheckoutClient] Creating order intent with payment method:', payment);
      const response = await cartAPI.createOrderIntent({
        payment_method: payment as 'esewa' | 'khalti' | 'npx' | 'cod',
        // create-order-intent still takes a shipping_address object (server contract unchanged). For a
        // service-only cart there is no delivery address, so the salon branch is sent as the address: branch
        // name + address string in address_line1 and "Service booking - no delivery" in line 2. If the branch is
        // unknown the line says so rather than inventing one.
        shipping_address: servicesOnly ? {
          name: address.fullName,
          phone: address.phone,
          address_line1: serviceLocations.length > 0
            ? serviceLocations.map((l) => [l.name, l.address].filter(Boolean).join(', ')).join(' | ')
            : 'Service booking at KB Stylish salon branch',
          address_line2: 'Service booking - no delivery',
          city: 'Kathmandu',
          state: 'Bagmati Province',
          postal_code: '',
          country: 'Nepal',
          notes: address.notes || undefined
        } : {
          name: address.fullName,
          phone: address.phone,
          // Tole/street first, then the landmark -- the two lines a rider actually reads.
          address_line1: address.area,
          address_line2: [address.landmark, address.line2].filter(Boolean).join(' — ') || undefined,
          city: [address.city, address.district].filter(Boolean).join(', '),
          state: address.region,
          // Deliberately empty. This used to hardcode '44600' on every order in the
          // country, so a Pokhara delivery was stamped with a Kathmandu postcode and
          // that value flowed through to the courier label. Nepal's postcodes are not
          // used in practice; a blank is honest, a wrong one is not.
          postal_code: '',
          country: 'Nepal',
          notes: address.notes || undefined  // Delivery instructions
        },
        bookingReservationIds,
        metadata: {
          discount_code: discountCode || undefined,
        }
      });

      devLog('[CheckoutClient] Order intent response:', response);

      if (!response.success) {
        // Handle specific error cases
        // Safely check response.details regardless of type (string or array)
        const details = (response as any).details as unknown;
        const detailsStr = typeof details === 'string' ? details : '';
        const detailsArr = Array.isArray(details) ? (details as unknown[]) : [];
        const hasInsufficientStock = (
          detailsArr.some((d) => String(d).includes('Insufficient')) ||
          detailsStr.includes('Insufficient')
        );

        const hasAuthError = (response.error?.includes('Authentication required') ?? false)
          || (response.error?.includes('Invalid authentication token') ?? false)
          || (response.error?.includes('401') ?? false)
          || detailsStr.includes('authentication')
          || detailsStr.includes('401')
          || detailsArr.some((d) => String(d).includes('authentication'));

        if (hasInsufficientStock) {
          setOrderError('Some items in your cart are no longer available. Please review your cart.');
        } else if (response.error?.includes('Cart is empty')) {
          setOrderError('Your cart is empty. Please add items to continue.');
        } else if (hasAuthError) {
          // Guest user trying to checkout - redirect to login page
          devLog('[CheckoutClient] Guest user detected, redirecting to login');
          placingRef.current = false;
          setIsProcessingOrder(false);
          // Redirect to login page with return URL
          router.push('/auth/login?redirect=/checkout');
          return;
        } else {
          // Surface the gateway's own message when there is one. Without this the
          // customer only ever sees "Failed to initiate <gateway> payment", which
          // hides actionable reasons like Khalti's Rs 10 live-mode minimum.
          const base = response.error || 'Failed to process order. Please try again.';
          setOrderError(detailsStr ? `${base} — ${detailsStr}` : base);
        }
        placingRef.current = false;
        setIsProcessingOrder(false);
        return;
      }

      // Step 2: Handle payment gateway redirect based on method
      if (response.payment_method === 'npx') {
        // NPX: Auto-submit form to redirect to NPX gateway
        devLog('[CheckoutClient] Redirecting to NPX with form fields');
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = response.payment_url!;

        // Add all form fields from response
        Object.entries(response.form_fields || {}).forEach(([key, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value;
          form.appendChild(input);
        });

        document.body.appendChild(form);
        form.submit();
        // User will be redirected, no need to continue

      } else if (response.payment_method === 'esewa') {
        // eSewa: Auto-submit form to redirect to gateway
        devLog('[CheckoutClient] Redirecting to eSewa with form fields');
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = response.payment_url!;

        // Add all form fields from response
        Object.entries(response.form_fields || {}).forEach(([key, value]) => {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value;
          form.appendChild(input);
        });

        document.body.appendChild(form);
        form.submit();
        // User will be redirected, no need to continue

      } else if (response.payment_method === 'khalti') {
        // Khalti: Direct redirect to payment URL
        devLog('[CheckoutClient] Redirecting to Khalti:', response.payment_url);
        window.location.href = response.payment_url!;
        // User will be redirected, no need to continue
      } else if (response.payment_method === 'cod' || response.redirect_to_success) {
        // COD: Poll for order confirmation before showing success
        devLog('[CheckoutClient] COD Order - waiting for confirmation...');
        setOrderTotal(costs.total);
        setPaymentIntentId(response.payment_intent_id || null);

        // Poll for the order row. QA W-03 (2 Dec 2026): 20 x 500 ms instead of 10 x 1000 ms - the same 10 s ceiling,
        // but the worker's row is picked up up to ~0.5 s sooner on every poll that misses.
        if (response.payment_intent_id) {
          const confirmationResult = await cartAPI.pollOrderConfirmation(
            response.payment_intent_id,
            20,  // maxAttempts
            500  // intervalMs
          );

          if (confirmationResult.success) {
            // Keep it: this is what the customer must be shown and must be able to track.
            if (confirmationResult.orderNumber) {
              setOrderNumber(confirmationResult.orderNumber);
            }
          } else {
            // Order still processing - show success anyway but with note
            devLog('[CheckoutClient] COD Order still processing, showing success');
          }
        }

        setOrderSuccess(true);

        // Cart will be cleared by the order-worker in the database
        // The store will sync on next page load

        // Finalize state. placingRef stays true on purpose: the order exists, a second tap must not create another.
        setIsProcessingOrder(false);
      }

    } catch (error) {
      console.error('[CheckoutClient] Order processing error:', error);
      setOrderError('An unexpected error occurred. Please try again.');
      placingRef.current = false;
      setIsProcessingOrder(false);
    }
  };

  const clearOrderError = () => {
    setOrderError(null);
  };

  // QA W-13 (2026-11-30): with an empty cart the page showed "Your cart is empty" directly above
  // the full delivery-address form and the order summary. Show ONLY the empty state. Not while an
  // order is being placed / just succeeded: the cart is cleared at that moment and the success
  // modal and processing state must keep their normal page behind them.
  const isEmptyCart = items.length === 0 && !isProcessingOrder && !orderSuccess;

  return (
    <div className="mx-auto max-w-7xl px-3 py-4 pb-10 sm:px-6 md:py-6 lg:px-8">
      <h1 className="mb-4 text-2xl font-bold tracking-tight text-foreground">Checkout</h1>
      {isEmptyCart ? (
        <div className="rounded-xl border border-border bg-white p-8 text-center shadow-sm">
          <p className="font-semibold text-foreground">Your cart is empty</p>
          <p className="mt-1 text-sm text-muted-foreground">Add something to your cart to check out.</p>
          <Link href="/shop" className="mt-4 inline-flex min-h-11 items-center rounded-[10px] bg-primary px-6 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Continue shopping
          </Link>
        </div>
      ) : (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3 lg:gap-8">
        <div className="lg:col-span-2 space-y-4">
          {/* Show All Bookings */}
          {bookings.length > 0 && (
            <div className="rounded-xl border border-border bg-white p-4 shadow-sm md:p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-semibold text-foreground">
                  Your appointment{bookings.length > 1 ? 's' : ''}
                </h2>
              </div>
              <div className="space-y-4">
                {bookings.map((bookingWrapper, index) => {
                  const booking = bookingWrapper.booking;
                  const startDate = new Date(booking.date);
                  // Use a unique key combining index and booking properties
                  const uniqueKey = booking.id || `booking-${index}-${booking.service}-${booking.date}`;
                  return (
                    <div key={uniqueKey} className="flex flex-col sm:flex-row items-start gap-4 rounded-xl border border-border bg-muted/40 p-4">
                      <div className="flex-shrink-0">
                        <div className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-primary">
                          <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 2C5.58 2 2 5.58 2 10s3.58 8 8 8 8-3.58 8-8-3.58-8-8-8zm3.5 6L10 10.5 6.5 8 8 6.5 10 8.5 12 6.5 13.5 8z" clipRule="evenodd" />
                          </svg>
                        </div>
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-semibold text-gray-900">{booking.service}</h3>
                        <p className="text-sm text-gray-600 mt-1">with {booking.stylist}</p>
                        <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-gray-500">
                          <div className="flex items-center gap-1">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                            </svg>
                            {startDate.toLocaleDateString('en-US', {
                              weekday: 'short',
                              month: 'short',
                              day: 'numeric'
                            })}
                          </div>
                          <div className="flex items-center gap-1">
                            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
                            </svg>
                            {booking.time} • {booking.durationMins} mins
                          </div>
                        </div>
                      </div>
                      <div className="sm:text-right w-full sm:w-auto mt-3 sm:mt-0">
                        <div className="flex items-center justify-between sm:block">
                          <p className="price text-foreground">NPR {booking.price.toLocaleString('en-NP')}</p>
                        </div>
                        <div className="mt-1 flex gap-1 sm:justify-end">
                          <button
                            onClick={() => {
                              const bookingItem = bookingItems.find(b =>
                                b.reservation_id === booking.id ||
                                b.id === booking.id
                              );
                              if (bookingItem) {
                                setSelectedBookingToChange(bookingItem);
                                setChangeModalOpen(true);
                              }
                            }}
                            className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-brand-blue hover:underline"
                          >
                            Change
                          </button>
                          <button
                            onClick={() => {
                              devLog('[CheckoutClient] DEBUG - Full booking object:', booking);
                              devLog('[CheckoutClient] DEBUG - Full bookingItems:', bookingItems);

                              // CRITICAL FIX: booking.id is undefined!
                              // bookingItems have the actual data, find by matching other fields
                              const matchingItem = bookingItems.find(item =>
                                item.service_name === booking.service &&
                                item.stylist_name === booking.stylist
                              );

                              if (matchingItem) {
                                devLog('[CheckoutClient] Found matching item, removing:', matchingItem.reservation_id);
                                onRemove(matchingItem.reservation_id, undefined, 'booking');
                              } else {
                                console.error('[CheckoutClient] Could not find matching booking item!');
                              }
                            }}
                            className="inline-flex min-h-11 items-center px-2 text-sm font-medium text-sale hover:underline"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Show Combo Groups */}
          {comboGroups.length > 0 && (
            <div className="space-y-4 mb-4">
              {comboGroups.map((group) => (
                <ComboGroup
                  key={group.comboGroupId}
                  comboGroupId={group.comboGroupId}
                  comboName={group.comboName}
                  items={group.items.map(item => ({
                    type: "product" as const,
                    id: item.id,
                    name: item.product_name,
                    variant: item.variant_name,
                    variantId: item.variant_id,
                    variantData: item.variant_data,
                    imageUrl: item.image_url,
                    price: item.price,
                    quantity: item.quantity,
                  }))}
                  originalTotal={group.originalTotal}
                  discountedTotal={group.discountedTotal}
                  onRemove={removeComboItem}
                  onQuantityChange={updateComboQuantity}
                  isRemoving={isRemovingCombo === group.comboGroupId}
                  isUpdating={isUpdatingItem[group.comboGroupId] || false}
                />
              ))}
            </div>
          )}

          {/* Show Regular Products */}
          {regularItems.length > 0 && (
            <ProductList
              items={regularItems.map(item => ({
                type: "product" as const,
                id: item.id,
                name: item.product_name,
                variant: item.variant_name,
                variantId: item.variant_id,
                variantData: item.variant_data,
                imageUrl: item.image_url,
                price: item.price,
                quantity: item.quantity,
              }))}
              onQtyChange={onQtyChange}
              onRemove={onRemove}
            />
          )}

          {servicesOnly ? (
            <ServiceDetailsForm
              address={address}
              onChange={setAddress}
              locations={serviceLocations}
              showAllErrors={attemptedSubmit}
            />
          ) : (
            <>
              <ShippingForm
                address={address}
                onChange={setAddress}
                showAllErrors={attemptedSubmit}
                title={bookings.length > 0 ? 'Delivery address (for your products)' : 'Delivery address'}
              />
              {/* Mixed cart: products part = delivery address, services part = the branch (DESIGN-SYSTEM.md). */}
              {bookings.length > 0 && (
                <div className="rounded-xl bg-secondary/70 p-4 text-sm">
                  <p className="font-semibold text-primary">Service location (for your appointments)</p>
                  {serviceLocations.length > 0 ? (
                    <ul className="mt-1 space-y-1">
                      {serviceLocations.map((l) => (
                        <li key={l.name} className="text-foreground">
                          {l.name}
                          {l.address && <span className="text-muted-foreground"> - {l.address}</span>}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-1 text-muted-foreground">Your appointment is at the KB Stylish salon branch you chose.</p>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        <div className="lg:col-span-1">
          <div className="lg:sticky lg:top-28">
            <OrderSummary
              servicesOnly={servicesOnly}
              costs={costs}
              discountCode={discountCode}
              onDiscountCodeChange={setDiscountCode}
              selectedPayment={payment}
              onPaymentSelect={setPayment}
              onPlaceOrder={onPlaceOrder}
              placeOrderEnabled={canPlaceOrder}
              blockedReason={blockedReason}
              onBlockedAttempt={onBlockedAttempt}
              outsideValley={outsideValley}
              isProcessing={isProcessingOrder}
              error={orderError}
              onClearError={clearOrderError}
            />
          </div>
        </div>
      </div>
      )}

      {/* Success Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="order-success-title">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 text-center shadow-2xl animate-in fade-in zoom-in duration-300">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 shadow-lg">
              <svg className="h-8 w-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h2 id="order-success-title" className="mb-2 text-2xl font-bold text-foreground">
              {orderKind === 'booking' ? 'Appointment booked!' : 'Order placed!'}
            </h2>
            <p className="mb-4 text-muted-foreground">
              {orderKind === 'booking' ? 'Your appointment' : 'Your order'}{' '}
              <span className="font-mono font-semibold text-primary">#{orderNumber || paymentIntentId?.slice(-8)}</span> has been confirmed.
            </p>
            <div className="space-y-1 text-sm text-muted-foreground">
              <p>Save this number{orderKind === 'booking' ? '' : ' for tracking'}.</p>
              <p className="text-xs">Questions? Call <a href="tel:+9779801227448" className="font-medium text-brand-blue">+977 9801227448</a></p>
              <p className="mt-2 animate-pulse text-xs">Taking you to the details...</p>
            </div>
            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">Total amount</p>
              <p className="price text-2xl text-gold-dark">
                NPR {(orderTotal || costs.total).toLocaleString("en-NP")}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Change Appointment Modal */}
      {selectedBookingToChange && (
        <ChangeAppointmentModal
          booking={selectedBookingToChange}
          stylist={{
            ...mockStylist,
            id: selectedBookingToChange.stylist_id,
            displayName: selectedBookingToChange.stylist_name
          }}
          open={changeModalOpen}
          onClose={() => {
            setChangeModalOpen(false);
            setSelectedBookingToChange(null);
          }}
        />
      )}

      {/* Auth Modal - Removed, using page redirect instead */}
    </div>
  );
}
