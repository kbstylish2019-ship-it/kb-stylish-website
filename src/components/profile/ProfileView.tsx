"use client";

import React, { useState } from "react";
import type { UserProfile } from "@/lib/apiClient";
import AvatarUpload from "@/components/upload/AvatarUpload";

interface ProfileViewProps {
  profile: UserProfile;
  /** shown under the name; comes from the sign-in account, not the profile row */
  email?: string | null;
}

/**
 * Profile header: photo, name, member-since.
 * 2 Dec 2026 (QA S-13): the old "Account Status Unverified", "Role Version v6", "Days Active" and "Last Updated"
 * rows were developer fields, not customer information, and are gone. Orders, addresses, rewards and account
 * deletion are separate cards on the page (S-06).
 */
export default function ProfileView({ profile, email }: ProfileViewProps) {
  const [currentAvatarUrl, setCurrentAvatarUrl] = useState(profile.avatar_url);

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6" aria-label="Your details">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="relative shrink-0">
          <AvatarUpload currentAvatarUrl={currentAvatarUrl} onUploadSuccess={setCurrentAvatarUrl} />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="break-words text-2xl font-bold text-[#111827]">{profile.display_name}</h2>
            {profile.is_verified && (
              <span className="inline-flex items-center rounded-full bg-[var(--kb-gold)]/20 px-2 py-0.5 text-xs font-semibold text-[#8a6700]">Verified</span>
            )}
          </div>
          {email && <p className="break-all text-sm text-[#6B7280]">{email}</p>}
          <p className="text-sm text-[#6B7280]">
            Customer since{" "}
            {new Date(profile.created_at).toLocaleDateString("en-GB", { year: "numeric", month: "long", day: "numeric", timeZone: "Asia/Kathmandu" })}
          </p>
          {profile.bio && <p className="mt-3 text-sm leading-relaxed text-[#111827]">{profile.bio}</p>}
        </div>
      </div>
    </section>
  );
}
