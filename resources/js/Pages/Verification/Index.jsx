import MainLayout from '@/Layouts/MainLayout';
import AttachmentPreviewModal from '@/Pages/SL-Admin/modals/AttachmentPreviewModal';
import PromoteUserButton from '@/Pages/SL-Admin/modals/PromoteUserDialog';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpDown,
    Building2,
    Check,
    CheckCircle2,
    CheckSquare,
    Clock,
    Copy,
    ExternalLink,
    Eye,
    FileCheck2,
    FileText,
    Gamepad2,
    GraduationCap,
    LoaderCircle,
    Mail,
    Mars,
    Phone,
    RefreshCw,
    RotateCcw,
    Search,
    ShieldCheck,
    Square,
    UserCheck,
    UserMinus,
    UserRound,
    Users,
    UserX,
    Venus,
    X,
    XCircle,
    ZoomIn,
    ZoomOut,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function formatDate(value) {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });
}

function formatShortDate(value) {
    if (!value) return '—';
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '—';
    return d.toLocaleDateString('en-US');
}

function computeValidityDate(verifiedValue) {
    if (!verifiedValue) return '—';
    const d = new Date(verifiedValue);
    if (Number.isNaN(d.getTime())) return '—';
    d.setFullYear(d.getFullYear() + 1);
    return d.toLocaleDateString('en-US');
}

function ProfileDetailCard({ label, value }) {
    return (
        <div className="rounded-xl bg-[#141417] px-3.5 py-2.5">
            <div className="text-xs leading-5 text-gray-400">{label}</div>
            <div className="mt-0.5 break-words text-sm font-semibold leading-5 text-gray-100">
                {value || '—'}
            </div>
        </div>
    );
}

function timeAgo(dateString) {
    if (!dateString) return '';
    const now = new Date();
    const date = new Date(dateString);
    const diffInSeconds = Math.max(0, Math.floor((now - date) / 1000));

    if (diffInSeconds < 60) return 'Just now';
    const diffInMinutes = Math.floor(diffInSeconds / 60);
    if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
    const diffInHours = Math.floor(diffInMinutes / 60);
    if (diffInHours < 24) return `${diffInHours}h ago`;
    const diffInDays = Math.floor(diffInHours / 24);
    if (diffInDays < 7) return `${diffInDays}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function isPdf(url) {
    return Boolean(url && url.toLowerCase().split('?')[0].endsWith('.pdf'));
}

function resolveProofUrl(proof) {
    if (!proof) return '';
    if (proof.startsWith('http://') || proof.startsWith('https://') || proof.startsWith('/')) {
        return proof;
    }
    return `/uploads/proofs/${proof}`;
}

const COMMON_REJECTION_REASONS = [
    'Blurry or unreadable proof of enrollment',
    'Student ID does not match applicant name',
    'Expired document / Not enrolled for the current academic term',
    'Document appears tampered, altered, or fraudulent',
    'Non-accredited school or unverified university branch',
    'Wrong file submitted (not a School ID or Certificate of Registration)',
];

const STAT_CARDS = [
    {
        id: 'verified',
        label: 'VERIFIED',
        statKey: 'verified',
        icon: UserCheck,
        iconBg: 'bg-emerald-500/15',
        iconColor: 'text-emerald-400',
    },
    {
        id: 'new',
        label: 'NEW',
        statKey: 'new',
        icon: Users,
        iconBg: 'bg-blue-500/15',
        iconColor: 'text-blue-400',
    },
    {
        id: 'renewal',
        label: 'RENEWAL',
        statKey: 'renewal',
        icon: RefreshCw,
        iconBg: 'bg-amber-500/15',
        iconColor: 'text-amber-400',
    },
    {
        id: 'blocked',
        label: 'BLOCKED',
        statKey: 'blocked',
        icon: UserX,
        iconBg: 'bg-red-500/15',
        iconColor: 'text-red-400',
    },
    {
        id: 'inactive',
        label: 'INACTIVE',
        statKey: 'inactive',
        icon: UserMinus,
        iconBg: 'bg-zinc-500/20',
        iconColor: 'text-zinc-300',
    },
];

const TABS = [
    { id: 'all', label: 'All', statKey: 'all' },
    { id: 'verified', label: 'Verified', statKey: 'verified' },
    { id: 'new', label: 'New', statKey: 'new' },
    { id: 'renewal', label: 'Renewal', statKey: 'renewal' },
    { id: 'blocked', label: 'Blocked', statKey: 'blocked' },
    { id: 'inactive', label: 'Inactive', statKey: 'inactive' },
];

function getStatusBadge(status) {
    switch (status) {
        case 'active':
            return {
                label: 'Verified',
                icon: UserCheck,
                className: 'border-emerald-500/30 bg-emerald-500/15 text-emerald-400',
            };
        case 'pending':
            return {
                label: 'New',
                icon: Users,
                className: 'border-blue-400/30 bg-blue-500/15 text-blue-300',
            };
        case 'pending-review':
        case 'renewal-required':
            return {
                label: 'Renew',
                icon: RefreshCw,
                className: 'border-amber-400/30 bg-amber-500/15 text-amber-300',
            };
        case 'blocked':
            return {
                label: 'Blocked',
                icon: UserX,
                className: 'border-red-500/30 bg-red-500/15 text-red-400',
            };
        default:
            return {
                label: 'Inactive',
                icon: UserMinus,
                className: 'border-zinc-500/30 bg-zinc-500/15 text-zinc-300',
            };
    }
}

function resolveAvatarUrl(avatar) {
    if (!avatar) return '';
    if (avatar.startsWith('http://') || avatar.startsWith('https://') || avatar.startsWith('/')) {
        return avatar;
    }
    return `https://api.dicebear.com/7.x/adventurer/svg?seed=avatar-${avatar}`;
}

