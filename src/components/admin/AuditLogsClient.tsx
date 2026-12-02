'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle, AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Database, FileText,
  Info, Loader2, Settings, Shield, ShieldAlert, XCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

type Category = 'governance' | 'security' | 'data_access' | 'configuration';
type Severity = 'info' | 'warning' | 'critical';
type UserRole = 'admin' | 'auditor' | 'super_auditor';

interface AuditLog {
  id: number;
  adminUserId: string;
  adminEmail: string | null;
  adminDisplayName: string | null;
  action: string;
  targetId: string | null;
  targetType: string | null;
  severity: Severity;
  category: Category;
  details: Record<string, unknown> | null;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

interface ApiResponse {
  success: boolean;
  logs?: AuditLog[];
  totalCount?: number;
  totalPages?: number;
  userRole?: UserRole;
  legacy?: boolean;
  error?: string;
}

// Explicit class strings: Tailwind cannot see classes built from `bg-${color}-500` at runtime (the old badge was unstyled).
const CATEGORY_CONFIG: Record<Category, { label: string; hint: string; icon: typeof Shield; cls: string }> = {
  governance: { label: 'Admin actions', hint: 'Roles, approvals, promotions', icon: Shield, cls: 'bg-violet-500/15 text-violet-300 ring-violet-500/30' },
  security: { label: 'Security', hint: 'Sign-ins and access problems', icon: ShieldAlert, cls: 'bg-red-500/15 text-red-300 ring-red-500/30' },
  data_access: { label: 'Data access', hint: 'Who viewed or exported customer data', icon: Database, cls: 'bg-sky-500/15 text-sky-300 ring-sky-500/30' },
  configuration: { label: 'Settings', hint: 'Schedules, services, budgets', icon: Settings, cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
};

const SEVERITY_CONFIG: Record<Severity, { label: string; icon: typeof Info; cls: string }> = {
  info: { label: 'Info', icon: Info, cls: 'bg-blue-500/15 text-blue-300 ring-blue-500/30' },
  warning: { label: 'Warning', icon: AlertTriangle, cls: 'bg-amber-500/15 text-amber-300 ring-amber-500/30' },
  critical: { label: 'Critical', icon: XCircle, cls: 'bg-red-500/15 text-red-300 ring-red-500/30' },
};

const ROLE_NOTE: Record<UserRole, string> = {
  super_auditor: 'You can see every entry, including your own.',
  auditor: 'You can see every entry except your own actions.',
  admin: 'You can see everyone’s entries except your own. Details of security entries are hidden.',
};

// Known events get a plain name; anything else is made readable from its snake_case id.
const ACTION_LABELS: Record<string, string> = {
  sign_in: 'Signed in',
  role_assigned: 'Role given to a user',
  role_revoked: 'Role removed from a user',
  crm_customer_viewed: 'Opened a customer profile',
  crm_customers_exported: 'Exported the customer list',
  support_ticket_viewed: 'Opened a support ticket',
  initiate_stylist_promotion: 'Started a stylist promotion',
};
export function actionLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  const s = action.replace(/[_-]+/g, ' ').trim().toLowerCase();
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : 'Unknown action';
}

// Dates are picked as whole days in Nepal time (UTC+05:45); the old datetime-local value was read as UTC.
const startOfDay = (d: string) => (d ? `${d}T00:00:00+05:45` : undefined);
const endOfDay = (d: string) => (d ? `${d}T23:59:59.999+05:45` : undefined);

const fmt = (iso: string) => {
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Kathmandu',
  }).format(d);
};

const inputCls = 'w-full min-h-11 rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--kb-primary-brand)] [&>option]:bg-[#1a1a1a] [&>option]:text-foreground';

function Pill({ cls, icon: Icon, children }: { cls: string; icon: typeof Info; children: React.ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] ring-1', cls)}>
      <Icon className="h-3 w-3" aria-hidden />
      {children}
    </span>
  );
}

