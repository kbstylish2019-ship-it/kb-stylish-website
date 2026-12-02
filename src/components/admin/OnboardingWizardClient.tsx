'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { Search, Check, AlertCircle, Loader2, ChevronRight, ChevronLeft } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Step4SpecialtySelection } from './OnboardingWizard_Step4_Specialties';
import BranchSelection from './BranchSelection';
import AvatarUpload from '@/components/upload/AvatarUpload';
import { confirmAction } from '@/components/admin/confirmAsync';
import { nprFromCents } from '@/lib/admin/money';

// Item 9 (2 Dec 2026) — what changed and why:
//  * Progress: the old 7-circle row had min-w-max and scrolled sideways at 390px. Now "Step 3 of 7 · Profile" plus a bar.
//  * Profile step asked 6 things at once. Now: photo (optional), display name (pre-filled from the person's account),
//    title; bio + years are behind "More details". Timezone is fixed to Nepal time (it was a dropdown nobody should touch).
//  * Plain labels (no "in_progress", "MFA", "Promotion"), 44px tap targets, errors are plain sentences next to the buttons.
//  * BUG FIXED: specialties were chosen in step 5 but never sent anywhere (only services + branch were POSTed) — they were
//    silently dropped. Now POSTed to /api/admin/stylist-specialties.
//  * BUG FIXED: after completing, the save-effect re-wrote the finished state to localStorage, so the next visit opened
//    on "Onboarding Complete!" again. Finished state is now never saved, and never restored.
//  * BUG FIXED: services/branch/specialty save failures were console.error only — the admin was told "Complete" with no
//    services saved. Now each failure is listed on the done screen.
//  * Services showed "$12.00"; the salon is in Nepal — now NPR.

// ============================================================================
// TYPES
// ============================================================================

interface UserSearchResult {
  id: string;
  username: string;
  display_name: string;
  email?: string;
}

interface CheckStatus {
  background_check: 'pending' | 'in_progress' | 'passed' | 'failed';
  id_verification: 'pending' | 'submitted' | 'verified' | 'rejected';
  training: boolean;
  mfa: boolean;
}

interface ProfileData {
  display_name: string;
  title: string;
  bio: string;
  years_experience: number;
  timezone: string;
  avatar_url?: string;
}

interface WizardState {
  currentStep: number;
  selectedUser: UserSearchResult | null;
  promotionId: string | null;
  checkStatus: CheckStatus;
  profileData: ProfileData;
  selectedSpecialties: string[];
  selectedServices: string[];
  selectedBranch: string | null;
  completed: boolean;
  stylistUserId: string | null;
}

// ============================================================================
// CONSTANTS
// ============================================================================

const STEPS = [
  { id: 1, name: 'Find the person' },
  { id: 2, name: 'Checks' },
  { id: 3, name: 'Profile' },
  { id: 4, name: 'Branch' },
  { id: 5, name: 'Specialties' },
  { id: 6, name: 'Services' },
  { id: 7, name: 'Review' },
];
const LAST_STEP = STEPS.length;

const INITIAL_STATE: WizardState = {
  currentStep: 1,
  selectedUser: null,
  promotionId: null,
  checkStatus: {
    background_check: 'pending',
    id_verification: 'pending',
    training: false,
    mfa: false,
  },
  profileData: {
    display_name: '',
    title: '',
    bio: '',
    years_experience: 0,
    timezone: 'Asia/Kathmandu',
  },
  selectedSpecialties: [],
  selectedServices: [],
  selectedBranch: null,
  completed: false,
  stylistUserId: null,
};

const STORAGE_KEY = 'stylist_onboarding_wizard_state';

const inputCls =
  'min-h-11 w-full rounded-lg border border-foreground/15 bg-foreground/5 px-3 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)] disabled:opacity-50';

/** Turns a raw API/network message into a plain sentence for salon staff. */
function friendlyError(raw: string): string {
  const m = raw.toLowerCase();
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed')) {
    return 'No internet connection. Check your connection and try again.';
  }
  if (m.includes('unauthorized') || m.includes('forbidden') || m.includes('not authorized')) {
    return 'You do not have permission to do this. Sign in again as an admin.';
  }
  return raw;
}

function Pill({ tone, children }: { tone: 'good' | 'bad' | 'neutral'; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1',
        tone === 'good' && 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:ring-emerald-500/30',
        tone === 'bad' && 'bg-red-50 text-red-800 ring-red-200 dark:bg-red-500/15 dark:text-red-300 dark:ring-red-500/30',
        tone === 'neutral' && 'bg-foreground/5 text-foreground ring-foreground/15'
      )}
    >
      {children}
    </span>
  );
}

// ============================================================================
// MAIN COMPONENT
// ============================================================================

