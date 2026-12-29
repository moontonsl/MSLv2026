import axios from 'axios';
import {
    Check,
    ChevronsUpDown,
    Copy,
    Loader2,
    RefreshCw,
    Search,
    UserPlus,
    X,
} from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getInitials } from './workspaceThemes';

const SOURCE_BADGE_STYLES = {
    admin: 'border-amber-400/35 bg-amber-500/15 text-amber-300',
    outside: 'border-violet-400/35 bg-violet-500/15 text-violet-300',
    portal: 'border-sky-400/35 bg-sky-500/15 text-sky-300',
};

function generateTempPassword() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789!@#';
    let pwd = '';
    for (let i = 0; i < 12; i += 1) {
        pwd += chars[Math.floor(Math.random() * chars.length)];
    }
    return pwd;
}

export default function UserCombobox({
    value = null,
    onChange,
    placeholder = 'Search any account (Admin, Portal, or Outside Hire)...',
    disabled = false,
    allowQuickCreate = true,
    excludeAdminIds = [],
    apiPrefix = '/admin/workspaces',
}) {
    const containerRef = useRef(null);
    const triggerRef = useRef(null);
    const dropdownRef = useRef(null);
    const inputRef = useRef(null);

    const [open, setOpen] = useState(false);
    const [dropdownStyle, setDropdownStyle] = useState(null);
    const [query, setQuery] = useState('');
    const [results, setResults] = useState([]);
    const [loading, setLoading] = useState(false);

    // Quick-create outside user inline state
    const [quickCreateOpen, setQuickCreateOpen] = useState(false);
    const [qcName, setQcName] = useState('');
    const [qcEmail, setQcEmail] = useState('');
    const [qcPassword, setQcPassword] = useState(() => generateTempPassword());
    const [qcSubmitting, setQcSubmitting] = useState(false);
    const [qcError, setQcError] = useState('');
    const [copiedPwd, setCopiedPwd] = useState(false);
    const [lastCreatedBanner, setLastCreatedBanner] = useState(null);

    const updateDropdownPosition = useCallback(() => {
        const triggerEl = triggerRef.current;
        if (!triggerEl) return;

        const rect = triggerEl.getBoundingClientRect();
        const viewportH = window.innerHeight;
        const viewportW = window.innerWidth;
        const margin = 12;
        const gap = 6;

        const spaceBelow = viewportH - rect.bottom - margin - gap;
        const spaceAbove = rect.top - margin - gap;
        const openUpward = spaceBelow < 260 && spaceAbove > spaceBelow;

        const width = Math.min(rect.width, viewportW - margin * 2);
        const left = Math.max(margin, Math.min(rect.left, viewportW - width - margin));
        const maxHeight = Math.max(
            180,
            Math.min(quickCreateOpen ? 440 : 340, openUpward ? spaceAbove : spaceBelow),
        );

        if (openUpward) {
            setDropdownStyle({
                position: 'fixed',
                left: `${left}px`,
                width: `${width}px`,
                bottom: `${viewportH - rect.top + gap}px`,
                maxHeight: `${maxHeight}px`,
                zIndex: 200,
            });
        } else {
            setDropdownStyle({
                position: 'fixed',
                left: `${left}px`,
                width: `${width}px`,
                top: `${rect.bottom + gap}px`,
                maxHeight: `${maxHeight}px`,
                zIndex: 200,
            });
        }
    }, [quickCreateOpen]);

    useLayoutEffect(() => {
        if (!open) return undefined;
        updateDropdownPosition();

        const handleResize = () => updateDropdownPosition();
        const handleScroll = (event) => {
            if (dropdownRef.current?.contains(event.target)) return;
            updateDropdownPosition();
        };

        window.addEventListener('resize', handleResize);
        window.addEventListener('scroll', handleScroll, true);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('scroll', handleScroll, true);
        };
    }, [open, updateDropdownPosition]);

    useEffect(() => {
        if (open && dropdownStyle) {
            inputRef.current?.focus();
        }
    }, [open, Boolean(dropdownStyle)]);

    // Close dropdown on outside click or Escape (without closing parent BaseModal)
    useEffect(() => {
        if (!open) return undefined;

        const onMouseDown = (event) => {
            const target = event.target;
            const insideTrigger = containerRef.current?.contains(target);
            const insideDropdown = dropdownRef.current?.contains(target);
            if (!insideTrigger && !insideDropdown) {
                setOpen(false);
            }
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                event.stopImmediatePropagation();
                event.stopPropagation();
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', onMouseDown);
        window.addEventListener('keydown', onKeyDown, true);
        return () => {
            document.removeEventListener('mousedown', onMouseDown);
            window.removeEventListener('keydown', onKeyDown, true);
        };
    }, [open]);

    // Debounced live search
    useEffect(() => {
        if (!open) return undefined;

        let cancelled = false;
        setLoading(true);
        const timer = setTimeout(async () => {
            try {
                const { data } = await axios.get(`${apiPrefix}/search-users`, {
                    params: { q: query },
                });
                if (!cancelled) {
                    setResults(data?.users ?? []);
                }
            } catch {
                if (!cancelled) setResults([]);
            } finally {
                if (!cancelled) setLoading(false);
            }
        }, 200);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [open, query]);

    const filteredResults = results.filter(
        (u) => !(u.admin_user_id && excludeAdminIds.includes(u.admin_user_id)),
    );

    const handleSelect = (user) => {
        onChange?.(user);
        setOpen(false);
        setQuery('');
    };

    const handleClear = (e) => {
        e.stopPropagation();
        onChange?.(null);
        setLastCreatedBanner(null);
    };

    const handleQuickCreate = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        setQcError('');

        if (!qcName.trim() || !qcEmail.trim() || qcPassword.length < 8) {
            setQcError('Please provide full name, valid email, and at least an 8-character password.');
            return;
        }

        setQcSubmitting(true);
        try {
            const { data } = await axios.post(`${apiPrefix}/quick-create-user`, {
                name: qcName.trim(),
                email: qcEmail.trim(),
                password: qcPassword,
            });

            if (data?.user) {
                onChange?.(data.user);
                setLastCreatedBanner({
                    email: data.user.email,
                    password: qcPassword,
                });
                setQcName('');
                setQcEmail('');
                setQcPassword(generateTempPassword());
                setQuickCreateOpen(false);
                setOpen(false);
            }
        } catch (err) {
            const errors = err?.response?.data?.errors;
            const firstErr = errors
                ? Object.values(errors).flat()[0]
                : err?.response?.data?.message;
            setQcError(firstErr || 'Failed to create outside account.');
        } finally {
            setQcSubmitting(false);
        }
    };

    const handleCopyPassword = async (text) => {
        if (!text || typeof navigator === 'undefined' || !navigator.clipboard) return;
        try {
            await navigator.clipboard.writeText(text);
            setCopiedPwd(true);
            setTimeout(() => setCopiedPwd(false), 1600);
        } catch {
            // ignore clipboard errors
        }
    };

    return (
        <div ref={containerRef} className="relative space-y-2">
            {/* Trigger / Selected Display */}
            <div
                ref={triggerRef}
                role="button"
                tabIndex={disabled ? -1 : 0}
                onClick={() => {
                    if (disabled) return;
                    setOpen((prev) => !prev);
                    setTimeout(() => inputRef.current?.focus(), 40);
                }}
                onKeyDown={(e) => {
                    if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        setOpen((prev) => !prev);
                        setTimeout(() => inputRef.current?.focus(), 40);
                    }
                }}
                className={`flex min-h-[42px] w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                    disabled
                        ? 'cursor-not-allowed border-white/10 bg-[#121216]/60 text-zinc-500'
                        : open
                          ? 'cursor-pointer border-[#FBBF24] bg-[#141418] text-white'
                          : 'cursor-pointer border-white/15 bg-[#121216] text-white hover:border-white/30'
                }`}
            >
                {value ? (
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/20 text-[11px] font-bold text-[#FBBF24]">
                            {getInitials(value.name)}
                        </span>
                        <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                                <span className="truncate font-semibold text-white">
                                    {value.name}
                                </span>
                                <span
                                    className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${SOURCE_BADGE_STYLES[value.source] ?? SOURCE_BADGE_STYLES.admin}`}
                                >
                                    {value.badge}
                                </span>
                            </div>
                            <p className="truncate text-[11px] text-zinc-400">
                                {value.subtitle || value.email}
                            </p>
                        </div>
                    </div>
                ) : (
                    <span className="flex items-center gap-2 truncate text-zinc-400">
                        <Search className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                        {placeholder}
                    </span>
                )}

                <div className="flex shrink-0 items-center gap-1">
                    {value && !disabled ? (
                        <button
                            type="button"
                            onClick={handleClear}
                            aria-label="Clear selected user"
                            className="rounded-md p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
                        >
                            <X className="h-3.5 w-3.5" />
                        </button>
                    ) : null}
                    <ChevronsUpDown className="h-3.5 w-3.5 text-zinc-500" />
                </div>
            </div>

            {/* Saved credential hint right after quick-creating an outside account */}
            {lastCreatedBanner ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-[11px] text-violet-200">
                    <span className="min-w-0 truncate">
                        Outside login ready: <strong>{lastCreatedBanner.email}</strong> · Pass:{' '}
                        <code className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-amber-300">
                            {lastCreatedBanner.password}
                        </code>
                    </span>
                    <button
                        type="button"
                        onClick={() =>
                            handleCopyPassword(
                                `Email: ${lastCreatedBanner.email}\nPassword: ${lastCreatedBanner.password}`,
                            )
                        }
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-[10px] font-semibold text-white hover:bg-violet-500/30"
                    >
                        {copiedPwd ? (
                            <>
                                <Check className="h-3 w-3 text-emerald-300" />
                                Copied
                            </>
                        ) : (
                            <>
                                <Copy className="h-3 w-3" />
                                Copy Login
                            </>
                        )}
                    </button>
                </div>
            ) : null}

            {/* Dropdown Panel (rendered via portal so modals never clip it) */}
            {open && !disabled && dropdownStyle && typeof document !== 'undefined'
                ? createPortal(
                      <div
                          ref={dropdownRef}
                          style={dropdownStyle}
                          className="flex flex-col overflow-hidden rounded-xl border border-[#FBBF24]/35 bg-[#121216] shadow-[0_20px_60px_rgba(0,0,0,0.9)]"
                      >
                          {/* Search Input */}
                          <div className="flex shrink-0 items-center gap-2 border-b border-white/10 bg-[#18181d] px-3 py-2">
                              <Search className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                              <input
                                  ref={inputRef}
                                  type="text"
                                  value={query}
                                  onChange={(e) => setQuery(e.target.value)}
                                  placeholder="Type name, email, @username, or school..."
                                  className="w-full border-0 bg-transparent p-0 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:ring-0"
                              />
                              {loading ? (
                                  <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-[#FBBF24]" />
                              ) : query ? (
                                  <button
                                      type="button"
                                      onClick={() => setQuery('')}
                                      className="text-zinc-400 hover:text-white"
                                  >
                                      <X className="h-3.5 w-3.5" />
                                  </button>
                              ) : null}
                          </div>

                          {/* Quick Create Outside Account Toggle */}
                          {allowQuickCreate ? (
                              <div className="shrink-0 border-b border-white/10 bg-violet-500/[0.06] px-3 py-2">
                                  <button
                                      type="button"
                                      onClick={() => {
                                          setQuickCreateOpen((prev) => !prev);
                                          setQcError('');
                                      }}
                                      className="flex w-full items-center justify-between gap-2 text-left text-xs font-semibold text-violet-300 hover:text-violet-200"
                                  >
                                      <span className="inline-flex items-center gap-1.5">
                                          <UserPlus className="h-3.5 w-3.5" />
                                          Quick Create Outside Account (Non-ML / New Hire)
                                      </span>
                                      <span className="text-[10px] uppercase tracking-wider text-violet-400">
                                          {quickCreateOpen ? 'Hide' : '+ New'}
                                      </span>
                                  </button>

                                  {quickCreateOpen ? (
                                      <div className="mt-2.5 space-y-2 rounded-lg border border-violet-500/25 bg-[#121216] p-3">
                                          {qcError ? (
                                              <p className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300">
                                                  {qcError}
                                              </p>
                                          ) : null}

                                          <div className="grid gap-2 sm:grid-cols-2">
                                              <input
                                                  type="text"
                                                  value={qcName}
                                                  onChange={(e) => setQcName(e.target.value)}
                                                  placeholder="Full Name (e.g. Carlo Reyes)"
                                                  className="rounded-lg border border-white/15 bg-[#18181d] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-violet-400 focus:ring-0"
                                              />
                                              <input
                                                  type="email"
                                                  value={qcEmail}
                                                  onChange={(e) => setQcEmail(e.target.value)}
                                                  placeholder="Email (e.g. carlo@agency.com)"
                                                  className="rounded-lg border border-white/15 bg-[#18181d] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-violet-400 focus:ring-0"
                                              />
                                          </div>

                                          <div className="flex items-center gap-1.5">
                                              <input
                                                  type="text"
                                                  value={qcPassword}
                                                  onChange={(e) => setQcPassword(e.target.value)}
                                                  placeholder="Temporary Password (min 8 chars)"
                                                  className="w-full rounded-lg border border-white/15 bg-[#18181d] px-2.5 py-1.5 font-mono text-xs text-amber-300 placeholder:text-zinc-500 outline-none focus:border-violet-400 focus:ring-0"
                                              />
                                              <button
                                                  type="button"
                                                  onClick={() => setQcPassword(generateTempPassword())}
                                                  title="Generate password"
                                                  className="rounded-lg border border-white/10 bg-[#18181d] p-1.5 text-zinc-300 hover:border-white/30 hover:text-white"
                                              >
                                                  <RefreshCw className="h-3.5 w-3.5" />
                                              </button>
                                              <button
                                                  type="button"
                                                  disabled={qcSubmitting}
                                                  onClick={handleQuickCreate}
                                                  className="shrink-0 rounded-lg bg-violet-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-violet-400 disabled:opacity-50"
                                              >
                                                  {qcSubmitting ? 'Saving...' : 'Create & Select'}
                                              </button>
                                          </div>
                                          <p className="text-[10px] text-zinc-400">
                                              Creates a staff login for <code>/Admin/Login</code> with Team Workspace access only.
                                          </p>
                                      </div>
                                  ) : null}
                              </div>
                          ) : null}

                          {/* Results List */}
                          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5">
                              {loading && filteredResults.length === 0 ? (
                                  <div className="px-3 py-5 text-center text-xs text-zinc-400">
                                      Searching accounts...
                                  </div>
                              ) : filteredResults.length === 0 ? (
                                  <div className="px-3 py-5 text-center text-xs text-zinc-400">
                                      No matching users found. Try another search or use{' '}
                                      <span className="font-semibold text-violet-300">
                                          Quick Create Outside Account
                                      </span>{' '}
                                      above.
                                  </div>
                              ) : (
                                  filteredResults.map((user) => {
                                      const isSelected = value?.key === user.key;
                                      return (
                                          <button
                                              key={user.key}
                                              type="button"
                                              onClick={() => handleSelect(user)}
                                              className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 text-left transition ${
                                                  isSelected
                                                      ? 'bg-[#FBBF24]/15 text-white'
                                                      : 'hover:bg-white/[0.06] text-zinc-200'
                                              }`}
                                          >
                                              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-[#FBBF24]">
                                                      {getInitials(user.name)}
                                                  </span>
                                                  <div className="min-w-0 flex-1">
                                                      <div className="flex items-center gap-1.5">
                                                          <span className="truncate text-xs font-semibold text-white">
                                                              {user.name}
                                                          </span>
                                                          <span
                                                              className={`shrink-0 rounded-full border px-1.5 py-0.5 text-[9px] font-semibold ${SOURCE_BADGE_STYLES[user.source] ?? SOURCE_BADGE_STYLES.admin}`}
                                                          >
                                                              {user.badge}
                                                          </span>
                                                      </div>
                                                      <p className="truncate text-[11px] text-zinc-400">
                                                          {user.subtitle || user.email}
                                                      </p>
                                                  </div>
                                              </div>
                                              {isSelected ? (
                                                  <Check className="h-4 w-4 shrink-0 text-[#FBBF24]" />
                                              ) : null}
                                          </button>
                                      );
                                  })
                              )}
                          </div>
                      </div>,
                      document.body,
                  )
                : null}
        </div>
    );
}