export default function AuditLogsClient() {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('admin');
  const [legacy, setLegacy] = useState(false);

  const [category, setCategory] = useState<Category | 'all'>('all');
  const [severity, setSeverity] = useState<Severity | 'all'>('all');
  const [actorInput, setActorInput] = useState('');
  const [actionInput, setActionInput] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [expanded, setExpanded] = useState<number | null>(null);

  // Typing in the two text filters waits 400ms before querying, and a filter change always returns to page 1.
  useEffect(() => {
    const t = setTimeout(() => { setActor(actorInput.trim()); setAction(actionInput.trim()); setPage(1); }, 400);
    return () => clearTimeout(t);
  }, [actorInput, actionInput]);

  const reqId = useRef(0);
  const fetchLogs = useCallback(async () => {
    const id = ++reqId.current; // ignore answers that arrive after a newer request was sent
    setIsLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/audit-logs/view', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: category === 'all' ? undefined : category,
          severity: severity === 'all' ? undefined : severity,
          actor: actor || undefined,
          action: action || undefined,
          startDate: startOfDay(fromDate),
          endDate: endOfDay(toDate),
          limit: pageSize,
          offset: (page - 1) * pageSize,
        }),
      });
      const data: ApiResponse = await response.json().catch(() => ({ success: false, error: 'Unexpected reply from the server' }));
      if (id !== reqId.current) return;
      if (!data.success) {
        setError(data.error || 'Could not load the audit logs');
        setLogs([]);
        return;
      }
      setLogs(data.logs ?? []);
      setTotalCount(data.totalCount ?? 0);
      setTotalPages(data.totalPages ?? 1);
      setLegacy(Boolean(data.legacy));
      if (data.userRole) setUserRole(data.userRole);
    } catch {
      if (id !== reqId.current) return;
      setError('Network problem. Check your connection and try again.');
      setLogs([]);
    } finally {
      if (id === reqId.current) setIsLoading(false);
    }
  }, [category, severity, actor, action, fromDate, toDate, page, pageSize]);

  useEffect(() => { void fetchLogs(); }, [fetchLogs]);

  const change = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };
  const filtersActive = category !== 'all' || severity !== 'all' || actorInput || actionInput || fromDate || toDate;
  const clearFilters = () => {
    setCategory('all'); setSeverity('all'); setActorInput(''); setActionInput(''); setActor(''); setAction('');
    setFromDate(''); setToDate(''); setPage(1);
  };

  const who = (l: AuditLog) => l.adminDisplayName || l.adminEmail || 'Unknown user';
  const from = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalCount);

  const Details = ({ log }: { log: AuditLog }) => (
    <div className="space-y-3 text-xs">
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
        <div><dt className="inline text-foreground/60">Entry no.: </dt><dd className="inline font-mono">{log.id}</dd></div>
        {log.targetType && <div><dt className="inline text-foreground/60">About: </dt><dd className="inline">{log.targetType.replace(/_/g, ' ')}</dd></div>}
        {log.targetId && <div className="break-all"><dt className="inline text-foreground/60">Item id: </dt><dd className="inline font-mono">{log.targetId}</dd></div>}
        {log.ipAddress && <div><dt className="inline text-foreground/60">IP address: </dt><dd className="inline font-mono">{log.ipAddress}</dd></div>}
        {log.adminEmail && <div className="break-all"><dt className="inline text-foreground/60">Email: </dt><dd className="inline">{log.adminEmail}</dd></div>}
      </dl>
      {log.details ? (
        <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-lg bg-black/30 p-3 font-mono">{JSON.stringify(log.details, null, 2)}</pre>
      ) : (
        <div className="rounded-lg bg-black/20 p-3 italic text-foreground/50">No extra details were recorded, or they are hidden at your access level.</div>
      )}
      {log.userAgent && <div className="break-words text-foreground/50">Device: {log.userAgent}</div>}
    </div>
  );

  return (
    <div className="space-y-4">
      <p className="text-xs text-foreground/60">{ROLE_NOTE[userRole]} Times are shown in Nepal time.</p>

      {legacy && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-sm text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>Showing the older log view. Sign-in, customer-data and export events, and the person / action search, appear once the latest database update is applied.</span>
        </div>
      )}

      {/* Category chips: the quickest way to see just data-access or security events */}
      <div className="flex flex-wrap gap-2" role="group" aria-label="Event type">
        {(['all', 'governance', 'security', 'data_access', 'configuration'] as const).map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => change(setCategory)(c)}
            aria-pressed={category === c}
            title={c === 'all' ? 'Every kind of event' : CATEGORY_CONFIG[c].hint}
            className={cn(
              'min-h-11 rounded-full px-4 text-sm ring-1 transition-colors',
              category === c ? 'bg-[var(--kb-primary-brand)] text-black ring-transparent font-medium' : 'bg-white/5 text-foreground/80 ring-white/10 hover:bg-white/10',
            )}
          >
            {c === 'all' ? 'All events' : CATEGORY_CONFIG[c].label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-white/10 bg-white/5 p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <label htmlFor="al-actor" className="mb-1 block text-xs font-medium">Who did it</label>
            <input id="al-actor" type="search" value={actorInput} onChange={(e) => setActorInput(e.target.value)} placeholder="Name or email" className={inputCls} />
          </div>
          <div>
            <label htmlFor="al-action" className="mb-1 block text-xs font-medium">What happened</label>
            <input id="al-action" type="search" value={actionInput} onChange={(e) => setActionInput(e.target.value)} placeholder="e.g. role, export, sign_in" className={inputCls} />
          </div>
          <div>
            <label htmlFor="al-sev" className="mb-1 block text-xs font-medium">Importance</label>
            <select id="al-sev" value={severity} onChange={(e) => change(setSeverity)(e.target.value as Severity | 'all')} className={inputCls}>
              <option value="all">Any</option>
              <option value="info">Info</option>
              <option value="warning">Warning</option>
              <option value="critical">Critical</option>
            </select>
          </div>
          <div>
            <label htmlFor="al-from" className="mb-1 block text-xs font-medium">From date</label>
            <input id="al-from" type="date" value={fromDate} max={toDate || undefined} onChange={(e) => change(setFromDate)(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="al-to" className="mb-1 block text-xs font-medium">To date</label>
            <input id="al-to" type="date" value={toDate} min={fromDate || undefined} onChange={(e) => change(setToDate)(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label htmlFor="al-size" className="mb-1 block text-xs font-medium">Rows per page</label>
            <select id="al-size" value={pageSize} onChange={(e) => change(setPageSize)(Number(e.target.value))} className={inputCls}>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
              <option value={200}>200</option>
            </select>
          </div>
        </div>
        {filtersActive && (
          <button type="button" onClick={clearFilters} className="mt-3 min-h-11 text-sm text-foreground/70 underline hover:text-foreground">
            Clear all filters
          </button>
        )}
      </div>

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" aria-hidden />
          <div className="flex-1">
            <p className="font-medium text-red-300">Could not load the logs</p>
            <p className="mt-1 text-sm text-red-300/80">{error}</p>
            <button type="button" onClick={() => void fetchLogs()} className="mt-2 min-h-11 rounded-lg bg-white/10 px-4 text-sm hover:bg-white/20">Try again</button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-white/10">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center p-12">
            <Loader2 className="mb-4 h-8 w-8 animate-spin text-foreground/40" aria-hidden />
            <p className="text-sm text-foreground/60">Loading…</p>
          </div>
        ) : error ? null : logs.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="mx-auto mb-4 h-12 w-12 text-foreground/20" aria-hidden />
            <p className="text-sm text-foreground/70">{filtersActive ? 'Nothing matches these filters.' : 'No events have been recorded yet.'}</p>
            {filtersActive && <button type="button" onClick={clearFilters} className="mt-3 min-h-11 text-sm underline">Clear all filters</button>}
          </div>
        ) : (
          <>
            {/* Phones: one card per event */}
            <ul className="divide-y divide-white/5 md:hidden">
              {logs.map((l) => {
                const cat = CATEGORY_CONFIG[l.category] ?? CATEGORY_CONFIG.configuration;
                const sev = SEVERITY_CONFIG[l.severity] ?? SEVERITY_CONFIG.info;
                const open = expanded === l.id;
                return (
                  <li key={l.id} className="p-4">
                    <button type="button" onClick={() => setExpanded(open ? null : l.id)} aria-expanded={open} className="block w-full min-h-11 text-left">
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-medium">{actionLabel(l.action)}</span>
                        <ChevronDown className={cn('mt-1 h-4 w-4 shrink-0 text-foreground/50 transition-transform', open && 'rotate-180')} aria-hidden />
                      </div>
                      <div className="mt-1 text-xs text-foreground/70">{who(l)} · {fmt(l.createdAt)}</div>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Pill cls={cat.cls} icon={cat.icon}>{cat.label}</Pill>
                        <Pill cls={sev.cls} icon={sev.icon}>{sev.label}</Pill>
                      </div>
                    </button>
                    {open && <div className="mt-3"><Details log={l} /></div>}
                  </li>
                );
              })}
            </ul>

            {/* Tablet / desktop: table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="min-w-full text-sm">
                <thead>
                  <tr className="bg-white/5 text-left text-xs uppercase tracking-wide text-foreground/70">
                    <th scope="col" className="px-4 py-3">When</th>
                    <th scope="col" className="px-4 py-3">Who</th>
                    <th scope="col" className="px-4 py-3">What happened</th>
                    <th scope="col" className="px-4 py-3">Type</th>
                    <th scope="col" className="px-4 py-3">Importance</th>
                    <th scope="col" className="w-12 px-2 py-3"><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5">
                  {logs.map((l) => {
                    const cat = CATEGORY_CONFIG[l.category] ?? CATEGORY_CONFIG.configuration;
                    const sev = SEVERITY_CONFIG[l.severity] ?? SEVERITY_CONFIG.info;
                    const open = expanded === l.id;
                    return (
                      <React.Fragment key={l.id}>
                        <tr className="transition-colors hover:bg-white/5">
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-foreground/70">{fmt(l.createdAt)}</td>
                          <td className="px-4 py-3">
                            <div className="font-medium">{l.adminDisplayName || 'Unknown user'}</div>
                            {l.adminEmail && <div className="text-xs text-foreground/60">{l.adminEmail}</div>}
                          </td>
                          <td className="px-4 py-3">
                            <div>{actionLabel(l.action)}</div>
                            <div className="font-mono text-[11px] text-foreground/40">{l.action}</div>
                          </td>
                          <td className="px-4 py-3"><Pill cls={cat.cls} icon={cat.icon}>{cat.label}</Pill></td>
                          <td className="px-4 py-3"><Pill cls={sev.cls} icon={sev.icon}>{sev.label}</Pill></td>
                          <td className="px-2 py-1 text-center">
                            <button type="button" onClick={() => setExpanded(open ? null : l.id)} aria-expanded={open} aria-label={open ? 'Hide details' : 'Show details'} className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-foreground/60 hover:bg-white/10 hover:text-foreground">
                              <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} aria-hidden />
                            </button>
                          </td>
                        </tr>
                        {open && (
                          <tr className="bg-white/5"><td colSpan={6} className="px-4 py-4"><Details log={l} /></td></tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {!isLoading && !error && logs.length > 0 && (
        <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 sm:flex-row">
          <div className="text-sm text-foreground/70">Showing {from}–{to} of {totalCount}</div>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous page" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronLeft className="h-4 w-4" aria-hidden />
            </button>
            <span className="px-2 text-sm text-foreground/70">Page {page} of {totalPages}</span>
            <button type="button" aria-label="Next page" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page >= totalPages} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-40">
              <ChevronRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