export default function OnboardingWizardClient() {
  const [state, setState] = useState<WizardState>(INITIAL_STATE);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<UserSearchResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isResumedPromotion, setIsResumedPromotion] = useState(false);
  const searchSeq = useRef(0);

  // Load saved progress on mount. A finished or malformed state is ignored (see header note).
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (
          parsed &&
          !parsed.completed &&
          typeof parsed.currentStep === 'number' &&
          parsed.currentStep >= 1 &&
          parsed.currentStep <= LAST_STEP &&
          parsed.checkStatus &&
          parsed.profileData
        ) {
          setState({ ...INITIAL_STATE, ...parsed });
        }
      }
    } catch (err) {
      console.error('Failed to load saved state:', err);
    }
  }, []);

  // Save progress on change; never save a finished onboarding.
  useEffect(() => {
    try {
      if (state.completed) localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      console.error('Failed to save state:', err);
    }
  }, [state]);

  // ============================================================================
  // API CALLS
  // ============================================================================

  const searchUsers = async (query: string) => {
    const seq = ++searchSeq.current;
    if (!query || query.trim().length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    setError(null);

    try {
      const response = await fetch(`/api/admin/users/search?q=${encodeURIComponent(query.trim())}`);
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not search. Try again.');
      if (seq === searchSeq.current) setSearchResults(data.users || []);
    } catch (err) {
      if (seq === searchSeq.current) {
        setError(err instanceof Error ? err.message : 'Could not search. Try again.');
        setSearchResults([]);
      }
    } finally {
      if (seq === searchSeq.current) setIsSearching(false);
    }
  };

  const initiatePromotion = async (userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/promotions/initiate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not start onboarding for this person.');

      setState(prev => ({ ...prev, promotionId: data.promotionId, currentStep: 2 }));
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start onboarding for this person.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const updateCheck = async (checkType: keyof CheckStatus, status: string) => {
    if (!state.promotionId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/promotions/update-checks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promotionId: state.promotionId, checkType, status }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not save that check. Try again.');

      setState(prev => ({
        ...prev,
        checkStatus: {
          ...prev.checkStatus,
          [checkType]:
            checkType === 'training' || checkType === 'mfa'
              ? status === 'completed' || status === 'enabled' || status === 'true'
              : status,
        },
      }));
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save that check. Try again.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  /** POSTs a follow-up save; returns a plain warning string on failure (never throws). */
  const saveExtra = async (url: string, body: object, what: string): Promise<string | null> => {
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const d = await res.json();
      if (!d.success) return `${what} could not be saved (${d.error || 'unknown error'}).`;
      return null;
    } catch {
      return `${what} could not be saved (no internet connection).`;
    }
  };

  const completePromotion = async () => {
    if (!state.promotionId) return;

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/promotions/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promotionId: state.promotionId, profileData: state.profileData }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not finish. Nothing was lost — try again.');

      // The stylist now exists. Save the rest; any failure is listed on the done screen instead of being swallowed.
      const found: string[] = [];
      if (!data.stylistUserId) {
        found.push('The stylist was created, but the app did not return their ID, so services, specialties and branch were NOT saved. Add them from the stylist list.');
      } else {
        const results = await Promise.all([
          state.selectedServices.length > 0
            ? saveExtra('/api/admin/stylist-services', { stylistUserId: data.stylistUserId, serviceIds: state.selectedServices }, 'Services')
            : Promise.resolve(null),
          state.selectedSpecialties.length > 0
            ? saveExtra('/api/admin/stylist-specialties', { stylistUserId: data.stylistUserId, specialtyIds: state.selectedSpecialties }, 'Specialties')
            : Promise.resolve(null),
          state.selectedBranch
            ? saveExtra('/api/admin/stylist-branch', { stylistUserId: data.stylistUserId, branchId: state.selectedBranch }, 'Branch')
            : Promise.resolve(null),
        ]);
        results.forEach(r => r && found.push(r));
      }
      setWarnings(found);

      setState(prev => ({ ...prev, completed: true, stylistUserId: data.stylistUserId }));
      return data;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not finish. Nothing was lost — try again.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  // ============================================================================
  // EVENT HANDLERS
  // ============================================================================

  const fetchExistingPromotion = async (userId: string) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/admin/promotions/get-by-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId }),
      });
      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Could not load the earlier onboarding.');
      return data.promotion;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load the earlier onboarding.');
      throw err;
    } finally {
      setIsLoading(false);
    }
  };

  const restorePromotionState = (promotion: any, user: UserSearchResult) => {
    setState({
      currentStep: promotion.currentStep || 2,
      selectedUser: user,
      promotionId: promotion.promotionId,
      checkStatus: promotion.checkStatus || INITIAL_STATE.checkStatus,
      profileData: promotion.profileData || INITIAL_STATE.profileData,
      selectedSpecialties: promotion.selectedSpecialties || [],
      selectedServices: promotion.selectedServices || [],
      selectedBranch: promotion.selectedBranch || null,
      completed: false,
      stylistUserId: null,
    });
    setIsResumedPromotion(true);
  };

  const handleSelectUser = async (user: UserSearchResult) => {
    // Sensible default: the profile name starts as the account's name, so step 3 is usually just "Next".
    setState(prev => ({
      ...prev,
      selectedUser: user,
      profileData: { ...prev.profileData, display_name: user.display_name || user.username || '' },
    }));
    setSearchResults([]);
    setSearchQuery('');

    try {
      await initiatePromotion(user.id);
    } catch (err: any) {
      const errorMessage = err?.message || '';
      if (errorMessage.includes('already has a pending promotion') || errorMessage.includes('PROMOTION_EXISTS')) {
        try {
          const existingPromotion = await fetchExistingPromotion(user.id);
          const started = existingPromotion?.createdAt ? new Date(existingPromotion.createdAt).toLocaleDateString('en-GB', { timeZone: 'Asia/Kathmandu' }) : '—';
          const shouldResume = await confirmAction({
            title: `${user.display_name} was already started`,
            description: `Started on ${started}.\n\nContinue where it stopped, or start again?`,
            confirmLabel: 'Continue',
            cancelLabel: 'Start again',
          });

          if (shouldResume) {
            restorePromotionState(existingPromotion, user);
            setError(null);
          } else {
            setState(prev => ({ ...prev, selectedUser: null }));
          }
        } catch (fetchErr) {
          console.error('Failed to fetch existing promotion:', fetchErr);
        }
      }
      // Other errors are already shown by initiatePromotion.
    }
  };

  const goToStep = (step: number) => {
    setError(null);
    setState(prev => ({ ...prev, currentStep: Math.min(Math.max(step, 1), LAST_STEP) }));
    if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleResetWizard = () => {
    setState(INITIAL_STATE);
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    setError(null);
    setWarnings([]);
    setSearchQuery('');
    setSearchResults([]);
    setIsResumedPromotion(false);
  };

  // ============================================================================
  // RULES
  // ============================================================================

  /** Which of the four checks are still not done, in plain words. Empty = all done. */
  const missingChecks = (): string[] => {
    const c = state.checkStatus;
    const out: string[] = [];
    if (c.background_check !== 'passed') out.push('background check');
    if (c.id_verification !== 'verified') out.push('ID check');
    if (!c.training) out.push('training');
    if (!c.mfa) out.push('two-step login');
    return out;
  };
  const allChecksComplete = () => missingChecks().length === 0;

  /** Why "Next" is greyed out on the current step (null = allowed). Shown under the button so it is never a mystery. */
  const blockedReason = (): string | null => {
    switch (state.currentStep) {
      case 1: return state.selectedUser ? null : 'Search for a person and tap their name.';
      case 2: return allChecksComplete() ? null : `Still to do: ${missingChecks().join(', ')}.`;
      case 3: return state.profileData.display_name.trim() === '' ? 'Type the name customers will see.' : null;
      case 4: return state.selectedBranch ? null : 'Choose a branch.';
      case 5: return state.selectedSpecialties.length === 0 ? 'Choose at least 1 specialty.' : null;
      case 6: return state.selectedServices.length === 0 ? 'Choose at least 1 service.' : null;
      default: return null;
    }
  };

  const canCompletePromotion = () =>
    allChecksComplete() &&
    state.profileData.display_name.trim() !== '' &&
    state.selectedSpecialties.length > 0 &&
    state.selectedServices.length > 0;

  // ============================================================================
  // RENDER - DONE SCREEN
  // ============================================================================

  if (state.completed) {
    return (
      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-6 text-center dark:border-emerald-500/20 dark:bg-emerald-500/10 sm:p-8">
        <div className="mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-500/20">
          <Check className="h-8 w-8 text-emerald-700 dark:text-emerald-300" />
        </div>
        <h2 className="mb-2 text-2xl font-bold text-foreground">{state.profileData.display_name || 'The stylist'} is now a stylist</h2>
        <p className="mb-5 text-foreground/80">
          Next, set their weekly hours. Customers cannot book them until you do.
        </p>

        {warnings.length > 0 && (
          <div role="alert" className="mx-auto mb-5 max-w-md rounded-lg border border-amber-300 bg-amber-50 p-4 text-left text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="mb-1 font-medium">Some things did not save:</p>
            <ul className="list-disc space-y-1 pl-5">
              {warnings.map((w, i) => <li key={i}>{w}</li>)}
            </ul>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/admin/schedules/manage"
            className="flex min-h-12 items-center justify-center rounded-lg bg-[var(--kb-primary-brand)] px-6 font-medium text-white hover:opacity-90"
          >
            Set weekly hours →
          </Link>
          <button
            type="button"
            onClick={handleResetWizard}
            className="min-h-12 rounded-lg border border-foreground/15 bg-foreground/5 px-6 font-medium text-foreground hover:bg-foreground/10"
          >
            Add another stylist
          </button>
        </div>
      </div>
    );
  }

  // ============================================================================
  // RENDER - WIZARD
  // ============================================================================

  const reason = blockedReason();
  const step = STEPS[state.currentStep - 1];

  return (
    <div className="space-y-5">
      {/* Progress: text + segmented bar. Fits 390px, no sideways scroll. */}
      <div>
        <div className="mb-2 flex items-baseline justify-between gap-3">
          <p className="text-sm font-semibold text-foreground">
            Step {state.currentStep} of {LAST_STEP}
          </p>
          <p className="text-sm text-foreground/80">{step.name}</p>
        </div>
        <div
          role="progressbar"
          aria-valuemin={1}
          aria-valuemax={LAST_STEP}
          aria-valuenow={state.currentStep}
          aria-label={`Step ${state.currentStep} of ${LAST_STEP}: ${step.name}`}
          className="flex gap-1"
        >
          {STEPS.map(s => (
            <div
              key={s.id}
              className={cn(
                'h-2 flex-1 rounded-full transition-colors',
                s.id < state.currentStep ? 'bg-emerald-500' : s.id === state.currentStep ? 'bg-[var(--kb-primary-brand)]' : 'bg-foreground/15'
              )}
            />
          ))}
        </div>
      </div>

      {isResumedPromotion && state.promotionId && (
        <div className="flex items-start gap-3 rounded-lg border border-blue-300 bg-blue-50 p-4 dark:border-blue-500/30 dark:bg-blue-500/10">
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-blue-600 dark:text-blue-400" />
          <p className="text-sm text-blue-900 dark:text-blue-200">
            Continuing for <strong>{state.selectedUser?.display_name}</strong>. Your earlier answers are filled in.
          </p>
        </div>
      )}

      {/* Step content */}
      <div className="rounded-2xl border border-foreground/10 bg-foreground/5 p-4 sm:p-6">
        {state.currentStep === 1 && (
          <Step1UserSelection
            selectedUser={state.selectedUser}
            searchQuery={searchQuery}
            searchResults={searchResults}
            isSearching={isSearching}
            hasError={!!error}
            onSearchChange={(q) => {
              setSearchQuery(q);
              searchUsers(q);
            }}
            onSelectUser={handleSelectUser}
            onClearSelection={() => {
              setState(prev => ({ ...prev, selectedUser: null }));
              setSearchResults([]);
              setSearchQuery('');
            }}
          />
        )}

        {state.currentStep === 2 && (
          <Step2Verification
            checkStatus={state.checkStatus}
            isLoading={isLoading}
            onUpdateCheck={(t, s) => { updateCheck(t, s).catch(() => { /* shown in the red box */ }); }}
            allChecksComplete={allChecksComplete()}
          />
        )}

        {state.currentStep === 3 && (
          <Step3ProfileSetup
            profileData={state.profileData}
            selectedUserId={state.selectedUser?.id || null}
            onUpdateProfile={(field, value) => {
              setState(prev => ({ ...prev, profileData: { ...prev.profileData, [field]: value } }));
            }}
          />
        )}

        {state.currentStep === 4 && (
          <BranchSelection
            selectedBranch={state.selectedBranch}
            onBranchChange={(branchId) => setState(prev => ({ ...prev, selectedBranch: branchId }))}
          />
        )}

        {state.currentStep === 5 && (
          <Step4SpecialtySelection
            selectedSpecialties={state.selectedSpecialties}
            onUpdateSpecialties={(specialties) => setState(prev => ({ ...prev, selectedSpecialties: specialties }))}
          />
        )}

        {state.currentStep === 6 && (
          <Step5ServiceSelection
            selectedServices={state.selectedServices}
            onUpdateServices={(services) => setState(prev => ({ ...prev, selectedServices: services }))}
          />
        )}

        {state.currentStep === 7 && (
          <Step6ReviewComplete
            selectedUser={state.selectedUser}
            checkStatus={state.checkStatus}
            profileData={state.profileData}
            selectedSpecialties={state.selectedSpecialties}
            selectedServices={state.selectedServices}
            hasBranch={!!state.selectedBranch}
            onEdit={goToStep}
          />
        )}
      </div>

      {/* Error sits right above the buttons so it is seen on a phone */}
      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-red-300 bg-red-50 p-4 dark:border-red-500/20 dark:bg-red-500/10">
          <AlertCircle className="mt-0.5 h-5 w-5 flex-shrink-0 text-red-600 dark:text-red-400" />
          <p className="text-sm text-red-800 dark:text-red-200">{friendlyError(error)}</p>
        </div>
      )}

      {/* Navigation */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => goToStep(state.currentStep - 1)}
            disabled={state.currentStep === 1 || isLoading}
            className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg border border-foreground/15 bg-foreground/5 px-4 text-sm font-medium text-foreground hover:bg-foreground/10 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          {state.currentStep < LAST_STEP ? (
            <button
              type="button"
              onClick={() => goToStep(state.currentStep + 1)}
              disabled={reason !== null || isLoading}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--kb-primary-brand)] px-4 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Next
              <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => { completePromotion().catch(() => { /* shown in the red box */ }); }}
              disabled={!canCompletePromotion() || isLoading}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-6 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
            >
              {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              {isLoading ? 'Saving…' : 'Finish'}
            </button>
          )}
        </div>
        {state.currentStep < LAST_STEP && reason && !isLoading && (
          <p className="text-right text-xs text-foreground/80">{reason}</p>
        )}
        {state.currentStep === LAST_STEP && !canCompletePromotion() && (
          <p className="text-right text-xs text-foreground/80">
            {!allChecksComplete()
              ? `Go back to “Checks” — still to do: ${missingChecks().join(', ')}.`
              : state.profileData.display_name.trim() === ''
              ? 'Go back to “Profile” and enter the display name.'
              : state.selectedSpecialties.length === 0
              ? 'Go back and choose at least 1 specialty.'
              : 'Go back and choose at least 1 service.'}
          </p>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// STEP COMPONENTS
// ============================================================================

// Step 1: find the person
function Step1UserSelection({
  selectedUser,
  searchQuery,
  searchResults,
  isSearching,
  hasError,
  onSearchChange,
  onSelectUser,
  onClearSelection,
}: {
  selectedUser: UserSearchResult | null;
  searchQuery: string;
  searchResults: UserSearchResult[];
  isSearching: boolean;
  hasError: boolean;
  onSearchChange: (query: string) => void;
  onSelectUser: (user: UserSearchResult) => void;
  onClearSelection: () => void;
}) {
  const noMatch = !selectedUser && !isSearching && !hasError && searchQuery.trim().length >= 2 && searchResults.length === 0;

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Who is joining as a stylist?</h2>
        <p className="mt-1 text-sm text-foreground/80">
          They must already have an account on the app. Search by name, username or email.
        </p>
      </div>

      {selectedUser ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
            <div className="min-w-0">
              <p className="truncate font-medium">{selectedUser.display_name}</p>
              <p className="truncate text-sm text-foreground/80">@{selectedUser.username}</p>
              {selectedUser.email && <p className="mt-1 truncate text-xs text-foreground/70">{selectedUser.email}</p>}
            </div>
            <Check className="h-6 w-6 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
          </div>
          <button
            type="button"
            onClick={onClearSelection}
            className="min-h-11 w-full rounded-lg border border-foreground/15 bg-foreground/5 px-4 text-sm text-foreground hover:bg-foreground/10"
          >
            Choose someone else
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-foreground/60" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Type at least 2 letters…"
              aria-label="Search for a person"
              className={cn(inputCls, 'pl-10 pr-10')}
            />
            {isSearching && <Loader2 className="absolute right-3 top-1/2 h-5 w-5 -translate-y-1/2 animate-spin text-foreground/60" />}
          </div>

          {noMatch && (
            <p className="rounded-lg border border-foreground/10 bg-foreground/5 p-3 text-sm text-foreground/80">
              No one found for “{searchQuery.trim()}”. Ask them to sign up on the app first, then search again.
            </p>
          )}

          {searchResults.length > 0 && (
            <div className="space-y-2">
              <p className="px-1 text-xs text-foreground/70">
                {searchResults.length} {searchResults.length === 1 ? 'person' : 'people'} found — tap a name
              </p>
              <ul className="space-y-2">
                {searchResults.map((user) => (
                  <li key={user.id}>
                    <button
                      type="button"
                      onClick={() => onSelectUser(user)}
                      className="flex min-h-14 w-full items-center gap-3 rounded-xl border-2 border-foreground/10 bg-foreground/5 p-3 text-left hover:border-[var(--kb-primary-brand)]/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)]"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold text-foreground">{user.display_name || user.username || 'No name'}</p>
                        <p className="truncate text-sm text-foreground/80">
                          @{user.username || 'no-username'}
                          {user.email ? ` · ${user.email}` : ''}
                        </p>
                      </div>
                      <span className="flex-shrink-0 rounded-full bg-[var(--kb-primary-brand)] px-3 py-1 text-xs font-medium text-white">Choose</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const BACKGROUND_LABEL: Record<CheckStatus['background_check'], string> = {
  pending: 'Not done yet',
  in_progress: 'In progress',
  passed: 'Passed',
  failed: 'Failed',
};
const ID_LABEL: Record<CheckStatus['id_verification'], string> = {
  pending: 'Not done yet',
  submitted: 'ID received',
  verified: 'ID checked — OK',
  rejected: 'ID rejected',
};

// Step 2: the four checks
function Step2Verification({
  checkStatus,
  isLoading,
  onUpdateCheck,
  allChecksComplete,
}: {
  checkStatus: CheckStatus;
  isLoading: boolean;
  onUpdateCheck: (checkType: keyof CheckStatus, status: string) => void;
  allChecksComplete: boolean;
}) {
  const failed = checkStatus.background_check === 'failed' || checkStatus.id_verification === 'rejected';

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Checks before they start</h2>
        <p className="mt-1 text-sm text-foreground/80">All four must be done before you can continue.</p>
      </div>

      <div className="space-y-3">
        <div className="rounded-lg border border-foreground/10 bg-foreground/5 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-medium">Background check</h3>
            <Pill tone={checkStatus.background_check === 'passed' ? 'good' : checkStatus.background_check === 'failed' ? 'bad' : 'neutral'}>
              {BACKGROUND_LABEL[checkStatus.background_check]}
            </Pill>
          </div>
          <select
            aria-label="Background check"
            value={checkStatus.background_check}
            onChange={(e) => onUpdateCheck('background_check', e.target.value)}
            disabled={isLoading}
            className={cn(inputCls, '[&>option]:text-black')}
          >
            {(Object.keys(BACKGROUND_LABEL) as CheckStatus['background_check'][]).map(k => (
              <option key={k} value={k}>{BACKGROUND_LABEL[k]}</option>
            ))}
          </select>
        </div>

        <div className="rounded-lg border border-foreground/10 bg-foreground/5 p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="font-medium">ID check</h3>
            <Pill tone={checkStatus.id_verification === 'verified' ? 'good' : checkStatus.id_verification === 'rejected' ? 'bad' : 'neutral'}>
              {ID_LABEL[checkStatus.id_verification]}
            </Pill>
          </div>
          <select
            aria-label="ID check"
            value={checkStatus.id_verification}
            onChange={(e) => onUpdateCheck('id_verification', e.target.value)}
            disabled={isLoading}
            className={cn(inputCls, '[&>option]:text-black')}
          >
            {(Object.keys(ID_LABEL) as CheckStatus['id_verification'][]).map(k => (
              <option key={k} value={k}>{ID_LABEL[k]}</option>
            ))}
          </select>
        </div>

        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border border-foreground/10 bg-foreground/5 p-4">
          <span>
            <span className="block font-medium">Training finished</span>
            <span className="mt-0.5 block text-sm text-foreground/80">They completed the required training.</span>
          </span>
          <input
            type="checkbox"
            checked={checkStatus.training}
            onChange={(e) => onUpdateCheck('training', e.target.checked ? 'completed' : 'false')}
            disabled={isLoading}
            className="h-6 w-6 flex-shrink-0 rounded"
          />
        </label>

        <label className="flex min-h-14 cursor-pointer items-center justify-between gap-3 rounded-lg border border-foreground/10 bg-foreground/5 p-4">
          <span>
            <span className="block font-medium">Two-step login is on</span>
            <span className="mt-0.5 block text-sm text-foreground/80">Their login asks for a code (MFA).</span>
          </span>
          <input
            type="checkbox"
            checked={checkStatus.mfa}
            onChange={(e) => onUpdateCheck('mfa', e.target.checked ? 'enabled' : 'false')}
            disabled={isLoading}
            className="h-6 w-6 flex-shrink-0 rounded"
          />
        </label>
      </div>

      {failed && (
        <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          A check is marked failed or rejected. They cannot become a stylist until it shows as passed.
        </p>
      )}

      {allChecksComplete && (
        <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/20 dark:bg-emerald-500/10">
          <Check className="mt-0.5 h-5 w-5 flex-shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="text-sm text-emerald-900 dark:text-emerald-200">All checks are done. You can continue.</p>
        </div>
      )}
    </div>
  );
}

// Step 3: profile — only what is needed, the rest is behind "More details"
function Step3ProfileSetup({
  profileData,
  selectedUserId,
  onUpdateProfile,
}: {
  profileData: ProfileData;
  selectedUserId: string | null;
  onUpdateProfile: (field: string, value: string | number) => void;
}) {
  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-bold">Stylist profile</h2>
        <p className="mt-1 text-sm text-foreground/80">This is what customers see when they book.</p>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium">Photo (optional)</label>
        <AvatarUpload
          currentAvatarUrl={profileData.avatar_url}
          targetUserId={selectedUserId}
          onUploadSuccess={(url) => onUpdateProfile('avatar_url', url)}
        />
      </div>

      <label className="block">
        <span className="mb-2 block text-sm font-medium">
          Name customers see <span className="text-red-600 dark:text-red-400">*</span>
        </span>
        <input
          type="text"
          value={profileData.display_name}
          onChange={(e) => onUpdateProfile('display_name', e.target.value)}
          placeholder="e.g. Sunita Sharma"
          autoComplete="off"
          className={inputCls}
        />
      </label>

      <label className="block">
        <span className="mb-2 block text-sm font-medium">Job title (optional)</span>
        <input
          type="text"
          value={profileData.title}
          onChange={(e) => onUpdateProfile('title', e.target.value)}
          placeholder="e.g. Senior Stylist"
          className={inputCls}
        />
      </label>

      <details className="rounded-lg border border-foreground/10 bg-foreground/5">
        <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium">More details (optional)</summary>
        <div className="space-y-4 px-4 pb-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium">Years of experience</span>
            <input
              type="number"
              inputMode="numeric"
              min="0"
              value={profileData.years_experience === 0 ? '' : profileData.years_experience}
              placeholder="0"
              onChange={(e) => onUpdateProfile('years_experience', Math.max(0, parseInt(e.target.value) || 0))}
              className={inputCls}
            />
          </label>
          <label className="block">
            <span className="mb-2 block text-sm font-medium">About them</span>
            <textarea
              value={profileData.bio}
              onChange={(e) => onUpdateProfile('bio', e.target.value)}
              placeholder="A sentence or two about their skills."
              rows={3}
              className="w-full rounded-lg border border-foreground/15 bg-foreground/5 px-3 py-2 text-sm text-foreground placeholder:text-foreground/50 focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)]"
            />
          </label>
        </div>
      </details>

      <p className="text-xs text-foreground/70">Times for this stylist use Nepal time.</p>
    </div>
  );
}

// Step 6: services
function Step5ServiceSelection({
  selectedServices,
  onUpdateServices,
}: {
  selectedServices: string[];
  onUpdateServices: (services: string[]) => void;
}) {
  const [services, setServices] = React.useState<any[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [loadError, setLoadError] = React.useState(false);

  const fetchServices = async () => {
    setIsLoading(true);
    setLoadError(false);
    try {
      const response = await fetch('/api/admin/services');
      const data = await response.json();
      if (data.success && Array.isArray(data.services)) {
        setServices(data.services.filter((s: any) => s.isActive));
      } else {
        setLoadError(true);
      }
    } catch {
      setLoadError(true);
    } finally {
      setIsLoading(false);
    }
  };

  React.useEffect(() => {
    fetchServices();
  }, []);

  const toggleService = (serviceId: string) => {
    onUpdateServices(selectedServices.includes(serviceId) ? selectedServices.filter(id => id !== serviceId) : [...selectedServices, serviceId]);
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Which services will they do?</h2>
        <p className="mt-1 text-sm text-foreground/80">Tap to choose. You can change this later.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-foreground/60" />
        </div>
      ) : loadError ? (
        <div role="alert" className="rounded-lg border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-500/20 dark:bg-red-500/10 dark:text-red-200">
          <p>Could not load the service list.</p>
          <button type="button" onClick={fetchServices} className="mt-2 min-h-11 rounded-lg bg-red-600 px-4 text-white">Try again</button>
        </div>
      ) : services.length === 0 ? (
        <p className="rounded-lg border border-foreground/10 bg-foreground/5 p-4 text-sm text-foreground/80">
          There are no active services yet. Add services first, then come back.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => onUpdateServices(services.map(s => s.id))} className="min-h-11 rounded-lg px-4 text-sm font-medium ring-1 ring-foreground/15 hover:bg-foreground/5">
              Select all
            </button>
            <button type="button" onClick={() => onUpdateServices([])} className="min-h-11 rounded-lg px-4 text-sm font-medium ring-1 ring-foreground/15 hover:bg-foreground/5">
              Clear
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {services.map((service) => {
              const on = selectedServices.includes(service.id);
              return (
                <button
                  key={service.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleService(service.id)}
                  className={cn(
                    'flex min-h-14 items-start gap-3 rounded-xl border-2 p-4 text-left transition-colors',
                    on ? 'border-[var(--kb-primary-brand)] bg-[var(--kb-primary-brand)]/10' : 'border-foreground/10 bg-foreground/5 hover:border-foreground/25'
                  )}
                >
                  <div className={cn('mt-0.5 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded border-2', on ? 'border-[var(--kb-primary-brand)] bg-[var(--kb-primary-brand)]' : 'border-foreground/40')}>
                    {on && <Check className="h-3 w-3 text-white" />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-medium">{service.name}</h3>
                    {service.description && <p className="mt-1 text-xs text-foreground/70">{service.description}</p>}
                    <p className="mt-2 text-xs text-foreground/80">
                      {service.durationMinutes} min · {nprFromCents(service.basePriceCents)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}

      {selectedServices.length > 0 && (
        <p className="rounded-lg border border-emerald-300 bg-emerald-50 p-3 text-sm text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
          {selectedServices.length} {selectedServices.length === 1 ? 'service' : 'services'} chosen
        </p>
      )}
    </div>
  );
}

// Step 7: review
function Step6ReviewComplete({
  selectedUser,
  checkStatus,
  profileData,
  selectedSpecialties,
  selectedServices,
  hasBranch,
  onEdit,
}: {
  selectedUser: UserSearchResult | null;
  checkStatus: CheckStatus;
  profileData: ProfileData;
  selectedSpecialties: string[];
  selectedServices: string[];
  hasBranch: boolean;
  onEdit: (step: number) => void;
}) {
  const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
    <div className="flex items-center justify-between gap-3 py-1.5 text-sm">
      <dt className="text-foreground/80">{label}</dt>
      <dd className="text-right font-medium">{children}</dd>
    </div>
  );
  const Section = ({ title, step, children }: { title: string; step: number; children: React.ReactNode }) => (
    <div className="rounded-lg border border-foreground/10 bg-foreground/5 p-4">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="font-medium">{title}</h3>
        <button type="button" onClick={() => onEdit(step)} className="min-h-11 px-2 text-sm font-medium text-[var(--kb-primary-brand)]">
          Change
        </button>
      </div>
      {children}
    </div>
  );

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold">Check and finish</h2>
        <p className="mt-1 text-sm text-foreground/80">
          {selectedUser?.display_name ? `${selectedUser.display_name} will become a stylist.` : 'Look over everything, then tap Finish.'}
        </p>
      </div>

      <Section title="Checks" step={2}>
        <dl className="divide-y divide-foreground/10">
          <Row label="Background check"><Pill tone={checkStatus.background_check === 'passed' ? 'good' : 'bad'}>{BACKGROUND_LABEL[checkStatus.background_check]}</Pill></Row>
          <Row label="ID check"><Pill tone={checkStatus.id_verification === 'verified' ? 'good' : 'bad'}>{ID_LABEL[checkStatus.id_verification]}</Pill></Row>
          <Row label="Training"><Pill tone={checkStatus.training ? 'good' : 'bad'}>{checkStatus.training ? 'Finished' : 'Not finished'}</Pill></Row>
          <Row label="Two-step login"><Pill tone={checkStatus.mfa ? 'good' : 'bad'}>{checkStatus.mfa ? 'On' : 'Off'}</Pill></Row>
        </dl>
      </Section>

      <Section title="Profile" step={3}>
        <dl className="divide-y divide-foreground/10">
          <Row label="Name">{profileData.display_name || <em className="font-normal text-red-700 dark:text-red-300">Missing</em>}</Row>
          <Row label="Job title">{profileData.title || <em className="font-normal text-foreground/70">None</em>}</Row>
          <Row label="Experience">{profileData.years_experience > 0 ? `${profileData.years_experience} yrs` : <em className="font-normal text-foreground/70">Not set</em>}</Row>
        </dl>
        {profileData.bio && <p className="mt-2 border-t border-foreground/10 pt-2 text-sm">{profileData.bio}</p>}
      </Section>

      <Section title="Branch" step={4}>
        <p className="text-sm">{hasBranch ? 'Branch chosen.' : <span className="text-foreground/70">No branch chosen.</span>}</p>
      </Section>

      <Section title="Specialties" step={5}>
        <p className="text-sm">
          {selectedSpecialties.length > 0
            ? `${selectedSpecialties.length} chosen.`
            : <span className="text-red-700 dark:text-red-300">None chosen — pick at least 1.</span>}
        </p>
      </Section>

      <Section title="Services" step={6}>
        <p className="text-sm">
          {selectedServices.length > 0
            ? `${selectedServices.length} chosen.`
            : <span className="text-red-700 dark:text-red-300">None chosen — pick at least 1.</span>}
        </p>
      </Section>
    </div>
  );
}