export default function VerificationIndex({
    users,
    filters = {},
    stats = {},
    scope = { role: '', schools: [], availableSchools: [], availableRoles: [], isAllSchools: false },
}) {
    const { flash } = usePage().props;
    const [search, setSearch] = useState(filters.search ?? '');
    const [selectedSchool, setSelectedSchool] = useState(filters.school ?? '');
    const [selectedRole, setSelectedRole] = useState(filters.role ?? 'all');
    const activeTab = filters.tab ?? 'all';
    const items = users?.data ?? [];
    const searchInputRef = useRef(null);

    useEffect(() => {
        const handleShortcut = (e) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                searchInputRef.current?.focus();
            }
        };
        window.addEventListener('keydown', handleShortcut);
        return () => window.removeEventListener('keydown', handleShortcut);
    }, []);

    // Review modal state
    const [selectedStudent, setSelectedStudent] = useState(null);
    const [isAttachmentOpen, setIsAttachmentOpen] = useState(false);
    const [copiedUsername, setCopiedUsername] = useState(false);
    const [showBlockModal, setShowBlockModal] = useState(false);
    const [blockReason, setBlockReason] = useState('');
    const [showDemoteModal, setShowDemoteModal] = useState(false);
    const [showRejectModal, setShowRejectModal] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejectionChecklist, setRejectionChecklist] = useState([]);
    const [isProcessing, setIsProcessing] = useState(false);
    const [bannerMessage, setBannerMessage] = useState(flash?.success || '');

    useEffect(() => {
        if (flash?.success) {
            setBannerMessage(flash.success);
        }
    }, [flash?.success]);

    useEffect(() => {
        if (selectedStudent || showRejectModal) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [selectedStudent, showRejectModal]);

    const applyFilters = (nextParams) => {
        router.get(
            route('verification.index'),
            {
                search: nextParams.search || undefined,
                tab: nextParams.tab || 'all',
                school: nextParams.school || undefined,
                role: nextParams.role && nextParams.role !== 'all' ? nextParams.role : undefined,
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };

    const submitSearch = (event) => {
        event.preventDefault();
        applyFilters({ search, tab: activeTab, school: selectedSchool, role: selectedRole });
    };

    const handleTabChange = (newTab) => {
        applyFilters({ search, tab: newTab, school: selectedSchool, role: selectedRole });
    };

    const handleSchoolFilterChange = (newSchool) => {
        setSelectedSchool(newSchool);
        applyFilters({ search, tab: activeTab, school: newSchool, role: selectedRole });
    };

    const handleRoleFilterChange = (newRole) => {
        setSelectedRole(newRole);
        applyFilters({ search, tab: activeTab, school: selectedSchool, role: newRole });
    };

    const clearSearch = () => {
        setSearch('');
        applyFilters({ search: '', tab: activeTab, school: selectedSchool, role: selectedRole });
    };

    const openReview = (student) => {
        setSelectedStudent(student);
        setIsAttachmentOpen(false);
        setCopiedUsername(false);
        setShowBlockModal(false);
        setBlockReason('');
        setShowDemoteModal(false);
        setShowRejectModal(false);
        setRejectionReason('');
        setRejectionChecklist([]);
    };

    const closeReview = () => {
        setSelectedStudent(null);
        setIsAttachmentOpen(false);
        setShowBlockModal(false);
        setShowDemoteModal(false);
        setShowRejectModal(false);
    };

    const handleCopyUsername = async (handle) => {
        if (!handle || typeof navigator === 'undefined' || !navigator.clipboard) return;
        try {
            await navigator.clipboard.writeText(handle);
            setCopiedUsername(true);
            setTimeout(() => setCopiedUsername(false), 1800);
        } catch {
            // ignore clipboard errors
        }
    };

    const handleRenew = (student) => {
        if (!student || isProcessing) return;
        setIsProcessing(true);

        router.post(
            route('verification.renew', student.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const handleConfirmBlock = (event) => {
        event.preventDefault();
        if (!selectedStudent || isProcessing) return;

        setIsProcessing(true);

        router.post(
            route('verification.block', selectedStudent.id),
            {
                reason: blockReason.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const handlePromote = (student, { duration = 'permanent', startDate = null, endDate = null } = {}) => {
        if (!student || isProcessing) return;
        setIsProcessing(true);

        router.post(
            route('verification.promote', student.id),
            {
                duration,
                start_date: startDate || undefined,
                end_date: endDate || undefined,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const handleConfirmDemote = () => {
        if (!selectedStudent || isProcessing) return;
        setIsProcessing(true);

        router.post(
            route('verification.demote', selectedStudent.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const handleApprove = (student) => {
        if (!student || isProcessing) return;
        setIsProcessing(true);

        router.post(
            route('verification.approve', student.id),
            {},
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const toggleRejectionCheck = (reason) => {
        setRejectionChecklist((prev) => {
            const exists = prev.includes(reason);
            const next = exists ? prev.filter((item) => item !== reason) : [...prev, reason];
            if (!exists && !rejectionReason.trim()) {
                setRejectionReason(reason);
            }
            return next;
        });
    };

    const handleConfirmReject = (event) => {
        event.preventDefault();
        if (!selectedStudent || isProcessing) return;

        const finalReason =
            rejectionReason.trim() || rejectionChecklist.join('; ') || 'Application did not meet verification requirements.';

        setIsProcessing(true);

        router.post(
            route('verification.reject', selectedStudent.id),
            {
                reason: finalReason,
                checklist: rejectionChecklist,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    closeReview();
                },
                onFinish: () => {
                    setIsProcessing(false);
                },
            }
        );
    };

    const hasNoAssignedSchools =
        !scope.isAllSchools &&
        !scope.includesUncoveredRegionSchools &&
        (scope.schools?.length ?? 0) === 0;
    const proofUrl = resolveProofUrl(selectedStudent?.proofOfEnrollment);

    return (
        <MainLayout fullWidth>
            <Head title="Student Verification" />

            <div className="min-h-[calc(100dvh-5rem)] bg-[#070709] py-8 text-white sm:py-10">
                <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
                    {/* Header */}
                    <div className="mb-6 flex flex-col gap-4 sm:mb-8 lg:flex-row lg:items-end lg:justify-between">
                        <div>
                            <div className="inline-flex items-center gap-2 rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                <span>{scope.role || 'Verifier'} Portal</span>
                            </div>
                            <h1 className="mt-3 font-heading text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                                Student Verification
                            </h1>
                            <p className="mt-1.5 text-sm text-gray-400">
                                Review submitted student profiles and Certificates of Registration (COR) to approve or reject pending applications.
                            </p>
                        </div>

                        {/* Scope Badge */}
                        <div className="rounded-xl border border-white/10 bg-[#111114] px-4 py-3 text-xs">
                            <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-amber-400">
                                <Building2 className="h-3.5 w-3.5" />
                                <span>Verification Scope</span>
                            </div>
                            {scope.isAllSchools ? (
                                <p className="mt-1 text-gray-300">All Affiliated Schools (Nationwide)</p>
                            ) : scope.schools?.length > 0 || scope.includesUncoveredRegionSchools ? (
                                <div className="mt-1.5 flex max-w-md flex-wrap gap-1.5">
                                    {scope.schools?.slice(0, 3).map((school) => (
                                        <span
                                            key={school}
                                            className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-medium text-gray-200"
                                        >
                                            {school}
                                        </span>
                                    ))}
                                    {scope.schools?.length > 3 && (
                                        <span className="rounded-md border border-amber-400/20 bg-amber-400/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                            +{scope.schools.length - 3} more
                                        </span>
                                    )}
                                    {scope.includesUncoveredRegionSchools && (
                                        <span className="rounded-md border border-blue-400/30 bg-blue-500/15 px-2 py-0.5 text-[11px] font-semibold text-blue-300">
                                            + Uncovered {scope.region} Schools (No SL)
                                        </span>
                                    )}
                                </div>
                            ) : (
                                <p className="mt-1 text-amber-300">No school assigned yet</p>
                            )}
                        </div>
                    </div>

                    {/* Flash Success Banner */}
                    {bannerMessage && (
                        <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                            <div className="flex items-center gap-2.5">
                                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                <span className="font-medium">{bannerMessage}</span>
                            </div>
                            <button
                                type="button"
                                onClick={() => setBannerMessage('')}
                                className="rounded-lg p-1 text-emerald-300/70 hover:text-white"
                                aria-label="Dismiss message"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                    )}

                    {/* Empty Scope Warning */}
                    {hasNoAssignedSchools && (
                        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-4 py-3.5 text-xs text-amber-200">
                            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                            <div>
                                <p className="font-bold text-amber-300">No school is linked to your account yet.</p>
                                <p className="mt-0.5 text-amber-200/80">
                                    {scope.role === 'Regional Admin'
                                        ? 'Ask a Super Admin to assign your schools in Regional Admin Management before you can view or verify pending students.'
                                        : 'Make sure your profile has your school/university set so pending students from your campus appear here.'}
                                </p>
                            </div>
                        </div>
                    )}

                    {/* KPI Cards (matching sleek dark card layout: Verified, New, Renewal, Blocked, Inactive) */}
                    <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5 lg:gap-4">
                        {STAT_CARDS.map((card) => {
                            const Icon = card.icon;
                            const isCardActive = activeTab === card.id;
                            const count = Number(stats[card.statKey] ?? 0);
                            return (
                                <button
                                    key={card.id}
                                    type="button"
                                    onClick={() => handleTabChange(isCardActive ? 'all' : card.id)}
                                    className={`group flex flex-col items-start rounded-2xl border p-4 text-left transition-all sm:p-5 ${
                                        isCardActive
                                            ? 'border-amber-400/60 bg-[#141418] shadow-[0_0_24px_rgba(251,191,36,0.12)]'
                                            : 'border-white/10 bg-[#0d0d10] hover:border-white/20 hover:bg-[#121216]'
                                    }`}
                                >
                                    <span
                                        className={`inline-flex h-9 w-9 items-center justify-center rounded-full ${card.iconBg} ${card.iconColor}`}
                                    >
                                        <Icon className="h-4 w-4" aria-hidden="true" />
                                    </span>
                                    <span className="mt-4 text-xs font-extrabold uppercase tracking-wider text-[#F2C21A]">
                                        {card.label}
                                    </span>
                                    <span className="mt-1.5 text-2xl font-black tracking-tight text-white sm:text-3xl">
                                        {count.toLocaleString()}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    {/* Top Filter Toolbar Card (matching 1st image layout) */}
                    <div className="mb-4 rounded-2xl border border-white/10 bg-[#0d0d10] px-4 py-3.5 shadow-xl sm:px-5">
                        <form
                            onSubmit={submitSearch}
                            className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
                        >
                            {/* Left: Search Input with ⌘K badge */}
                            <div className="relative w-full lg:max-w-md">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                                <input
                                    ref={searchInputRef}
                                    type="search"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    placeholder="Search students, IGN, UID, campus..."
                                    className="min-h-[40px] w-full rounded-xl border border-white/10 bg-[#141418] py-2 pl-10 pr-14 text-xs text-white placeholder:text-gray-500 focus:border-amber-400/60 focus:outline-none"
                                />
                                {search ? (
                                    <button
                                        type="button"
                                        onClick={clearSearch}
                                        aria-label="Clear search"
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white"
                                    >
                                        <X className="h-3.5 w-3.5" />
                                    </button>
                                ) : (
                                    <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-gray-400">
                                        ⌘K
                                    </span>
                                )}
                            </div>

                            {/* Right: Student Count + All Status + School Filter */}
                            <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
                                <span className="text-xs font-semibold text-gray-300">
                                    Student Count:{' '}
                                    <strong className="text-white">
                                        {Number(users?.total ?? items.length).toLocaleString()}
                                    </strong>
                                </span>

                                <select
                                    value={activeTab}
                                    onChange={(e) => handleTabChange(e.target.value)}
                                    aria-label="Filter by status"
                                    className="min-h-[38px] rounded-xl border border-white/10 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-gray-200 focus:border-amber-400/60 focus:outline-none"
                                >
                                    <option value="all">All Status</option>
                                    <option value="verified">Verified</option>
                                    <option value="new">New</option>
                                    <option value="renewal">Renewal</option>
                                    <option value="blocked">Blocked</option>
                                    <option value="inactive">Inactive</option>
                                </select>

                                {scope.availableRoles?.length > 0 && (
                                    <select
                                        value={selectedRole}
                                        onChange={(e) => handleRoleFilterChange(e.target.value)}
                                        aria-label="Filter by role"
                                        className="min-h-[38px] rounded-xl border border-white/10 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-gray-200 focus:border-amber-400/60 focus:outline-none"
                                    >
                                        <option value="all">All Roles</option>
                                        {scope.availableRoles.map((roleOption) => (
                                            <option key={roleOption} value={roleOption}>
                                                {roleOption}
                                            </option>
                                        ))}
                                    </select>
                                )}

                                {(scope.isAllSchools || scope.role === 'Regional Admin' || scope.availableSchools?.length > 1) && (
                                    <select
                                        value={selectedSchool}
                                        onChange={(e) => handleSchoolFilterChange(e.target.value)}
                                        aria-label="Filter by campus"
                                        className="min-h-[38px] max-w-[210px] rounded-xl border border-white/10 bg-[#141418] px-3 py-1.5 text-xs font-semibold text-gray-200 focus:border-amber-400/60 focus:outline-none"
                                    >
                                        <option value="">All Campuses</option>
                                        {scope.role === 'Regional Admin' ? (
                                            <>
                                                <option value="__assigned__">Assigned Campuses</option>
                                                {(scope.schools ?? []).map((school) => (
                                                    <option key={school} value={school}>
                                                        {school}
                                                    </option>
                                                ))}
                                            </>
                                        ) : (
                                            (scope.availableSchools ?? []).map((school) => (
                                                <option key={school} value={school}>
                                                    {school}
                                                </option>
                                            ))
                                        )}
                                    </select>
                                )}
                            </div>
                        </form>
                    </div>

                    {/* Table Container Card */}
                    <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d10] shadow-2xl">
                        {/* Desktop Table */}
                        <div className="hidden overflow-x-auto md:block">
                            <table className="w-full border-collapse text-left text-sm">
                                <thead>
                                    <tr className="border-b border-white/10 bg-[#17171b] text-xs font-bold text-[#F2C21A]">
                                        <th className="px-5 py-3.5">
                                            <span className="inline-flex items-center gap-1.5">
                                                MSL Account
                                                <ArrowUpDown className="h-3 w-3 opacity-75" />
                                            </span>
                                        </th>
                                        <th className="px-5 py-3.5">Campus</th>
                                        <th className="px-5 py-3.5">
                                            <span className="inline-flex items-center gap-1.5">
                                                Year Level
                                                <ArrowUpDown className="h-3 w-3 opacity-75" />
                                            </span>
                                        </th>
                                        <th className="px-5 py-3.5">Status</th>
                                        <th className="px-5 py-3.5 text-right">Details</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/[0.07]">
                                    {items.length === 0 ? (
                                        <tr>
                                            <td colSpan={5} className="px-5 py-14 text-center text-sm text-gray-400">
                                                No students found matching your current filters.
                                            </td>
                                        </tr>
                                    ) : (
                                        items.map((student) => {
                                            const badge = getStatusBadge(student.status);
                                            const BadgeIcon = badge.icon;
                                            const avatarUrl = resolveAvatarUrl(student.ml_avatar);
                                            const displayName =
                                                student.name ||
                                                `${student.first_name ?? ''} ${student.surname ?? ''}`.trim() ||
                                                'Unnamed';
                                            const initials = displayName.charAt(0).toUpperCase();

                                            return (
                                                <tr
                                                    key={student.id}
                                                    className="transition-colors hover:bg-white/[0.025]"
                                                >
                                                    {/* MSL Account */}
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex items-center gap-3">
                                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white/5 text-xs font-bold text-amber-300">
                                                                {avatarUrl ? (
                                                                    <img
                                                                        src={avatarUrl}
                                                                        alt={displayName}
                                                                        className="h-full w-full object-cover"
                                                                    />
                                                                ) : (
                                                                    initials
                                                                )}
                                                            </div>
                                                            <div className="min-w-0">
                                                                <div className="truncate text-sm font-semibold text-white">
                                                                    {displayName}
                                                                </div>
                                                                <div className="mt-0.5 truncate text-[11px] text-gray-400">
                                                                    IGN: {student.ml_ign || '—'}
                                                                </div>
                                                                <div className="font-mono text-[11px] text-gray-500">
                                                                    {student.ml_id
                                                                        ? `${student.ml_id}(${student.ml_server || '—'})`
                                                                        : student.studentId || '—'}
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Campus */}
                                                    <td className="px-5 py-3.5">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="text-sm font-medium text-gray-200">
                                                                {student.university || '—'}
                                                            </span>
                                                            {student.has_student_leader === false && (
                                                                <span className="rounded border border-blue-400/30 bg-blue-500/15 px-1.5 py-0.5 text-[9px] font-bold uppercase text-blue-300">
                                                                    No SL
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>

                                                    {/* Year Level */}
                                                    <td className="whitespace-nowrap px-5 py-3.5">
                                                        <div className="text-sm font-medium text-gray-200">
                                                            {student.year_level || '—'}
                                                        </div>
                                                        <div className="mt-0.5 text-[11px] text-gray-500">
                                                            {student.updated_at || student.created_at
                                                                ? new Date(
                                                                      student.updated_at || student.created_at
                                                                  ).toLocaleDateString('en-US', {
                                                                      month: 'short',
                                                                      day: 'numeric',
                                                                      year: 'numeric',
                                                                  })
                                                                : '—'}
                                                        </div>
                                                    </td>

                                                    {/* Status */}
                                                    <td className="whitespace-nowrap px-5 py-3.5">
                                                        <span
                                                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold ${badge.className}`}
                                                        >
                                                            <BadgeIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                                            {badge.label}
                                                        </span>
                                                    </td>

                                                    {/* Details */}
                                                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                                                        <button
                                                            type="button"
                                                            onClick={() => openReview(student)}
                                                            className="inline-flex min-h-[36px] items-center justify-center rounded-lg bg-[#F2C21A] px-4 py-1.5 text-xs font-bold text-black transition hover:bg-[#F8D54B]"
                                                        >
                                                            View Profile
                                                        </button>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {/* Mobile Card List */}
                        <div className="divide-y divide-white/10 p-3 md:hidden">
                            {items.length === 0 ? (
                                <div className="px-4 py-12 text-center text-sm text-gray-400">
                                    No students found matching your current filters.
                                </div>
                            ) : (
                                items.map((student) => {
                                    const badge = getStatusBadge(student.status);
                                    const BadgeIcon = badge.icon;
                                    const avatarUrl = resolveAvatarUrl(student.ml_avatar);
                                    const displayName = student.name || 'Unnamed';

                                    return (
                                        <div key={student.id} className="py-3.5 first:pt-1 last:pb-1">
                                            <div className="flex items-start justify-between gap-2.5">
                                                <div className="flex min-w-0 items-center gap-3">
                                                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-white/5 text-xs font-bold text-amber-300">
                                                        {avatarUrl ? (
                                                            <img
                                                                src={avatarUrl}
                                                                alt={displayName}
                                                                className="h-full w-full object-cover"
                                                            />
                                                        ) : (
                                                            displayName.charAt(0).toUpperCase()
                                                        )}
                                                    </div>
                                                    <div className="min-w-0">
                                                        <h3 className="truncate text-sm font-bold text-white">
                                                            {displayName}
                                                        </h3>
                                                        <p className="truncate text-xs text-gray-400">
                                                            IGN: {student.ml_ign || '—'} · {student.ml_id || '—'}
                                                        </p>
                                                    </div>
                                                </div>
                                                <span
                                                    className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                                                >
                                                    <BadgeIcon className="h-3 w-3" />
                                                    {badge.label}
                                                </span>
                                            </div>

                                            <div className="mt-2.5 flex items-center justify-between gap-2 text-xs text-gray-300">
                                                <div className="min-w-0">
                                                    <p className="truncate font-medium text-gray-200">
                                                        {student.university || '—'}
                                                    </p>
                                                    <p className="text-[11px] text-gray-500">
                                                        {student.year_level || '—'}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={() => openReview(student)}
                                                    className="shrink-0 rounded-lg bg-[#F2C21A] px-3.5 py-2 text-xs font-bold text-black"
                                                >
                                                    View Profile
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {/* Pagination */}
                        {users?.links?.length > 3 && (
                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-5 py-4">
                                <p className="text-xs text-gray-400">
                                    Showing <span className="font-semibold text-white">{users.from ?? 0}</span>–
                                    <span className="font-semibold text-white">{users.to ?? 0}</span> of{' '}
                                    <span className="font-semibold text-white">{users.total ?? 0}</span>
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                    {users.links.map((link, idx) => (
                                        <Link
                                            key={`${link.label}-${idx}`}
                                            href={link.url || '#'}
                                            preserveScroll
                                            preserveState
                                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                                                link.active
                                                    ? 'bg-amber-400 text-black'
                                                    : link.url
                                                      ? 'border border-white/10 bg-white/[0.04] text-gray-300 hover:bg-white/10 hover:text-white'
                                                      : 'pointer-events-none border border-white/5 text-gray-600'
                                            }`}
                                            dangerouslySetInnerHTML={{ __html: link.label }}
                                        />
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* REVIEW & VERIFICATION MODAL */}
            {selectedStudent &&
                typeof document !== 'undefined' &&
                createPortal(
                    (() => {
                        const modalBadge = getStatusBadge(selectedStudent.status);
                        const ModalBadgeIcon = modalBadge.icon;
                        const modalAvatarUrl = resolveAvatarUrl(selectedStudent.ml_avatar);
                        const modalDisplayName =
                            selectedStudent.name ||
                            `${selectedStudent.first_name ?? ''} ${selectedStudent.surname ?? ''}`.trim() ||
                            'Unnamed Student';
                        const modalGender = (selectedStudent.gender || 'male').toLowerCase();
                        const ModalGenderIcon = modalGender === 'female' ? Venus : Mars;
                        const modalHandle = `@${selectedStudent.username || (selectedStudent.ml_ign ? selectedStudent.ml_ign.toLowerCase() : 'student')}`;
                        const modalCover = selectedStudent.profile_background || '/profile-background.jpg';
                        const isPendingOrRenewal = ['pending', 'pending-review'].includes(selectedStudent.status);
                        const verifiedTimestamp =
                            selectedStudent.status === 'active'
                                ? selectedStudent.renewal_approved_at || selectedStudent.email_verified_at || selectedStudent.updated_at
                                : null;

                        return (
                            <div
                                className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-3 backdrop-blur-sm sm:p-6"
                                role="dialog"
                                aria-modal="true"
                                aria-labelledby="student-profile-modal-title"
                                onMouseDown={(e) => {
                                    if (e.target === e.currentTarget && !isProcessing && !isAttachmentOpen && !showBlockModal && !showRejectModal) {
                                        closeReview();
                                    }
                                }}
                            >
                                <div className="relative grid max-h-[calc(100dvh-1.5rem)] w-full max-w-[1160px] gap-4 overflow-y-auto rounded-2xl bg-[#0B0B0B] p-4 shadow-2xl ring-1 ring-white/15 sm:max-h-[calc(100dvh-3rem)] sm:gap-6 sm:rounded-3xl sm:p-6 lg:grid-cols-[minmax(280px,340px)_minmax(0,1fr)] lg:items-start lg:overflow-hidden">
                                    {/* Close Button */}
                                    <button
                                        type="button"
                                        onClick={closeReview}
                                        disabled={isProcessing}
                                        aria-label="Close student profile"
                                        className="absolute right-5 top-5 z-10 rounded-lg bg-black/60 p-2 text-gray-300 transition hover:bg-white/10 hover:text-white"
                                    >
                                        <X className="h-5 w-5" />
                                    </button>

                                    {/* Left Profile Card */}
                                    <aside className="overflow-hidden rounded-2xl border border-white/10 bg-[#0B0B0B] pb-6">
                                        <div
                                            className="flex min-h-[240px] flex-col items-center justify-end bg-cover bg-center px-5 pb-5 pt-12 text-center"
                                            style={{
                                                backgroundImage: `linear-gradient(180deg, rgba(11,11,11,0.12) 0%, rgba(11,11,11,0.75) 68%, rgba(11,11,11,1) 100%), url("${modalCover}")`,
                                            }}
                                        >
                                            <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-[2.5px] border-[#F2C21A]/80 bg-[#141417] shadow-lg sm:h-28 sm:w-28">
                                                {modalAvatarUrl ? (
                                                    <img
                                                        src={modalAvatarUrl}
                                                        alt={modalDisplayName}
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <ModalGenderIcon className="h-12 w-12 text-[#F2C21A]" />
                                                )}
                                            </div>

                                            <div className="mt-3.5 flex max-w-full items-center justify-center gap-1.5">
                                                <h2
                                                    className="truncate text-xl font-extrabold leading-tight text-[#F2C21A] sm:text-2xl"
                                                    title={modalDisplayName}
                                                >
                                                    {modalDisplayName}
                                                </h2>
                                                <ModalGenderIcon className="h-4 w-4 shrink-0 text-[#F2C21A]" />
                                            </div>

                                            <div className="mt-1.5 flex flex-wrap items-center justify-center gap-2 text-xs font-semibold text-gray-400">
                                                <span>{modalHandle}</span>
                                                <button
                                                    type="button"
                                                    onClick={() => handleCopyUsername(modalHandle)}
                                                    title="Copy username"
                                                    className="inline-flex items-center text-gray-400 transition hover:text-white"
                                                >
                                                    {copiedUsername ? (
                                                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                                                    ) : (
                                                        <Copy className="h-3.5 w-3.5" />
                                                    )}
                                                </button>
                                                <span
                                                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${modalBadge.className}`}
                                                >
                                                    <ModalBadgeIcon className="h-3 w-3" />
                                                    {modalBadge.label}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="space-y-2.5 px-5 pt-3">
                                            <ProfileDetailCard label="Role" value={selectedStudent.user_type || 'Student'} />
                                            <ProfileDetailCard label="MLBB ID" value={selectedStudent.ml_id || '—'} />
                                            <ProfileDetailCard label="Server" value={selectedStudent.ml_server || '—'} />
                                            <ProfileDetailCard label="IGN" value={selectedStudent.ml_ign || '—'} />
                                        </div>

                                        {(scope.isAllSchools || scope.role === 'Regional Admin') && (() => {
                                            const isStudentLeader = ['Student Leader', 'SL'].includes(selectedStudent.user_type);
                                            const isStudent = !selectedStudent.user_type || selectedStudent.user_type === 'Student';

                                            if (isStudentLeader) {
                                                return (
                                                    <div className="px-5 pt-4">
                                                        <button
                                                            type="button"
                                                            onClick={() => setShowDemoteModal(true)}
                                                            disabled={isProcessing}
                                                            className="w-full rounded-xl border border-red-500 bg-red-600 px-4 py-3 text-sm font-bold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            Demote from SL
                                                        </button>
                                                    </div>
                                                );
                                            }

                                            if (isStudent && selectedStudent.status === 'active') {
                                                return (
                                                    <div className="px-5 pt-4">
                                                        <PromoteUserButton
                                                            student={{ ...selectedStudent, name: modalDisplayName }}
                                                            targetRole="Student Leader"
                                                            onConfirm={(payload) => handlePromote(selectedStudent, payload)}
                                                            isProcessing={isProcessing}
                                                            className="w-full rounded-xl bg-[#F2C21A] px-4 py-3 text-sm font-bold text-black transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-50"
                                                        >
                                                            Promote to SL
                                                        </PromoteUserButton>
                                                    </div>
                                                );
                                            }

                                            return null;
                                        })()}
                                    </aside>

                                    {/* Right Student Information Card */}
                                    <section className="min-w-0 rounded-2xl border border-white/10 bg-[#0B0B0B] py-6 sm:py-8 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
                                        <div className="border-b border-white/10 px-5 pb-4 sm:px-8">
                                            <h1
                                                id="student-profile-modal-title"
                                                className="pr-10 text-xl font-extrabold text-white sm:text-2xl"
                                            >
                                                Student Information
                                            </h1>
                                        </div>

                                        <div className="space-y-6 px-5 pt-6 sm:px-8">
                                            {/* School Information & Contact Details */}
                                            <div className="grid gap-6 md:grid-cols-2">
                                                <div className="space-y-3">
                                                    <h3 className="text-base font-bold text-[#F2C21A]">
                                                        School Information
                                                    </h3>
                                                    <div className="space-y-2.5">
                                                        <ProfileDetailCard label="School" value={selectedStudent.university || '—'} />
                                                        <ProfileDetailCard label="Year Level" value={selectedStudent.year_level || '—'} />
                                                        <ProfileDetailCard label="Course" value={selectedStudent.course || '—'} />
                                                    </div>
                                                </div>

                                                <div className="space-y-3">
                                                    <h3 className="text-base font-bold text-[#F2C21A]">
                                                        Contact Details
                                                    </h3>
                                                    <div className="space-y-2.5">
                                                        <ProfileDetailCard label="Email" value={selectedStudent.email || '—'} />
                                                        <ProfileDetailCard label="Phone" value={selectedStudent.contact_number || '—'} />
                                                        <ProfileDetailCard label="Student ID" value={selectedStudent.studentId || '—'} />
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Verification Details */}
                                            <div className="border-t border-white/10 pt-5">
                                                <h3 className="text-base font-bold text-[#F2C21A]">
                                                    Verification Details
                                                </h3>
                                                <div className="mt-3 grid grid-cols-2 gap-3 xl:grid-cols-4">
                                                    <ProfileDetailCard
                                                        label="Joined"
                                                        value={formatShortDate(selectedStudent.created_at)}
                                                    />
                                                    <ProfileDetailCard
                                                        label="Verified by"
                                                        value={
                                                            selectedStudent.status === 'active'
                                                                ? scope.role || 'Verified'
                                                                : isPendingOrRenewal
                                                                  ? 'Awaiting review'
                                                                  : '—'
                                                        }
                                                    />
                                                    <ProfileDetailCard
                                                        label="Verified on"
                                                        value={formatShortDate(verifiedTimestamp)}
                                                    />
                                                    <ProfileDetailCard
                                                        label="Validity"
                                                        value={computeValidityDate(verifiedTimestamp)}
                                                    />
                                                </div>
                                            </div>

                                            {/* View Attachment Button */}
                                            <button
                                                type="button"
                                                onClick={() => setIsAttachmentOpen(true)}
                                                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#F2C21A]/80 bg-transparent px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#F2C21A]/10"
                                            >
                                                <FileText className="h-4 w-4 text-[#F2C21A]" />
                                                View Attachment
                                            </button>

                                            {/* Action Buttons: Verify | Renew | Block User */}
                                            <div className="grid gap-3 sm:grid-cols-3">
                                                <button
                                                    type="button"
                                                    onClick={() => handleApprove(selectedStudent)}
                                                    disabled={isProcessing || !isPendingOrRenewal}
                                                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-500/80 bg-emerald-600/35 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-600/50 disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    {isProcessing ? (
                                                        <LoaderCircle className="h-4 w-4 animate-spin" />
                                                    ) : null}
                                                    {selectedStudent.status === 'active' ? 'Verified' : 'Verify'}
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => handleRenew(selectedStudent)}
                                                    disabled={isProcessing || selectedStudent.status === 'renewal-required'}
                                                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F2C21A]/75 bg-[#F2C21A]/25 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#F2C21A]/40 disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    Renew
                                                </button>

                                                <button
                                                    type="button"
                                                    onClick={() => setShowBlockModal(true)}
                                                    disabled={isProcessing || selectedStudent.status === 'blocked'}
                                                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-red-500 bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    {selectedStudent.status === 'blocked' ? 'Blocked' : 'Block User'}
                                                </button>
                                            </div>

                                            {isPendingOrRenewal && (
                                                <div className="flex justify-end">
                                                    <button
                                                        type="button"
                                                        onClick={() => setShowRejectModal(true)}
                                                        disabled={isProcessing}
                                                        className="text-xs font-semibold text-red-400 underline-offset-4 hover:text-red-300 hover:underline disabled:opacity-50"
                                                    >
                                                        Reject Application with Checklist
                                                    </button>
                                                </div>
                                            )}
                                        </div>
                                    </section>
                                </div>

                                <AttachmentPreviewModal
                                    isOpen={isAttachmentOpen}
                                    onClose={() => setIsAttachmentOpen(false)}
                                    student={{
                                        ...selectedStudent,
                                        campus: selectedStudent.university,
                                        yearLevel: selectedStudent.year_level,
                                    }}
                                />
                            </div>
                        );
                    })(),
                    document.body
                )}

            {/* DEMOTE FROM SL CONFIRMATION MODAL */}
            {showDemoteModal &&
                selectedStudent &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
                        role="dialog"
                        aria-modal="true"
                        onMouseDown={(e) => {
                            if (e.target === e.currentTarget && !isProcessing) setShowDemoteModal(false);
                        }}
                    >
                        <div className="relative w-full max-w-[400px] overflow-hidden rounded-2xl border border-white/10 bg-[#121212] p-6 shadow-2xl">
                            <button
                                type="button"
                                onClick={() => setShowDemoteModal(false)}
                                disabled={isProcessing}
                                aria-label="Close"
                                className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center rounded-lg text-gray-400 transition hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" />
                            </button>

                            <div className="space-y-4">
                                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-red-500/20 bg-red-500/15 text-red-400">
                                    <AlertTriangle className="h-6 w-6" />
                                </div>

                                <div className="space-y-1.5">
                                    <h3 className="text-xl font-bold text-white">Demote User</h3>
                                    <p className="text-sm leading-5 text-gray-300">
                                        Are you sure you want to demote{' '}
                                        <span className="font-bold text-white">{selectedStudent.name}</span> from{' '}
                                        <span className="font-bold text-red-400">Student Leader</span> back to{' '}
                                        <span className="font-bold text-white">Student</span>?
                                    </p>
                                </div>
                            </div>

                            <div className="mt-7 grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setShowDemoteModal(false)}
                                    disabled={isProcessing}
                                    className="inline-flex h-11 items-center justify-center rounded-lg border border-white/15 bg-white/5 px-4 text-sm font-semibold text-gray-200 transition hover:bg-white/10"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDemote}
                                    disabled={isProcessing}
                                    className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-red-600 px-4 text-sm font-bold text-white transition hover:bg-red-500 disabled:opacity-50"
                                >
                                    {isProcessing && <LoaderCircle className="h-4 w-4 animate-spin" />}
                                    Confirm Demote
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}

            {/* BLOCK USER CONFIRMATION MODAL */}
            {showBlockModal &&
                selectedStudent &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
                        role="dialog"
                        aria-modal="true"
                    >
                        <form
                            onSubmit={handleConfirmBlock}
                            className="w-full max-w-md rounded-2xl border border-red-500/30 bg-[#121216] p-5 shadow-2xl sm:p-6"
                        >
                            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                                <div className="flex items-center gap-2 text-red-400">
                                    <AlertTriangle className="h-5 w-5" />
                                    <h3 className="text-base font-bold text-white">Block User</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowBlockModal(false)}
                                    className="rounded-lg p-1 text-gray-400 hover:text-white"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <p className="mb-3 text-xs text-gray-400">
                                Are you sure you want to block{' '}
                                <strong className="text-white">{selectedStudent.name}</strong>? They will not be able to log in until unblocked.
                            </p>

                            <div className="mb-5">
                                <label className="mb-1.5 block text-xs font-bold uppercase text-gray-300">
                                    Reason (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    value={blockReason}
                                    onChange={(e) => setBlockReason(e.target.value)}
                                    placeholder="State the reason for blocking this account..."
                                    className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] p-3 text-xs text-white placeholder:text-gray-500 focus:border-red-400/60 focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowBlockModal(false)}
                                    disabled={isProcessing}
                                    className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-gray-300 hover:bg-white/10"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isProcessing}
                                    className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-xs font-bold text-white hover:bg-red-500 disabled:opacity-50"
                                >
                                    {isProcessing && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />}
                                    Confirm Block
                                </button>
                            </div>
                        </form>
                    </div>,
                    document.body
                )}

            {/* REJECTION REASON MODAL */}
            {showRejectModal &&
                selectedStudent &&
                typeof document !== 'undefined' &&
                createPortal(
                    <div
                        className="fixed inset-0 z-[110] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
                        role="dialog"
                        aria-modal="true"
                    >
                        <form
                            onSubmit={handleConfirmReject}
                            className="w-full max-w-lg rounded-2xl border border-red-500/30 bg-[#121216] p-5 shadow-2xl sm:p-6"
                        >
                            <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
                                <div className="flex items-center gap-2 text-red-400">
                                    <AlertTriangle className="h-5 w-5" />
                                    <h3 className="text-base font-bold text-white">Reject Application</h3>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowRejectModal(false)}
                                    className="rounded-lg p-1 text-gray-400 hover:text-white"
                                >
                                    <X className="h-4 w-4" />
                                </button>
                            </div>

                            <p className="mb-3 text-xs text-gray-400">
                                Select deficiencies or enter a clear reason for rejecting{' '}
                                <strong className="text-white">{selectedStudent.name}</strong>:
                            </p>

                            <div className="mb-4 space-y-1.5">
                                {COMMON_REJECTION_REASONS.map((reason) => {
                                    const checked = rejectionChecklist.includes(reason);
                                    return (
                                        <button
                                            key={reason}
                                            type="button"
                                            onClick={() => toggleRejectionCheck(reason)}
                                            className={`flex w-full items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-xs transition ${
                                                checked
                                                    ? 'border-red-500/40 bg-red-500/15 text-red-200'
                                                    : 'border-white/10 bg-white/[0.02] text-gray-300 hover:bg-white/[0.05]'
                                            }`}
                                        >
                                            {checked ? (
                                                <CheckSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                                            ) : (
                                                <Square className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gray-500" />
                                            )}
                                            <span>{reason}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="mb-5">
                                <label className="mb-1.5 block text-xs font-bold uppercase text-gray-300">
                                    Rejection Remarks <span className="text-red-400">*</span>
                                </label>
                                <textarea
                                    required
                                    rows={3}
                                    value={rejectionReason}
                                    onChange={(e) => setRejectionReason(e.target.value)}
                                    placeholder="Explain what the student needs to fix before reapplying..."
                                    className="w-full rounded-xl border border-white/10 bg-[#0b0b0e] p-3 text-xs text-white placeholder:text-gray-500 focus:border-red-400/60 focus:outline-none"
                                />
                            </div>

                            <div className="flex justify-end gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => setShowRejectModal(false)}
                                    disabled={isProcessing}
                                    className="min-h-[40px] rounded-xl border border-white/10 bg-white/[0.04] px-4 text-xs font-bold text-gray-300 hover:bg-white/10"
                                >
                                    Back
                                </button>
                                <button
                                    type="submit"
                                    disabled={isProcessing}
                                    className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-red-500 px-5 text-xs font-bold text-white transition hover:bg-red-400 disabled:opacity-50"
                                >
                                    {isProcessing ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                                    Confirm Rejection
                                </button>
                            </div>
                        </form>
                    </div>,
                    document.body
                )}
        </MainLayout>
    );
}
