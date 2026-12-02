"use client";
import React from "react";
import { MapPin, Phone } from "lucide-react";
import type { Address } from "@/lib/types";
import { validateAddressFields, normalisePhone, type AddressErrors } from "@/lib/checkout/address";

/**
 * Checkout contact block for a cart that contains ONLY services (appointments).
 *
 * DESIGN-SYSTEM.md copy rule (2 Dec 2026): a service booking never says "shipping" or "delivery". The client's first
 * complaint after five minutes on the site was "Service booking asks for 'shipping address'". A service-only cart
 * therefore asks for "Your details" (name, phone, notes) and shows the branch as the "Service location" - the booking
 * happens at the salon the customer chose, so there is no address to collect.
 */

export interface ServiceLocation {
  name: string;
  address: string | null;
}

const inputBase =
  "min-h-11 w-full rounded-[10px] border bg-white px-3 text-base text-foreground placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 md:text-sm";
const ok = "border-input focus:border-brand-blue focus:ring-brand-blue/25";
const bad = "border-sale focus:border-sale focus:ring-sale/25";

function Req() {
  return (
    <span className="text-sale" aria-hidden="true">
      {" "}
      *
    </span>
  );
}

/** Only name + phone matter for a salon visit; the address fields are not asked, so they are not validated. */
export function serviceDetailsErrors(a: Address): AddressErrors {
  const all = validateAddressFields(a);
  const e: AddressErrors = {};
  if (all.fullName) e.fullName = all.fullName;
  if (all.phone) e.phone = all.phone;
  return e;
}

export default function ServiceDetailsForm({
  address,
  onChange,
  locations,
  showAllErrors = false,
}: {
  address: Address;
  onChange: (a: Address) => void;
  /** Distinct branches of the appointments in the cart. */
  locations: ServiceLocation[];
  showAllErrors?: boolean;
}) {
  const [touched, setTouched] = React.useState<Record<string, boolean>>({});
  const errors = serviceDetailsErrors(address);
  const show = (f: "fullName" | "phone") => Boolean((showAllErrors || touched[f]) && errors[f]);
  const blur = (f: string) => () => setTouched((t) => ({ ...t, [f]: true }));

  return (
    <section aria-labelledby="your-details" className="rounded-xl border border-border bg-white p-4 shadow-sm md:p-5">
      <h2 id="your-details" className="mb-1 text-lg font-semibold text-foreground">
        Your details
      </h2>
      <p className="mb-4 text-xs text-muted-foreground">
        Fields marked <span className="text-sale">*</span> are required. We use these to confirm your appointment.
      </p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="svc-fullName">
            Full name
            <Req />
          </label>
          <input
            id="svc-fullName"
            value={address.fullName}
            onChange={(e) => onChange({ ...address, fullName: e.target.value })}
            onBlur={blur("fullName")}
            aria-invalid={show("fullName")}
            aria-describedby={show("fullName") ? "svc-fullName-error" : undefined}
            className={`${inputBase} ${show("fullName") ? bad : ok}`}
            placeholder="e.g. Sita Sharma"
            autoComplete="name"
          />
          {show("fullName") && (
            <p id="svc-fullName-error" role="alert" className="mt-1 text-xs text-sale">
              {errors.fullName}
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="svc-phone">
            Mobile number
            <Req />
          </label>
          <input
            id="svc-phone"
            type="tel"
            inputMode="numeric"
            maxLength={14}
            value={address.phone}
            onChange={(e) => onChange({ ...address, phone: e.target.value })}
            onBlur={() => {
              setTouched((t) => ({ ...t, phone: true }));
              const n = normalisePhone(address.phone);
              if (n && n !== address.phone) onChange({ ...address, phone: n });
            }}
            aria-invalid={show("phone")}
            aria-describedby={show("phone") ? "svc-phone-error" : "svc-phone-hint"}
            className={`${inputBase} ${show("phone") ? bad : ok}`}
            placeholder="98XXXXXXXX"
            autoComplete="tel"
          />
          {show("phone") ? (
            <p id="svc-phone-error" role="alert" className="mt-1 text-xs text-sale">
              {errors.phone}
            </p>
          ) : (
            <p id="svc-phone-hint" className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
              <Phone className="h-3 w-3" /> The salon may call you to confirm your appointment.
            </p>
          )}
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium text-foreground" htmlFor="svc-notes">
            Notes for the stylist (optional)
          </label>
          <textarea
            id="svc-notes"
            rows={2}
            value={address.notes ?? ""}
            onChange={(e) => onChange({ ...address, notes: e.target.value })}
            className={`${inputBase} min-h-[72px] py-2 ${ok}`}
            placeholder="e.g. allergic to ammonia colour, want a layered cut"
          />
        </div>
      </div>

      <div className="mt-5 rounded-xl bg-secondary/70 p-4">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold text-primary">
          <MapPin className="h-4 w-4 text-brand-blue" /> Service location
        </h3>
        {locations.length > 0 ? (
          <ul className="space-y-2">
            {locations.map((l) => (
              <li key={l.name} className="text-sm">
                <p className="font-medium text-foreground">{l.name}</p>
                {l.address && <p className="text-muted-foreground">{l.address}</p>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">Your appointment is at the KB Stylish salon branch you chose.</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">You visit the salon for your appointment. There is nothing to be delivered.</p>
      </div>
    </section>
  );
}
