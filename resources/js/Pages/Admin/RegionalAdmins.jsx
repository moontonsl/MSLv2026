import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import {
    ShieldCheck, UserRound, Building2, MapPin, Search,
    Mail, CalendarDays, ArrowUp, ArrowDown, Eye, Phone,
    ExternalLink, X, Shield, Gamepad2, CheckCircle2, AlertTriangle,
    Users, Award, ChevronDown, Check, LoaderCircle, Globe, Crown,
    UserPlus, Sparkles, FileText, CheckCircle, Plus, Trash2, Lock
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

const ACCENT = '#FBBF24';

const REGIONAL_DESIGNATIONS = [
    'Regional Director',
    'Regional Operations Lead',
    'Regional Tournament Officer',
    'Regional Esports & Community Head',
    'Regional Logistics Coordinator',
];

const PHILIPPINE_REGIONS = [
    'NCR',
    'Region I',
    'Region II',
    'Region III',
    'Region IV-A',
    'Region IV-B',
    'Region V',
    'Region VI',
    'Region VII',
    'Region VIII',
    'Region IX',
    'Region X',
    'Region XI',
    'Region XII',
    'CARAGA',
    'CAR',
    'BARMM',
];

const LEGACY_REGION_ID_MAP = {
    '1': 'NCR',
    '2': 'Region IV-A',
    '3': 'Region III',
    '4': 'Region VI',
    '5': 'Region I',
    '6': 'Region II',
    '7': 'Region V',
    '8': 'Region VII',
    '9': 'Region VIII',
    '10': 'Region IX',
    '11': 'Region X',
    '12': 'Region XI',
    '13': 'Region XII',
    '14': 'CAR',
    '15': 'BARMM',
    '16': 'CARAGA',
    '17': 'Region IV-B',
};

function normalizeRegionName(value) {
    const trimmed = String(value ?? '').trim();
    if (!trimmed) return '';
    const unpadded = trimmed.replace(/^0+/, '');
    if (/^\d+$/.test(trimmed) && LEGACY_REGION_ID_MAP[unpadded]) {
        return LEGACY_REGION_ID_MAP[unpadded];
    }
    const lower = trimmed.toLowerCase();
    if (lower.includes('caraga')) return 'CARAGA';
    if (lower.includes('zamboanga')) return 'Region IX';
    if (lower.includes('calabarzon')) return 'Region IV-A';
    if (lower.includes('mimaropa')) return 'Region IV-B';
    if (lower.includes('barmm') || lower.includes('bangsamoro')) return 'BARMM';
    if (lower.includes('cordillera')) return 'CAR';
    if (lower.includes('national capital') || lower.includes('metro manila')) return 'NCR';
    const canonical = PHILIPPINE_REGIONS.find((r) => r.toLowerCase() === lower);
    return canonical || trimmed;
}

function formatDate(value) {
    if (!value) return '—';
    return new Date(value).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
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

export default function RegionalAdmins({
    regionalAdmins,
    filters = {},
    stats = {},
    regionsList = [],
    errors: propErrors = {},
}) {
    const { errors: pageErrors = {} } = usePage().props;
    const serverErrors = { ...pageErrors, ...propErrors };

    const [search, setSearch] = useState(filters.search ?? '');
    const [selectedRegion, setSelectedRegion] = useState(filters.region ?? '');

    // Modals
    const [inspectAdmin, setInspectAdmin] = useState(null);
    const [promoteTarget, setPromoteTarget] = useState(null);
    const [demoteTarget, setDemoteTarget] = useState(null);

    // Search Student Modal States
    const [isSearchStudentModalOpen, setIsSearchStudentModalOpen] = useState(false);
    const [studentSearchQuery, setStudentSearchQuery] = useState('');
    const [studentSearchResults, setStudentSearchResults] = useState([]);
    const [isSearchingStudents, setIsSearchingStudents] = useState(false);
    const [hasSearchedStudents, setHasSearchedStudents] = useState(false);

    // Manage Schools Modal States
    const [manageSchoolsAdmin, setManageSchoolsAdmin] = useState(null);
    const [manageRegions, setManageRegions] = useState([]);
    const [assignedSchoolsList, setAssignedSchoolsList] = useState([]);
    const [schoolSearchQuery, setSchoolSearchQuery] = useState('');
    const [schoolSearchResults, setSchoolSearchResults] = useState([]);
    const [isSearchingSchools, setIsSearchingSchools] = useState(false);
    const [isSavingSchools, setIsSavingSchools] = useState(false);
    const [manageSchoolsError, setManageSchoolsError] = useState('');
    const manageSearchTimeoutRef = useRef(null);
    const manageSearchSeqRef = useRef(0);

    // Form states for promotion
    const [assignedRegion, setAssignedRegion] = useState('');
    const [assignedDesignation, setAssignedDesignation] = useState(REGIONAL_DESIGNATIONS[0]);
    const [assignedCampus, setAssignedCampus] = useState('');
    const [promoteAssignedSchools, setPromoteAssignedSchools] = useState([]);
    const [promoteSchoolSearchQuery, setPromoteSchoolSearchQuery] = useState('');
    const [promoteSchoolResults, setPromoteSchoolResults] = useState([]);
    const [isSearchingPromoteSchools, setIsSearchingPromoteSchools] = useState(false);
    const [promoteSchoolsError, setPromoteSchoolsError] = useState('');
    const promoteSearchTimeoutRef = useRef(null);
    const promoteSearchSeqRef = useRef(0);

    const [demoteTargetRole, setDemoteTargetRole] = useState('Student');
    const [isSubmitting, setIsSubmitting] = useState(false);

    useEffect(() => {
        if (inspectAdmin || promoteTarget || demoteTarget || isSearchStudentModalOpen || manageSchoolsAdmin) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [inspectAdmin, promoteTarget, demoteTarget, isSearchStudentModalOpen, manageSchoolsAdmin]);

    useEffect(() => {
        return () => {
            if (manageSearchTimeoutRef.current) clearTimeout(manageSearchTimeoutRef.current);
            if (promoteSearchTimeoutRef.current) clearTimeout(promoteSearchTimeoutRef.current);
        };
    }, []);

    useEffect(() => {
        if (manageSchoolsAdmin && serverErrors?.school_ids) {
            setManageSchoolsError(serverErrors.school_ids);
        }
    }, [serverErrors?.school_ids]);

    useEffect(() => {
        if (promoteTarget && (serverErrors?.school_ids || serverErrors?.region)) {
            setPromoteSchoolsError(serverErrors.school_ids || serverErrors.region);
        }
    }, [serverErrors?.school_ids, serverErrors?.region]);

    const adminItems = regionalAdmins?.data ?? [];

    const handleSearchSubmit = (e) => {
        e.preventDefault();
        router.get(route('admin.regional-admin-management'), {
            search: search || undefined,
            region: selectedRegion || undefined,
        }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleRegionFilter = (newRegion) => {
        setSelectedRegion(newRegion);
        router.get(route('admin.regional-admin-management'), {
            search: search || undefined,
            region: newRegion || undefined,
        }, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    const handleClearFilters = () => {
        setSearch('');
        setSelectedRegion('');
        router.get(route('admin.regional-admin-management'), {}, {
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    };

    // Live student search handler
    const handleSearchStudents = async (e) => {
        if (e) e.preventDefault();
        const q = studentSearchQuery.trim();
        if (!q) return;

        setIsSearchingStudents(true);
        setHasSearchedStudents(true);
        try {
            const res = await axios.get(route('admin.regional-admins.search-students'), {
                params: { q },
            });
            setStudentSearchResults(res.data || []);
        } catch (err) {
            console.error('Failed to search students:', err);
            setStudentSearchResults([]);
        } finally {
            setIsSearchingStudents(false);
        }
    };

    const fetchPromoteSchools = async (q, region) => {
        const lockedRegion = (region || '').trim();
        if (!lockedRegion) {
            setPromoteSchoolResults([]);
            setIsSearchingPromoteSchools(false);
            return;
        }

        const seq = ++promoteSearchSeqRef.current;
        setIsSearchingPromoteSchools(true);
        try {
            const res = await axios.get(route('schools.search.college'), {
                params: {
                    q: q.trim(),
                    region: lockedRegion,
                    exclude_assigned_ra: 1,
                },
            });
            if (seq !== promoteSearchSeqRef.current) return;
            const rawList = Array.isArray(res.data) ? res.data : [];
            setPromoteSchoolResults(
                rawList.filter((school) => school.region === lockedRegion)
            );
        } catch (err) {
            if (seq !== promoteSearchSeqRef.current) return;
            console.error('Failed to search schools for promotion:', err);
            setPromoteSchoolResults([]);
        } finally {
            if (seq === promoteSearchSeqRef.current) {
                setIsSearchingPromoteSchools(false);
            }
        }
    };

    const openPromoteModal = (user) => {
        if (promoteSearchTimeoutRef.current) clearTimeout(promoteSearchTimeoutRef.current);
        setPromoteTarget(user);
        setAssignedCampus(user.university || '');
        const validDesignation = REGIONAL_DESIGNATIONS.includes(user.division)
            ? user.division
            : REGIONAL_DESIGNATIONS[0];
        setAssignedDesignation(validDesignation);

        const initialRegion = normalizeRegionName(user.region);
        setAssignedRegion(initialRegion);
        setPromoteAssignedSchools([]);
        setPromoteSchoolSearchQuery('');
        setPromoteSchoolsError('');

        if (initialRegion) {
            fetchPromoteSchools('', initialRegion);
        } else {
            promoteSearchSeqRef.current += 1;
            setPromoteSchoolResults([]);
            setIsSearchingPromoteSchools(false);
        }
    };

    const handlePromoteRegionChange = (newRegion) => {
        const trimmedRegion = (newRegion || '').trim();
        setAssignedRegion(trimmedRegion);
        setPromoteSchoolsError('');
        if (promoteSearchTimeoutRef.current) clearTimeout(promoteSearchTimeoutRef.current);

        // Remove any selected schools that do not belong to the newly selected region
        setPromoteAssignedSchools((prev) =>
            trimmedRegion ? prev.filter((school) => school.region === trimmedRegion) : []
        );
        setPromoteSchoolSearchQuery('');

        if (!trimmedRegion) {
            promoteSearchSeqRef.current += 1;
            setPromoteSchoolResults([]);
            setIsSearchingPromoteSchools(false);
            return;
        }

        fetchPromoteSchools('', trimmedRegion);
    };

    const handlePromoteSchoolSearchInput = (value) => {
        setPromoteSchoolSearchQuery(value);
        if (promoteSearchTimeoutRef.current) clearTimeout(promoteSearchTimeoutRef.current);

        const lockedRegion = (assignedRegion || '').trim();
        if (!lockedRegion) {
            setPromoteSchoolResults([]);
            setIsSearchingPromoteSchools(false);
            return;
        }

        const trimmed = value.trim();
        if (trimmed.length === 0) {
            fetchPromoteSchools('', lockedRegion);
            return;
        }

        setIsSearchingPromoteSchools(true);
        const seqSnapshot = promoteSearchSeqRef.current;
        promoteSearchTimeoutRef.current = setTimeout(() => {
            if (seqSnapshot !== promoteSearchSeqRef.current) return;
            fetchPromoteSchools(trimmed, lockedRegion);
        }, 250);
    };

    const handleAddPromoteSchool = (school) => {
        const lockedRegion = (assignedRegion || '').trim();
        if (!lockedRegion || school.region !== lockedRegion) {
            setPromoteSchoolsError(
                lockedRegion
                    ? `Only ${lockedRegion} schools can be assigned to a ${lockedRegion} Regional Admin.`
                    : 'Please select a regional jurisdiction first before assigning schools.'
            );
            return;
        }
        if (promoteAssignedSchools.some((s) => s.id === school.id)) return;
        setPromoteSchoolsError('');
        setPromoteAssignedSchools((prev) => [
            ...prev,
            {
                id: school.id,
                name: school.name,
                acronym: school.acronym,
                region: school.region,
                island: school.island,
            },
        ]);
    };

    const handleRemovePromoteSchool = (schoolId) => {
        setPromoteSchoolsError('');
        setPromoteAssignedSchools((prev) => prev.filter((s) => s.id !== schoolId));
    };

    const openDemoteModal = (user) => {
        setDemoteTarget(user);
        setDemoteTargetRole(user.user_type === 'Student Leader' ? 'Student Leader' : 'Student');
    };

    const handlePromoteSubmit = (e) => {
        e.preventDefault();
        if (!promoteTarget || isSubmitting || !assignedRegion) return;

        setIsSubmitting(true);
        setPromoteSchoolsError('');
        router.post(route('admin.users.promote-regional-admin', promoteTarget.id), {
            region: assignedRegion,
            division: assignedDesignation,
            university: assignedCampus,
            school_ids: promoteAssignedSchools.map((s) => s.id),
        }, {
            preserveScroll: true,
            onSuccess: () => {
                setPromoteTarget(null);
                setIsSearchStudentModalOpen(false);
                setInspectAdmin(null);
                setPromoteSchoolsError('');
            },
            onError: (errs) => {
                if (errs?.school_ids || errs?.region) {
                    setPromoteSchoolsError(errs.school_ids || errs.region);
                }
            },
            onFinish: () => {
                setIsSubmitting(false);
            },
        });
    };

    const handleDemoteSubmit = () => {
        if (!demoteTarget || isSubmitting) return;

        setIsSubmitting(true);
        router.post(route('admin.users.demote-regional-admin', demoteTarget.id), {
            target_role: demoteTargetRole,
        }, {
            preserveScroll: true,
            onFinish: () => {
                setIsSubmitting(false);
                setDemoteTarget(null);
            },
        });
    };

    const getUserRegions = (u) => {
        if (Array.isArray(u?.assigned_regions) && u.assigned_regions.length > 0) {
            return Array.from(
                new Set(u.assigned_regions.map((r) => normalizeRegionName(r)).filter(Boolean))
            );
        }
        const normalized = normalizeRegionName(u?.region);
        return normalized ? [normalized] : [];
    };

    // Manage Schools Handlers
    const fetchManageSchools = async (q, regionsInput, adminId = null) => {
        const regionsArr = Array.isArray(regionsInput)
            ? regionsInput.map((r) => String(r).trim()).filter(Boolean)
            : (regionsInput || '').trim()
              ? [(regionsInput || '').trim()]
              : [];
        const seq = ++manageSearchSeqRef.current;
        setIsSearchingSchools(true);
        try {
            const res = await axios.get(route('schools.search.college'), {
                params: {
                    q: q.trim(),
                    regions: regionsArr.join(','),
                    exclude_assigned_ra: 1,
                    for_admin_id: adminId || manageSchoolsAdmin?.id || undefined,
                },
            });
            if (seq !== manageSearchSeqRef.current) return;
            const rawList = Array.isArray(res.data) ? res.data : [];
            setSchoolSearchResults(
                rawList.filter((school) => regionsArr.length === 0 || regionsArr.includes(school.region))
            );
        } catch (err) {
            if (seq !== manageSearchSeqRef.current) return;
            console.error('Failed to search schools:', err);
            setSchoolSearchResults([]);
        } finally {
            if (seq === manageSearchSeqRef.current) {
                setIsSearchingSchools(false);
            }
        }
    };

    const openManageSchoolsModal = (admin) => {
        if (manageSearchTimeoutRef.current) clearTimeout(manageSearchTimeoutRef.current);
        const initialRegions = getUserRegions(admin);
        setManageSchoolsAdmin(admin);
        setManageRegions(initialRegions);
        setAssignedSchoolsList(admin.assigned_schools ? [...admin.assigned_schools] : []);
        setSchoolSearchQuery('');
        setSchoolSearchResults([]);
        setManageSchoolsError('');
        fetchManageSchools('', initialRegions, admin?.id || null);
    };

    const handleAddManageRegion = (regionToAdd) => {
        const trimmed = (regionToAdd || '').trim();
        if (!trimmed || manageRegions.includes(trimmed)) return;
        const nextRegions = [...manageRegions, trimmed];
        setManageRegions(nextRegions);
        setManageSchoolsError('');
        fetchManageSchools(schoolSearchQuery, nextRegions, manageSchoolsAdmin?.id || null);
    };

    const handleRemoveManageRegion = (regionToRemove) => {
        if (manageRegions.length <= 1) return;
        const nextRegions = manageRegions.filter((r) => r !== regionToRemove);
        setManageRegions(nextRegions);
        setAssignedSchoolsList((prev) => prev.filter((s) => !s.region || nextRegions.includes(s.region)));
        setManageSchoolsError('');
        fetchManageSchools(schoolSearchQuery, nextRegions, manageSchoolsAdmin?.id || null);
    };

    const handleSchoolSearchInput = (value) => {
        setSchoolSearchQuery(value);
        if (manageSearchTimeoutRef.current) clearTimeout(manageSearchTimeoutRef.current);

        const trimmed = value.trim();

        if (trimmed.length === 0) {
            fetchManageSchools('', manageRegions, manageSchoolsAdmin?.id || null);
            return;
        }

        setIsSearchingSchools(true);
        const seqSnapshot = manageSearchSeqRef.current;
        manageSearchTimeoutRef.current = setTimeout(() => {
            if (seqSnapshot !== manageSearchSeqRef.current) return;
            fetchManageSchools(trimmed, manageRegions, manageSchoolsAdmin?.id || null);
        }, 250);
    };

    const handleAddSchool = (school) => {
        if (manageRegions.length > 0 && !manageRegions.includes(school.region)) {
            setManageSchoolsError(
                `Only schools in (${manageRegions.join(', ')}) can be assigned to this Regional Admin.`
            );
            return;
        }
        if (assignedSchoolsList.some((s) => s.id === school.id)) return;
        setManageSchoolsError('');
        setAssignedSchoolsList((prev) => [
            ...prev,
            {
                id: school.id,
                name: school.name,
                acronym: school.acronym,
                region: school.region,
                island: school.island,
            },
        ]);
    };

    const handleRemoveSchool = (schoolId) => {
        setManageSchoolsError('');
        setAssignedSchoolsList((prev) => prev.filter((s) => s.id !== schoolId));
    };

    const handleSaveAssignedSchools = () => {
        if (!manageSchoolsAdmin || isSavingSchools) return;
        setIsSavingSchools(true);
        setManageSchoolsError('');
        router.post(
            route('admin.users.regional-admin-schools', manageSchoolsAdmin.id),
            {
                regions: manageRegions,
                school_ids: assignedSchoolsList.map((s) => s.id),
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setManageSchoolsAdmin(null);
                    setManageSchoolsError('');
                },
                onError: (errs) => {
                    if (errs?.school_ids || errs?.regions) {
                        setManageSchoolsError(errs.school_ids || errs.regions);
                    }
                },
                onFinish: () => {
                    setIsSavingSchools(false);
                },
            }
        );
    };

    // Combine canonical regions for filtering (never show raw numeric legacy IDs)
    const availableRegions = Array.from(new Set([
        ...PHILIPPINE_REGIONS,
        ...regionsList.map((r) => normalizeRegionName(r)),
        ...(promoteTarget?.region ? [normalizeRegionName(promoteTarget.region)] : []),
    ])).filter((r) => Boolean(r) && !/^\d+$/.test(r));

    const lockedManageRegion = manageRegions.join(', ');
    const visibleManageSchoolResults = schoolSearchResults.filter(
        (school) => manageRegions.length === 0 || manageRegions.includes(school.region)
    );

    const lockedPromoteRegion = (assignedRegion || '').trim();
    const visiblePromoteSchoolResults = promoteSchoolResults.filter(
        (school) => Boolean(lockedPromoteRegion) && school.region === lockedPromoteRegion
    );

    return (
        <AdminLayout activeNavId="regional-admins" showGlobalSearch>
            <Head title="Regional Admins | Command Center | MSL Philippines" />

            {/* Header Section */}
            <div className="mb-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                <div className="min-w-0">
                    <div className="flex items-center gap-3 min-w-0">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20 shadow-[0_0_15px_rgba(251,191,36,0.15)]">
                            <ShieldCheck className="h-5 w-5 shrink-0" />
                        </div>
                        <div className="min-w-0">
                            <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                                Regional Admins
                            </h1>
                            <p className="text-xs text-gray-400 mt-0.5">
                                Regional website controllers and esports operations directors across the Philippines.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Top Action Bar */}
                <div className="flex w-full flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto">
                    {/* Search Regional Admins Input */}
                    <form onSubmit={handleSearchSubmit} className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
                        <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-500" />
                            <input
                                type="search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search admin, region, IGN..."
                                className="min-h-[40px] w-full min-w-0 rounded-xl border border-white/10 bg-black/40 pl-9 pr-3 text-xs text-white placeholder:text-gray-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                            />
                        </div>
                        <button
                            type="submit"
                            className="min-h-[40px] shrink-0 rounded-xl border border-white/10 bg-white/5 px-3.5 text-xs font-semibold text-gray-300 transition-colors hover:bg-white/10 hover:text-white"
                        >
                            Filter
                        </button>
                    </form>

                    {/* Appoint Regional Admin Button */}
                    <button
                        type="button"
                        onClick={() => {
                            setStudentSearchQuery('');
                            setStudentSearchResults([]);
                            setHasSearchedStudents(false);
                            setIsSearchStudentModalOpen(true);
                        }}
                        className="min-h-[40px] w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-xs font-bold text-black transition-all hover:bg-amber-300 shadow-[0_0_20px_rgba(251,191,36,0.25)] hover:scale-[1.02]"
                    >
                        <UserPlus className="h-4 w-4 shrink-0" />
                        <span>Appoint Regional Admin</span>
                    </button>
                </div>
            </div>

            {/* Metric Summary Cards */}
            <div className="mb-6 grid grid-cols-1 min-[440px]:grid-cols-2 gap-3 xl:grid-cols-4 lg:gap-4">
                {/* Active Regional Admins */}
                <div className="rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/[0.08] to-transparent p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-amber-400">Regional Admins</span>
                        <ShieldCheck className="h-5 w-5 shrink-0 text-amber-400" />
                    </div>
                    <p className="mt-3 text-2xl font-black text-white sm:text-3xl">{stats.total_admins ?? 0}</p>
                    <p className="mt-1 text-xs text-gray-400">Territory controllers</p>
                </div>

                {/* Covered Regions */}
                <div className="rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-emerald-500/[0.08] to-transparent p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">Covered Hubs</span>
                        <MapPin className="h-5 w-5 shrink-0 text-emerald-400" />
                    </div>
                    <p className="mt-3 text-2xl font-black text-white sm:text-3xl">{stats.covered_regions ?? 0}</p>
                    <p className="mt-1 text-xs text-gray-400">Active regional territories</p>
                </div>

                {/* Covered Campuses */}
                <div className="rounded-2xl border border-blue-500/20 bg-gradient-to-br from-blue-500/[0.08] to-transparent p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-blue-400">Campuses</span>
                        <Building2 className="h-5 w-5 shrink-0 text-blue-400" />
                    </div>
                    <p className="mt-3 text-2xl font-black text-white sm:text-3xl">{stats.total_campuses ?? 0}</p>
                    <p className="mt-1 text-xs text-gray-400">Affiliated institutions</p>
                </div>

                {/* Verified Pool */}
                <div className="rounded-2xl border border-purple-500/20 bg-gradient-to-br from-purple-500/[0.08] to-transparent p-4 sm:p-5">
                    <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-purple-400">Verified Pool</span>
                        <Users className="h-5 w-5 shrink-0 text-purple-400" />
                    </div>
                    <p className="mt-3 text-2xl font-black text-white sm:text-3xl">{stats.total_eligible ?? 0}</p>
                    <p className="mt-1 text-xs text-gray-400">Active students & leaders</p>
                </div>
            </div>

            {/* Filter Controls Row */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-gray-400 uppercase tracking-wider">
                        Active Appointees ({regionalAdmins?.total ?? adminItems.length})
                    </span>
                    {(search || selectedRegion) && (
                        <button
                            type="button"
                            onClick={handleClearFilters}
                            className="min-h-[40px] rounded-lg border border-white/10 px-3 py-1.5 text-[11px] font-medium text-amber-400 hover:bg-white/5"
                        >
                            Reset Filter
                        </button>
                    )}
                </div>

                {/* Region Filter */}
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-gray-400 font-medium">Jurisdiction:</span>
                    <select
                        value={selectedRegion}
                        onChange={(e) => handleRegionFilter(e.target.value)}
                        className="min-h-[40px] rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs font-semibold text-white focus:border-amber-400/50 focus:outline-none"
                    >
                        <option value="">All Regions</option>
                        {availableRegions.map((reg) => (
                            <option key={reg} value={reg}>
                                {reg}
                            </option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Table Container */}
            <div className="rounded-2xl border border-white/10 bg-black/40 backdrop-blur-xl overflow-hidden shadow-2xl">
                {adminItems.length === 0 ? (
                    <div className="p-6 sm:p-12 text-center">
                        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/5 text-gray-500">
                            <ShieldCheck className="h-6 w-6" />
                        </div>
                        <h3 className="mt-4 text-base font-bold text-white">
                            No Regional Admins Found
                        </h3>
                        <p className="mt-1 text-xs text-gray-400 max-w-sm mx-auto">
                            No regional website controllers matched your filter criteria. Click "Appoint Regional Admin" to search and assign a student.
                        </p>
                        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                            {(search || selectedRegion) && (
                                <button
                                    type="button"
                                    onClick={handleClearFilters}
                                    className="min-h-[40px] rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-bold text-gray-300 hover:bg-white/10"
                                >
                                    Clear Filters
                                </button>
                            )}
                            <button
                                type="button"
                                onClick={() => {
                                    setStudentSearchQuery('');
                                    setStudentSearchResults([]);
                                    setHasSearchedStudents(false);
                                    setIsSearchStudentModalOpen(true);
                                }}
                                className="min-h-[40px] rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-black hover:bg-amber-300 inline-flex items-center justify-center gap-1.5"
                            >
                                <UserPlus className="h-3.5 w-3.5 shrink-0" />
                                <span>Appoint Regional Admin</span>
                            </button>
                        </div>
                    </div>
                ) : (
                    <>
                        {/* Mobile / Tablet Card List (< 1280px) */}
                        <div className="divide-y divide-white/10 xl:hidden">
                            {adminItems.map((user) => {
                                const assignedCount = user.assigned_schools?.length ?? 0;
                                return (
                                    <div
                                        key={user.id}
                                        className="p-4 sm:p-5 space-y-3.5 transition-colors hover:bg-white/[0.02]"
                                    >
                                        {/* Top Row: Profile + Jurisdiction */}
                                        <div className="flex flex-wrap items-start justify-between gap-3">
                                            <div className="flex items-center gap-3 min-w-0 flex-1">
                                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 font-bold text-white uppercase">
                                                    {user.name?.charAt(0) || 'U'}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-bold text-sm text-white break-words">
                                                            {user.name || 'Unnamed User'}
                                                        </span>
                                                        <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-amber-400">
                                                            RA
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center gap-1.5 text-xs text-gray-400 mt-0.5 min-w-0">
                                                        <Mail className="h-3 w-3 shrink-0 text-gray-500" />
                                                        <span className="truncate">{user.email || '—'}</span>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="flex flex-wrap justify-end gap-1 shrink-0 max-w-[55%]">
                                                {getUserRegions(user).length > 0 ? (
                                                    getUserRegions(user).map((reg) => (
                                                        <span
                                                            key={reg}
                                                            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-400"
                                                        >
                                                            <MapPin className="h-3 w-3 shrink-0" />
                                                            <span>{reg}</span>
                                                        </span>
                                                    ))
                                                ) : (
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-400">
                                                        <MapPin className="h-3 w-3 shrink-0" />
                                                        <span>Unassigned</span>
                                                    </span>
                                                )}
                                            </div>
                                        </div>

                                        {/* Info Grid: Designation, Base Campus, MLBB Identity */}
                                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-xl border border-white/5 bg-white/[0.02] p-3 text-xs">
                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                                                    Designation
                                                </span>
                                                <div className="mt-0.5 flex items-center gap-1.5 font-bold text-amber-300">
                                                    <Shield className="h-3 w-3 shrink-0 text-amber-400" />
                                                    <span className="break-words">{user.division || 'Regional Director'}</span>
                                                </div>
                                                <p className="text-[11px] text-gray-500 mt-0.5">
                                                    Appointed {timeAgo(user.updated_at)}
                                                </p>
                                            </div>

                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                                                    Base Campus
                                                </span>
                                                <div className="mt-0.5 flex items-start gap-1.5 font-medium text-gray-200">
                                                    <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-400 mt-0.5" />
                                                    <span className="break-words">
                                                        {user.university || 'Unassigned Campus'}
                                                    </span>
                                                </div>
                                                {user.course && (
                                                    <span className="block text-[11px] text-gray-400 mt-0.5 break-words">
                                                        {user.course} {user.year_level ? `• ${user.year_level}` : ''}
                                                    </span>
                                                )}
                                            </div>

                                            <div className="min-w-0">
                                                <span className="text-[10px] font-bold uppercase tracking-wider text-gray-500 block">
                                                    MLBB Identity
                                                </span>
                                                <div className="mt-0.5 flex items-center gap-1.5 font-bold text-white">
                                                    <Gamepad2 className="h-3.5 w-3.5 shrink-0 text-purple-400" />
                                                    <span className="break-words">{user.ml_ign || '—'}</span>
                                                </div>
                                                <div className="text-[11px] text-gray-400 font-mono mt-0.5 break-all">
                                                    ID: {user.ml_id || '—'} {user.ml_server ? `(${user.ml_server})` : ''}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Assigned Schools & Actions Row */}
                                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
                                            <div className="min-w-0 space-y-1">
                                                <button
                                                    type="button"
                                                    onClick={() => openManageSchoolsModal(user)}
                                                    className={`group/btn inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold transition-all ${
                                                        assignedCount > 0
                                                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/20'
                                                            : 'border-white/10 bg-white/5 text-gray-400 hover:border-amber-400/40 hover:text-amber-400'
                                                    }`}
                                                >
                                                    <Building2 className="h-3 w-3 shrink-0" />
                                                    <span>
                                                        {assignedCount > 0
                                                            ? `${assignedCount} Campus${assignedCount > 1 ? 'es' : ''}`
                                                            : 'Assign Schools'}
                                                    </span>
                                                    <Plus className="h-3 w-3 shrink-0 ml-0.5 opacity-70" />
                                                </button>

                                                {user.assigned_schools && user.assigned_schools.length > 0 && (
                                                    <div className="text-[11px] text-gray-400 leading-tight break-words">
                                                        <span className="text-gray-300 font-medium">
                                                            {user.assigned_schools.slice(0, 2).map(s => s.acronym || s.name).join(', ')}
                                                        </span>
                                                        {user.assigned_schools.length > 2 && (
                                                            <span className="text-amber-400 font-bold ml-1">
                                                                +{user.assigned_schools.length - 2} more
                                                            </span>
                                                        )}
                                                    </div>
                                                )}
                                            </div>

                                            <div className="flex flex-wrap items-center gap-2">
                                                <button
                                                    type="button"
                                                    onClick={() => openManageSchoolsModal(user)}
                                                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-bold text-amber-400 hover:bg-amber-400 hover:text-black transition-all"
                                                    title="Manage Assigned Schools"
                                                >
                                                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                                                    <span>Schools</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => setInspectAdmin(user)}
                                                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
                                                    title="View Details"
                                                >
                                                    <Eye className="h-3.5 w-3.5 shrink-0" />
                                                    <span>Details</span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => openDemoteModal(user)}
                                                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-3 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                                                    title="Revoke Regional Admin"
                                                >
                                                    <ArrowDown className="h-3.5 w-3.5 shrink-0" />
                                                    <span>Demote</span>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {/* Desktop Table (1280px+) */}
                        <div className="hidden xl:block overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="border-b border-white/10 bg-white/[0.02] text-[11px] font-bold uppercase tracking-wider text-gray-400">
                                        <th className="px-5 py-4">Admin Profile</th>
                                        <th className="px-5 py-4">Assigned Schools</th>
                                        <th className="px-5 py-4">Jurisdiction</th>
                                        <th className="px-5 py-4">Designation & Role</th>
                                        <th className="px-5 py-4">Base Campus</th>
                                        <th className="px-5 py-4">MLBB Identity</th>
                                        <th className="px-5 py-4 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-xs text-gray-300">
                                    {adminItems.map((user) => {
                                        const assignedCount = user.assigned_schools?.length ?? 0;
                                        return (
                                            <tr
                                                key={user.id}
                                                className="transition-colors hover:bg-white/[0.02] group"
                                            >
                                                {/* Profile */}
                                                <td className="px-5 py-4">
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 font-bold text-white uppercase group-hover:border-amber-400/30 group-hover:bg-amber-400/10 transition-colors">
                                                            {user.name?.charAt(0) || 'U'}
                                                        </div>
                                                        <div className="min-w-0">
                                                            <div className="flex items-center gap-2">
                                                                <span className="font-bold text-white group-hover:text-amber-400 transition-colors">
                                                                    {user.name || 'Unnamed User'}
                                                                </span>
                                                                <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-amber-400">
                                                                    RA
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-1.5 text-gray-400 mt-0.5">
                                                                <Mail className="h-3 w-3 shrink-0 text-gray-500" />
                                                                <span>{user.email || '—'}</span>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Assigned Schools */}
                                                <td className="px-5 py-4">
                                                    <div className="space-y-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openManageSchoolsModal(user)}
                                                            className={`group/btn inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold transition-all hover:scale-105 ${
                                                                assignedCount > 0
                                                                    ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400 hover:border-emerald-500/50 hover:bg-emerald-500/20'
                                                                    : 'border-white/10 bg-white/5 text-gray-400 hover:border-amber-400/40 hover:text-amber-400'
                                                            }`}
                                                            title="Click to manage assigned campuses & schools"
                                                        >
                                                            <Building2 className="h-3 w-3 shrink-0" />
                                                            <span>
                                                                {assignedCount > 0
                                                                    ? `${assignedCount} Campus${assignedCount > 1 ? 'es' : ''}`
                                                                    : 'Assign Schools'}
                                                            </span>
                                                            <Plus className="h-3 w-3 ml-0.5 opacity-70 group-hover/btn:rotate-90 transition-transform" />
                                                        </button>

                                                        {user.assigned_schools && user.assigned_schools.length > 0 && (
                                                            <div
                                                                className="text-[11px] text-gray-400 max-w-[210px] leading-tight truncate"
                                                                title={user.assigned_schools.map(s => s.name).join(', ')}
                                                            >
                                                                <span className="text-gray-300 font-medium">
                                                                    {user.assigned_schools.slice(0, 2).map(s => s.acronym || s.name).join(', ')}
                                                                </span>
                                                                {user.assigned_schools.length > 2 && (
                                                                    <span className="text-amber-400 font-bold ml-1">
                                                                        +{user.assigned_schools.length - 2} more
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Jurisdiction */}
                                                <td className="px-5 py-4">
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {getUserRegions(user).length > 0 ? (
                                                            getUserRegions(user).map((reg) => (
                                                                <span
                                                                    key={reg}
                                                                    className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-400"
                                                                >
                                                                    <MapPin className="h-3 w-3 shrink-0" />
                                                                    <span>{reg}</span>
                                                                </span>
                                                            ))
                                                        ) : (
                                                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold text-emerald-400">
                                                                <MapPin className="h-3 w-3 shrink-0" />
                                                                <span>Unassigned</span>
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* Designation */}
                                                <td className="px-5 py-4">
                                                    <div className="space-y-0.5">
                                                        <span className="inline-flex items-center gap-1.5 font-bold text-amber-300">
                                                            <Shield className="h-3 w-3 shrink-0 text-amber-400" />
                                                            {user.division || 'Regional Director'}
                                                        </span>
                                                        <p className="text-[11px] text-gray-500">
                                                            Appointed {timeAgo(user.updated_at)}
                                                        </p>
                                                    </div>
                                                </td>

                                                {/* Campus */}
                                                <td className="px-5 py-4">
                                                    <div className="space-y-0.5">
                                                        <div className="flex items-center gap-1.5 font-medium text-gray-200">
                                                            <Building2 className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                                                            <span className="truncate max-w-[180px]" title={user.university}>
                                                                {user.university || 'Unassigned Campus'}
                                                            </span>
                                                        </div>
                                                        {user.course && (
                                                            <span className="text-[11px] text-gray-400">
                                                                {user.course} {user.year_level ? `• ${user.year_level}` : ''}
                                                            </span>
                                                        )}
                                                    </div>
                                                </td>

                                                {/* MLBB Identity */}
                                                <td className="px-5 py-4">
                                                    <div className="space-y-0.5">
                                                        <div className="flex items-center gap-1.5 font-bold text-white">
                                                            <Gamepad2 className="h-3.5 w-3.5 text-purple-400 shrink-0" />
                                                            <span>{user.ml_ign || '—'}</span>
                                                        </div>
                                                        <div className="text-[11px] text-gray-400 font-mono">
                                                            ID: {user.ml_id || '—'} {user.ml_server ? `(${user.ml_server})` : ''}
                                                        </div>
                                                    </div>
                                                </td>

                                                {/* Actions */}
                                                <td className="px-5 py-4 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        <button
                                                            type="button"
                                                            onClick={() => openManageSchoolsModal(user)}
                                                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1.5 text-xs font-bold text-amber-400 hover:bg-amber-400 hover:text-black transition-all"
                                                            title="Manage Assigned Schools"
                                                        >
                                                            <Building2 className="h-3.5 w-3.5 shrink-0" />
                                                            <span>Schools</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setInspectAdmin(user)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-semibold text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
                                                            title="View Details"
                                                        >
                                                            <Eye className="h-3.5 w-3.5 shrink-0" />
                                                            <span>Details</span>
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => openDemoteModal(user)}
                                                            className="inline-flex items-center gap-1 rounded-lg border border-red-500/20 bg-red-500/10 px-2 py-1.5 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition-colors"
                                                            title="Revoke Regional Admin"
                                                        >
                                                            <ArrowDown className="h-3.5 w-3.5 shrink-0" />
                                                            <span>Demote</span>
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}

                {/* Pagination */}
                {regionalAdmins?.links && regionalAdmins.links.length > 3 && (
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 sm:px-5 py-3 text-xs text-gray-400">
                        <span>
                            Showing {regionalAdmins.from || 0} to {regionalAdmins.to || 0} of {regionalAdmins.total || 0} regional administrators
                        </span>
                        <div className="flex flex-wrap gap-2">
                            {regionalAdmins.links.map((link, idx) => (
                                <Link
                                    key={idx}
                                    href={link.url || '#'}
                                    dangerouslySetInnerHTML={{ __html: link.label }}
                                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                                        link.active
                                            ? 'bg-amber-400 text-black'
                                            : 'border border-white/10 text-gray-300 hover:bg-white/5'
                                    } ${!link.url ? 'pointer-events-none opacity-40' : ''}`}
                                />
                            ))}
                        </div>
                    </div>
                )}
            </div>

            {/* ======================================================== */}
            {/* SEARCH STUDENT TO APPOINT AS REGIONAL ADMIN MODAL        */}
            {/* ======================================================== */}
            {isSearchStudentModalOpen && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md transition-all duration-200"
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => { if (e.target === e.currentTarget) setIsSearchStudentModalOpen(false); }}
                >
                    <div className="w-full max-w-2xl rounded-2xl border border-amber-400/30 bg-[#0f0f11]/95 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_20px_70px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150 flex flex-col max-h-[90dvh] overflow-y-auto overscroll-contain">
                        {/* Modal Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4 shrink-0">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20">
                                    <UserPlus className="h-5 w-5 shrink-0" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-base sm:text-lg font-bold text-white">
                                        Find Student to Appoint as Regional Admin
                                    </h3>
                                    <p className="text-xs text-gray-400">
                                        Search active students or student leaders to assign regional leadership
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setIsSearchStudentModalOpen(false)}
                                className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Search Input Bar */}
                        <form onSubmit={handleSearchStudents} className="mt-4 flex flex-col sm:flex-row gap-2 shrink-0">
                            <div className="relative min-w-0 flex-1">
                                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
                                <input
                                    type="text"
                                    autoFocus
                                    value={studentSearchQuery}
                                    onChange={(e) => setStudentSearchQuery(e.target.value)}
                                    placeholder="Search by student Name, Student ID, Email, Username, or MLBB IGN..."
                                    className="min-h-[42px] w-full rounded-xl border border-white/10 bg-black/60 pl-10 pr-4 py-2.5 text-xs sm:text-sm text-white placeholder:text-gray-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={isSearchingStudents || !studentSearchQuery.trim()}
                                className="min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 text-xs font-bold text-black transition-colors hover:bg-amber-300 disabled:opacity-50 shrink-0"
                            >
                                {isSearchingStudents ? (
                                    <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                                ) : (
                                    <Search className="h-4 w-4 shrink-0" />
                                )}
                                <span>Search</span>
                            </button>
                        </form>

                        {/* Search Results Area */}
                        <div className="mt-4 flex-1 overflow-y-auto overscroll-contain space-y-2.5 pr-1 min-h-[180px]">
                            {isSearchingStudents ? (
                                <div className="py-12 text-center">
                                    <LoaderCircle className="h-8 w-8 animate-spin text-amber-400 mx-auto" />
                                    <p className="mt-3 text-xs text-gray-400">Searching verified students across the Philippines...</p>
                                </div>
                            ) : studentSearchResults.length > 0 ? (
                                studentSearchResults.map((student) => (
                                    <div
                                        key={student.id}
                                        className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-amber-400/30 hover:bg-white/[0.04] transition-all"
                                    >
                                        <div className="flex items-start gap-3 min-w-0">
                                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 font-bold text-amber-400 uppercase border border-amber-400/20">
                                                {student.name?.charAt(0) || 'U'}
                                            </div>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="font-bold text-white text-sm truncate">
                                                        {student.name}
                                                    </span>
                                                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                                                        student.user_type === 'Student Leader'
                                                            ? 'border border-amber-400/40 bg-amber-400/15 text-amber-400'
                                                            : 'border border-blue-400/40 bg-blue-400/15 text-blue-400'
                                                    }`}>
                                                        {student.user_type}
                                                    </span>
                                                    {student.region && (
                                                        <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                                                            {student.region}
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-xs text-gray-400 truncate mt-0.5">
                                                    {student.email} • ID: <span className="font-mono text-gray-300">{student.studentId || '—'}</span>
                                                </p>
                                                <p className="text-xs text-gray-400 mt-0.5 flex flex-wrap items-center gap-1.5">
                                                    <Building2 className="h-3 w-3 text-amber-400 shrink-0" />
                                                    <span className="text-gray-300 truncate">{student.university || 'No campus specified'}</span>
                                                    {student.ml_ign && (
                                                        <span className="text-purple-400">• MLBB: {student.ml_ign}</span>
                                                    )}
                                                </p>
                                            </div>
                                        </div>

                                        {/* Action buttons on card */}
                                        <div className="flex flex-wrap items-center gap-2 shrink-0 self-end sm:self-center">
                                            <button
                                                type="button"
                                                onClick={() => setInspectAdmin(student)}
                                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-gray-300 hover:bg-white/10 hover:text-white transition-colors"
                                            >
                                                <Eye className="h-3.5 w-3.5 shrink-0" />
                                                <span>View Details</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => openPromoteModal(student)}
                                                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-black hover:bg-amber-300 transition-colors shadow-[0_0_10px_rgba(251,191,36,0.2)]"
                                            >
                                                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                                                <span>Promote</span>
                                            </button>
                                        </div>
                                    </div>
                                ))
                            ) : hasSearchedStudents ? (
                                <div className="py-12 text-center">
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-gray-500">
                                        <Search className="h-5 w-5" />
                                    </div>
                                    <h4 className="mt-3 text-sm font-bold text-white">No Verified Students Found</h4>
                                    <p className="mt-1 text-xs text-gray-400 max-w-sm mx-auto">
                                        No active students or leaders matched "{studentSearchQuery}". Try checking the spelling or search by student ID or email.
                                    </p>
                                </div>
                            ) : (
                                <div className="py-12 text-center">
                                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-400">
                                        <Sparkles className="h-5 w-5" />
                                    </div>
                                    <h4 className="mt-3 text-sm font-bold text-white">Search for a Student Candidate</h4>
                                    <p className="mt-1 text-xs text-gray-400 max-w-sm mx-auto">
                                        Type a student's full name, email, student ID, or MLBB IGN in the search bar above to view their verified credentials and appoint them as Regional Admin.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Modal Footer */}
                        <div className="mt-4 pt-3 border-t border-white/10 flex flex-col-reverse sm:flex-row sm:justify-end gap-2 shrink-0">
                            <button
                                type="button"
                                onClick={() => setIsSearchStudentModalOpen(false)}
                                className="min-h-[40px] w-full sm:w-auto rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                            >
                                Close
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ======================================================== */}
            {/* APPOINT REGIONAL ADMIN CONFIGURATION MODAL               */}
            {/* ======================================================== */}
            {promoteTarget && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md transition-all duration-200"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="appoint-ra-modal-title"
                    onClick={(e) => { if (e.target === e.currentTarget && !isSubmitting) setPromoteTarget(null); }}
                >
                    <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-amber-400/30 bg-[#0f0f11]/95 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_20px_70px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150 flex flex-col">
                        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4 shrink-0">
                            <div className="flex items-start gap-2.5 min-w-0">
                                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20 mt-0.5">
                                    <ShieldCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <h3 id="appoint-ra-modal-title" className="text-base font-bold text-white">
                                        Appoint Regional Admin
                                    </h3>
                                    <p className="text-xs text-gray-400">
                                        Assign territorial jurisdiction, operational role, and region-locked campuses
                                    </p>
                                    {lockedPromoteRegion && (
                                        <div className="mt-2 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-300">
                                            <Lock className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />
                                            <span className="break-words">
                                                Jurisdiction Locked: {lockedPromoteRegion} Schools Only
                                            </span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={() => setPromoteTarget(null)}
                                aria-label="Close appoint Regional Admin modal"
                                className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        <form onSubmit={handlePromoteSubmit} className="mt-4 flex-1 overflow-y-auto overscroll-contain space-y-4 pr-1">
                            {/* Candidate Summary Card */}
                            <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3.5 flex items-center gap-3">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 font-bold text-amber-400 uppercase">
                                    {promoteTarget.name?.charAt(0) || 'U'}
                                </div>
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-white truncate">{promoteTarget.name}</p>
                                    <p className="text-xs text-gray-400 truncate">
                                        {promoteTarget.email} • ID: <span className="font-mono text-gray-300">{promoteTarget.studentId || '—'}</span>
                                    </p>
                                    {promoteTarget.university && (
                                        <p className="text-xs text-amber-400/90 truncate mt-0.5">{promoteTarget.university}</p>
                                    )}
                                </div>
                            </div>

                            {promoteSchoolsError && (
                                <div
                                    id="promote-schools-error"
                                    role="alert"
                                    className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 flex items-start gap-2.5 text-xs text-red-300"
                                >
                                    <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
                                    <div className="min-w-0 flex-1 break-words">
                                        <p className="font-bold text-red-300">Jurisdiction Validation Error</p>
                                        <p className="mt-0.5 text-red-200/90">{promoteSchoolsError}</p>
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div className="min-w-0">
                                    <label
                                        htmlFor="promote-region-select"
                                        className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5"
                                    >
                                        Territorial Jurisdiction / Regional Hub <span className="text-amber-400" aria-hidden="true">*</span>
                                    </label>
                                    <select
                                        id="promote-region-select"
                                        name="region"
                                        required
                                        value={assignedRegion}
                                        onChange={(e) => handlePromoteRegionChange(e.target.value)}
                                        aria-invalid={Boolean(promoteSchoolsError && !assignedRegion) || undefined}
                                        className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs text-white focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                    >
                                        <option value="">Select regional hub...</option>
                                        {availableRegions.map((reg) => (
                                            <option key={reg} value={reg}>
                                                {reg}
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div className="min-w-0">
                                    <label
                                        htmlFor="promote-designation-select"
                                        className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5"
                                    >
                                        Operational Designation / Role <span className="text-amber-400" aria-hidden="true">*</span>
                                    </label>
                                    <select
                                        id="promote-designation-select"
                                        name="division"
                                        value={assignedDesignation}
                                        onChange={(e) => setAssignedDesignation(e.target.value)}
                                        className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs text-white focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                    >
                                        {REGIONAL_DESIGNATIONS.map((pos) => (
                                            <option key={pos} value={pos}>
                                                {pos}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            </div>

                            <div>
                                <label
                                    htmlFor="promote-base-campus-input"
                                    className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5"
                                >
                                    Affiliated University / Base Institution
                                </label>
                                <input
                                    id="promote-base-campus-input"
                                    name="university"
                                    type="text"
                                    value={assignedCampus}
                                    onChange={(e) => setAssignedCampus(e.target.value)}
                                    placeholder="e.g. University of the Philippines Diliman"
                                    className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs text-white placeholder:text-gray-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                />
                            </div>

                            {/* Region-Locked Campus Assignment */}
                            <div className="rounded-xl border border-white/10 bg-white/[0.02] p-3.5 sm:p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <label
                                        htmlFor="promote-school-search-input"
                                        className="text-xs font-bold uppercase tracking-wider text-gray-300"
                                    >
                                        Assign Supervised Campuses ({promoteAssignedSchools.length})
                                    </label>
                                    {lockedPromoteRegion ? (
                                        <span
                                            id="promote-jurisdiction-lock-hint"
                                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-400"
                                        >
                                            <Lock className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                            <span>Jurisdiction Locked: {lockedPromoteRegion} Schools Only</span>
                                        </span>
                                    ) : (
                                        <span
                                            id="promote-jurisdiction-lock-hint"
                                            className="inline-flex items-center gap-1 rounded-full border border-amber-400/30 bg-amber-400/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-400"
                                        >
                                            <MapPin className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                                            <span>Select Region First</span>
                                        </span>
                                    )}
                                </div>

                                {!lockedPromoteRegion ? (
                                    <div className="rounded-xl border border-dashed border-amber-400/30 bg-amber-400/[0.04] p-4 text-center">
                                        <MapPin className="h-6 w-6 text-amber-400/80 mx-auto mb-1.5" aria-hidden="true" />
                                        <p className="text-xs font-semibold text-amber-200">
                                            Select a Regional Hub first
                                        </p>
                                        <p className="text-[11px] text-gray-400 mt-0.5">
                                            Choose the Territorial Jurisdiction above to unlock and assign campuses belonging to that region.
                                        </p>
                                    </div>
                                ) : (
                                    <>
                                        <div className="relative">
                                            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                                            <input
                                                id="promote-school-search-input"
                                                type="search"
                                                value={promoteSchoolSearchQuery}
                                                onChange={(e) => handlePromoteSchoolSearchInput(e.target.value)}
                                                autoCorrect="off"
                                                autoCapitalize="none"
                                                spellCheck={false}
                                                aria-describedby={promoteSchoolsError ? 'promote-jurisdiction-lock-hint promote-schools-error' : 'promote-jurisdiction-lock-hint'}
                                                aria-invalid={Boolean(promoteSchoolsError) || undefined}
                                                placeholder={`Filter ${lockedPromoteRegion} campuses by name or acronym...`}
                                                className="w-full rounded-xl border border-white/10 bg-black/60 pl-10 pr-10 py-2.5 text-xs text-white placeholder:text-gray-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                            />
                                            {isSearchingPromoteSchools && (
                                                <LoaderCircle className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-amber-400" aria-hidden="true" />
                                            )}
                                        </div>

                                        {visiblePromoteSchoolResults.length > 0 ? (
                                            <div className="max-h-44 overflow-y-auto rounded-xl border border-white/10 bg-[#16161a] p-2 space-y-1 shadow-xl">
                                                {visiblePromoteSchoolResults.map((school) => {
                                                    const isAlreadyAdded = promoteAssignedSchools.some((s) => s.id === school.id);
                                                    return (
                                                        <div
                                                            key={school.id}
                                                            className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 rounded-lg p-2 transition-colors ${
                                                                isAlreadyAdded
                                                                    ? 'bg-white/[0.02] opacity-60'
                                                                    : 'hover:bg-amber-400/10'
                                                            }`}
                                                        >
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex items-center gap-1.5 flex-wrap">
                                                                    <span className="font-semibold text-white text-xs break-words">
                                                                        {school.name}
                                                                    </span>
                                                                    {school.acronym && (
                                                                        <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-gray-300">
                                                                            {school.acronym}
                                                                        </span>
                                                                    )}
                                                                    <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                                                                        {school.region}
                                                                    </span>
                                                                </div>
                                                            </div>
                                                            <div className="shrink-0">
                                                                {isAlreadyAdded ? (
                                                                    <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[11px] font-semibold text-gray-400">
                                                                        <Check className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" /> Added
                                                                    </span>
                                                                ) : (
                                                                    <button
                                                                        type="button"
                                                                        onClick={() => handleAddPromoteSchool(school)}
                                                                        className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-black hover:bg-amber-300 transition-colors"
                                                                    >
                                                                        <Plus className="h-3 w-3 shrink-0" aria-hidden="true" /> Assign
                                                                    </button>
                                                                )}
                                                            </div>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        ) : !isSearchingPromoteSchools ? (
                                            <p className="text-[11px] text-gray-400 italic">
                                                {promoteSchoolSearchQuery.trim()
                                                    ? `No ${lockedPromoteRegion} institutions found matching "${promoteSchoolSearchQuery}".`
                                                    : `No active ${lockedPromoteRegion} institutions available.`}
                                            </p>
                                        ) : null}

                                        {promoteAssignedSchools.length > 0 && (
                                            <div className="pt-1 space-y-1.5">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="text-[11px] font-semibold text-gray-400">
                                                        Selected {lockedPromoteRegion} Campuses ({promoteAssignedSchools.length})
                                                    </span>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setPromoteSchoolsError('');
                                                            setPromoteAssignedSchools([]);
                                                        }}
                                                        className="text-[11px] font-semibold text-red-400 hover:text-red-300"
                                                    >
                                                        Clear Selected
                                                    </button>
                                                </div>
                                                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                                                    {promoteAssignedSchools.map((school) => (
                                                        <span
                                                            key={school.id}
                                                            className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-amber-400/25 bg-amber-400/10 px-2.5 py-1 text-[11px] text-amber-200"
                                                        >
                                                            <span className="truncate font-semibold">{school.acronym || school.name}</span>
                                                            <button
                                                                type="button"
                                                                onClick={() => handleRemovePromoteSchool(school.id)}
                                                                aria-label={`Remove ${school.name}`}
                                                                className="shrink-0 rounded p-0.5 text-amber-300/80 hover:bg-red-500/20 hover:text-red-300"
                                                            >
                                                                <X className="h-3 w-3" aria-hidden="true" />
                                                            </button>
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-2 border-t border-white/10">
                                <button
                                    type="button"
                                    disabled={isSubmitting}
                                    onClick={() => setPromoteTarget(null)}
                                    className="min-h-[40px] w-full sm:w-auto rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={isSubmitting || !assignedRegion}
                                    className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black transition-colors hover:bg-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.2)] disabled:opacity-50"
                                >
                                    {isSubmitting ? (
                                        <LoaderCircle className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                                    ) : (
                                        <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>Confirm & Appoint</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>,
                document.body
            )}

            {/* ======================================================== */}
            {/* DEMOTE REGIONAL ADMIN MODAL                              */}
            {/* ======================================================== */}
            {demoteTarget && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md transition-all duration-200"
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => { if (e.target === e.currentTarget) setDemoteTarget(null); }}
                >
                    <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl border border-red-500/30 bg-[#0f0f11]/95 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_20px_70px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150">
                        <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-red-500/10 text-red-400 border border-red-500/20">
                                <AlertTriangle className="h-5 w-5 shrink-0" />
                            </div>
                            <div className="min-w-0">
                                <h3 className="text-base font-bold text-white">
                                    Revoke Regional Admin Rights
                                </h3>
                                <p className="text-xs text-gray-400">Demote appointee to standard membership</p>
                            </div>
                        </div>

                        <div className="mt-4 rounded-xl border border-white/10 bg-white/[0.03] p-3 flex items-center gap-3">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-500/20 font-bold text-red-400 uppercase">
                                {demoteTarget.name?.charAt(0) || 'U'}
                            </div>
                            <div className="min-w-0 flex-1">
                                <p className="font-bold text-white text-xs truncate">{demoteTarget.name}</p>
                                <p className="text-[11px] text-gray-400 truncate">Current Region: {demoteTarget.region || 'Unassigned'}</p>
                            </div>
                        </div>

                        <p className="mt-4 text-xs text-gray-300 leading-relaxed">
                            Are you sure you want to revoke regional website controls for <strong className="text-white">{demoteTarget.name}</strong>?
                            They will immediately lose access to the Regional Admin Verification Hub and Tournament Center.
                        </p>

                        <div className="mt-4">
                            <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                                Revert Role To
                            </label>
                            <select
                                value={demoteTargetRole}
                                onChange={(e) => setDemoteTargetRole(e.target.value)}
                                className="w-full rounded-xl border border-white/10 bg-black/60 p-3 text-xs text-white focus:border-amber-400/50 focus:outline-none"
                            >
                                <option value="Student">Regular Student</option>
                                <option value="Student Leader">Student Leader</option>
                            </select>
                        </div>

                        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5">
                            <button
                                type="button"
                                onClick={() => setDemoteTarget(null)}
                                className="min-h-[40px] w-full sm:w-auto rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={isSubmitting}
                                onClick={handleDemoteSubmit}
                                className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-xs font-bold text-white transition-colors hover:bg-red-400 disabled:opacity-50"
                            >
                                {isSubmitting ? (
                                    <LoaderCircle className="h-4 w-4 animate-spin shrink-0" />
                                ) : (
                                    <ArrowDown className="h-4 w-4 shrink-0" />
                                )}
                                <span>Confirm Demotion</span>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ======================================================== */}
            {/* VIEW CANDIDATE / ADMIN DETAILS MODAL                     */}
            {/* ======================================================== */}
            {inspectAdmin && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-md transition-all duration-200"
                    role="dialog"
                    aria-modal="true"
                    onClick={(e) => { if (e.target === e.currentTarget) setInspectAdmin(null); }}
                >
                    <div className="w-full max-w-2xl rounded-2xl border border-white/10 bg-[#0f0f11]/95 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_20px_70px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150 max-h-[90dvh] overflow-y-auto overscroll-contain">
                        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
                            <div className="flex items-center gap-3 min-w-0">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20">
                                    <UserRound className="h-5 w-5 shrink-0" />
                                </div>
                                <div className="min-w-0">
                                    <h3 className="text-base font-bold text-white">
                                        {inspectAdmin.user_type === 'Regional Admin' ? 'Regional Admin Profile' : 'Candidate Details'}
                                    </h3>
                                    <p className="text-xs text-gray-400">Complete verified membership profile</p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => setInspectAdmin(null)}
                                className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" />
                            </button>
                        </div>

                        {/* Top Identity Card */}
                        <div className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                <div className="flex items-center gap-3.5 min-w-0">
                                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-amber-400/20 text-xl font-black text-amber-400 uppercase border border-amber-400/30">
                                        {inspectAdmin.name?.charAt(0) || 'U'}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h3 className="text-base sm:text-lg font-bold text-white break-words">{inspectAdmin.name}</h3>
                                            <span className="rounded-full border border-amber-400/30 bg-amber-400/10 px-2 py-0.5 text-xs font-bold text-amber-400">
                                                {inspectAdmin.user_type}
                                            </span>
                                        </div>
                                        <p className="text-xs text-gray-400 mt-0.5 break-all sm:break-words">
                                            @{inspectAdmin.username || 'username'} • {inspectAdmin.email}
                                        </p>
                                    </div>
                                </div>

                                {inspectAdmin.user_type === 'Regional Admin' && (
                                    <div className="shrink-0 self-start sm:self-auto rounded-xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-left sm:text-right">
                                        <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 block">Territory</span>
                                        <span className="text-xs font-bold text-white">{inspectAdmin.region || 'Unassigned'}</span>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Assigned Campuses & Schools for Regional Admin */}
                        {inspectAdmin.user_type === 'Regional Admin' && (
                            <div className="mt-5 rounded-2xl border border-amber-400/20 bg-amber-400/[0.03] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                                    <div className="flex items-center gap-2 min-w-0">
                                        <Building2 className="h-4 w-4 shrink-0 text-amber-400" />
                                        <h4 className="font-bold uppercase tracking-wider text-amber-400 text-xs">
                                            Assigned Campuses & Schools ({(inspectAdmin.assigned_schools?.length ?? 0)})
                                        </h4>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            const target = inspectAdmin;
                                            setInspectAdmin(null);
                                            openManageSchoolsModal(target);
                                        }}
                                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-amber-400/15 border border-amber-400/30 px-2.5 py-1 text-xs font-bold text-amber-400 hover:bg-amber-400 hover:text-black transition-all"
                                    >
                                        <Building2 className="h-3 w-3 shrink-0" />
                                        <span>Manage Assignments</span>
                                    </button>
                                </div>

                                {inspectAdmin.assigned_schools && inspectAdmin.assigned_schools.length > 0 ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-1">
                                        {inspectAdmin.assigned_schools.map((school) => (
                                            <div
                                                key={school.id}
                                                className="rounded-xl border border-white/10 bg-black/40 p-2.5 flex items-center justify-between gap-2"
                                            >
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-semibold text-white truncate" title={school.name}>
                                                        {school.name}
                                                    </p>
                                                    <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                                                        {school.acronym && (
                                                            <span className="text-[10px] font-mono text-amber-300">
                                                                {school.acronym}
                                                            </span>
                                                        )}
                                                        {school.region && (
                                                            <span className="text-[10px] text-emerald-400">
                                                                • {school.region}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="text-xs text-gray-400 italic">
                                        No campuses assigned yet. Click "Manage Assignments" above to assign schools to this administrator.
                                    </p>
                                )}
                            </div>
                        )}

                        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                            {/* Academic Credentials */}
                            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5 min-w-0">
                                <h4 className="flex items-center gap-2 font-bold uppercase tracking-wider text-amber-400">
                                    <Building2 className="h-4 w-4 shrink-0" /> Academic Credentials
                                </h4>
                                <div>
                                    <span className="text-gray-500">School / University:</span>
                                    <p className="font-semibold text-white mt-0.5 break-words">{inspectAdmin.university || 'Unspecified'}</p>
                                </div>
                                <div>
                                    <span className="text-gray-500">Course & Year Level:</span>
                                    <p className="font-medium text-gray-300 mt-0.5 break-words">
                                        {inspectAdmin.course || '—'} {inspectAdmin.year_level ? `(${inspectAdmin.year_level})` : ''}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-gray-500">Student ID Number:</span>
                                    <p className="font-mono text-amber-300 mt-0.5 break-all">{inspectAdmin.studentId || '—'}</p>
                                </div>
                                <div>
                                    <span className="text-gray-500">Regional Location:</span>
                                    <p className="font-medium text-gray-300 mt-0.5">{inspectAdmin.region || 'Unspecified'}</p>
                                </div>
                            </div>

                            {/* MLBB Identity */}
                            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5 min-w-0">
                                <h4 className="flex items-center gap-2 font-bold uppercase tracking-wider text-purple-400">
                                    <Gamepad2 className="h-4 w-4 shrink-0" /> MLBB Credentials
                                </h4>
                                <div>
                                    <span className="text-gray-500">In-Game Name (IGN):</span>
                                    <p className="font-bold text-white mt-0.5 break-words">{inspectAdmin.ml_ign || '—'}</p>
                                </div>
                                <div>
                                    <span className="text-gray-500">User ID & Server:</span>
                                    <p className="font-mono text-gray-200 mt-0.5 break-all">
                                        {inspectAdmin.ml_id || '—'} {inspectAdmin.ml_server ? `(${inspectAdmin.ml_server})` : ''}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-gray-500">In-Game Rank:</span>
                                    <p className="font-semibold text-gray-300 mt-0.5">{inspectAdmin.ml_rank || 'Unranked'}</p>
                                </div>
                            </div>

                            {/* Contact Details */}
                            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5 min-w-0">
                                <h4 className="flex items-center gap-2 font-bold uppercase tracking-wider text-gray-400">
                                    <Phone className="h-4 w-4 shrink-0" /> Contact Information
                                </h4>
                                <div>
                                    <span className="text-gray-500">Mobile Phone:</span>
                                    <p className="font-semibold text-white mt-0.5 break-all">{inspectAdmin.contact_number || '—'}</p>
                                </div>
                                {inspectAdmin.facebook_link && (
                                    <div>
                                        <span className="text-gray-500">Facebook Profile:</span>
                                        <p className="mt-0.5">
                                            <a
                                                href={inspectAdmin.facebook_link}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 text-amber-400 hover:underline"
                                            >
                                                <span>View Facebook</span>
                                                <ExternalLink className="h-3 w-3 shrink-0" />
                                            </a>
                                        </p>
                                    </div>
                                )}
                            </div>

                            {/* Proof of Enrollment */}
                            <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-2.5 min-w-0">
                                <h4 className="flex items-center gap-2 font-bold uppercase tracking-wider text-blue-400">
                                    <FileText className="h-4 w-4 shrink-0" /> Proof of Enrollment
                                </h4>
                                <div>
                                    <span className="text-gray-500">Enrollment Document:</span>
                                    {inspectAdmin.proofOfEnrollment ? (
                                        <div className="mt-1">
                                            <a
                                                href={`/uploads/proofs/${inspectAdmin.proofOfEnrollment}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="inline-flex items-center gap-1 text-xs font-bold text-amber-400 hover:underline"
                                            >
                                                <span>View Uploaded Proof</span>
                                                <ExternalLink className="h-3 w-3 shrink-0" />
                                            </a>
                                        </div>
                                    ) : (
                                        <p className="text-gray-400 mt-0.5 italic">No document on file</p>
                                    )}
                                </div>
                            </div>
                        </div>

                        {/* Modal Footer Actions */}
                        <div className="mt-6 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 pt-3 border-t border-white/10">
                            <button
                                type="button"
                                onClick={() => setInspectAdmin(null)}
                                className="min-h-[40px] w-full sm:w-auto rounded-xl border border-white/10 px-5 py-2.5 text-xs font-bold text-gray-300 hover:bg-white/10 hover:text-white"
                            >
                                Close
                            </button>
                            {/* If candidate is not yet a Regional Admin, allow appointing directly from details modal */}
                            {inspectAdmin.user_type !== 'Regional Admin' && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        openPromoteModal(inspectAdmin);
                                    }}
                                    className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black transition-colors hover:bg-amber-300 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                                >
                                    <ShieldCheck className="h-4 w-4 shrink-0" />
                                    <span>Appoint as Regional Admin</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* ======================================================== */}
            {/* ASSIGN SCHOOLS / CAMPUSES TO REGIONAL ADMIN MODAL       */}
            {/* ======================================================== */}
            {manageSchoolsAdmin && typeof document !== 'undefined' && createPortal(
                <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-md transition-all duration-200"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="assign-schools-modal-title"
                    onClick={(e) => {
                        if (e.target === e.currentTarget && !isSavingSchools) {
                            setManageSchoolsAdmin(null);
                        }
                    }}
                >
                    <div className="w-full max-w-2xl rounded-2xl border border-amber-400/30 bg-[#0f0f11]/95 backdrop-blur-2xl p-4 sm:p-6 shadow-[0_20px_70px_rgba(0,0,0,0.8)] animate-in fade-in zoom-in-95 duration-150 max-h-[90dvh] overflow-y-auto overscroll-contain flex flex-col">
                        {/* Header */}
                        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4 shrink-0">
                            <div className="flex items-start gap-3 min-w-0">
                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-400/10 text-amber-400 border border-amber-400/20 shadow-[0_0_15px_rgba(251,191,36,0.15)] mt-0.5">
                                    <Building2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                                </div>
                                <div className="min-w-0">
                                    <h3 id="assign-schools-modal-title" className="text-base font-bold text-white">
                                        Assign Schools & Campuses
                                    </h3>
                                    <p className="text-xs text-gray-400 break-words">
                                        Managing territory for <strong className="text-amber-400">{manageSchoolsAdmin.name}</strong> ({lockedManageRegion || 'Unassigned Region'})
                                    </p>
                                    {lockedManageRegion ? (
                                        <div
                                            id="manage-jurisdiction-lock-hint"
                                            className="mt-2 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-amber-400/30 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-300"
                                        >
                                            <Lock className="h-3.5 w-3.5 shrink-0 text-amber-400" aria-hidden="true" />
                                            <span className="break-words">
                                                Jurisdiction Locked: {lockedManageRegion} Schools Only
                                            </span>
                                        </div>
                                    ) : (
                                        <div
                                            id="manage-jurisdiction-lock-hint"
                                            className="mt-2 inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-gray-300"
                                        >
                                            <MapPin className="h-3.5 w-3.5 shrink-0 text-gray-400" aria-hidden="true" />
                                            <span>No Region Assigned</span>
                                        </div>
                                    )}
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={isSavingSchools}
                                onClick={() => setManageSchoolsAdmin(null)}
                                aria-label="Close assign schools modal"
                                className="shrink-0 rounded-lg p-1 text-gray-400 hover:bg-white/10 hover:text-white"
                            >
                                <X className="h-5 w-5" aria-hidden="true" />
                            </button>
                        </div>

                        {/* Modal Body */}
                        <div className="flex-1 overflow-y-auto overscroll-contain py-4 space-y-5 pr-1">
                            {manageSchoolsError && (
                                <div
                                    id="manage-schools-error"
                                    role="alert"
                                    className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 flex items-start gap-2.5 text-xs text-red-300"
                                >
                                    <AlertTriangle className="h-4 w-4 shrink-0 text-red-400 mt-0.5" aria-hidden="true" />
                                    <div className="min-w-0 flex-1 break-words">
                                        <p className="font-bold text-red-300">Jurisdiction Validation Error</p>
                                        <p className="mt-0.5 text-red-200/90">{manageSchoolsError}</p>
                                    </div>
                                </div>
                            )}

                            {/* Covered Regions Multi-Selector */}
                            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.04] p-3.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                                        <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                        Covered Regions ({manageRegions.length})
                                    </span>
                                    <select
                                        value=""
                                        onChange={(e) => {
                                            if (e.target.value) handleAddManageRegion(e.target.value);
                                        }}
                                        aria-label="Add another region to this Regional Admin"
                                        className="rounded-lg border border-emerald-500/30 bg-[#121216] px-2.5 py-1 text-[11px] font-semibold text-emerald-300 focus:border-emerald-400 focus:outline-none"
                                    >
                                        <option value="">+ Add Region...</option>
                                        {availableRegions
                                            .filter((reg) => !manageRegions.includes(reg))
                                            .map((reg) => (
                                                <option key={reg} value={reg} className="bg-[#121216] text-white">
                                                    {reg}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {manageRegions.map((reg) => (
                                        <span
                                            key={reg}
                                            className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-xs font-bold text-emerald-300"
                                        >
                                            <span>{reg}</span>
                                            {manageRegions.length > 1 && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleRemoveManageRegion(reg)}
                                                    aria-label={`Remove ${reg} from covered regions`}
                                                    className="rounded-full p-0.5 text-emerald-300/80 hover:bg-emerald-400/20 hover:text-white"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            )}
                                        </span>
                                    ))}
                                </div>
                                <p className="mt-2 text-[11px] text-gray-400">
                                    Adding a region automatically unlocks schools from that region below and includes its uncovered schools in this admin&apos;s Verification queue.
                                </p>
                            </div>

                            {/* Search Bar for Schools */}
                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                                    <label
                                        htmlFor="manage-school-search-input"
                                        className="block text-xs font-bold uppercase tracking-wider text-gray-300"
                                    >
                                        {lockedManageRegion
                                            ? `Search & Assign ${lockedManageRegion} Schools / Campuses`
                                            : 'Search & Add School / Campus'}
                                    </label>
                                    {lockedManageRegion && (
                                        <span className="text-[11px] font-medium text-emerald-400">
                                            {isSearchingSchools
                                                ? `Loading ${lockedManageRegion} schools...`
                                                : `${visibleManageSchoolResults.length} ${lockedManageRegion} school${visibleManageSchoolResults.length === 1 ? '' : 's'} shown`}
                                        </span>
                                    )}
                                </div>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" aria-hidden="true" />
                                    <input
                                        id="manage-school-search-input"
                                        type="search"
                                        value={schoolSearchQuery}
                                        onChange={(e) => handleSchoolSearchInput(e.target.value)}
                                        autoCorrect="off"
                                        autoCapitalize="none"
                                        spellCheck={false}
                                        aria-describedby={manageSchoolsError ? 'manage-jurisdiction-lock-hint manage-schools-error' : 'manage-jurisdiction-lock-hint'}
                                        aria-invalid={Boolean(manageSchoolsError) || undefined}
                                        placeholder={
                                            lockedManageRegion
                                                ? `Filter ${lockedManageRegion} campuses by name or acronym...`
                                                : 'Type campus name or acronym (e.g., PUP, UST, DLSU, UP, EARIST)...'
                                        }
                                        className="w-full rounded-xl border border-white/10 bg-black/60 pl-10 pr-10 py-3 text-xs text-white placeholder:text-gray-500 focus:border-amber-400/50 focus:ring-1 focus:ring-amber-400/50 focus:outline-none"
                                    />
                                    {isSearchingSchools && (
                                        <LoaderCircle className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-amber-400" aria-hidden="true" />
                                    )}
                                </div>

                                {/* Available / Filtered Region Schools List */}
                                {visibleManageSchoolResults.length > 0 && (
                                    <div className="mt-2 max-h-56 overflow-y-auto rounded-xl border border-white/10 bg-[#16161a] p-2 space-y-1.5 shadow-2xl">
                                        {visibleManageSchoolResults.map((school) => {
                                            const isAlreadyAdded = assignedSchoolsList.some((s) => s.id === school.id);
                                            return (
                                                <div
                                                    key={school.id}
                                                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5 rounded-lg p-2.5 transition-colors ${
                                                        isAlreadyAdded
                                                            ? 'bg-white/[0.02] opacity-60'
                                                            : 'hover:bg-amber-400/10 hover:border-amber-400/30'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-semibold text-white text-xs break-words">
                                                                {school.name}
                                                            </span>
                                                            {school.acronym && (
                                                                <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-gray-300">
                                                                    {school.acronym}
                                                                </span>
                                                            )}
                                                            {school.region && (
                                                                <span className="rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                                                                    {school.region}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="shrink-0">
                                                        {isAlreadyAdded ? (
                                                            <span className="inline-flex items-center gap-1 rounded-md bg-white/5 px-2 py-1 text-[11px] font-semibold text-gray-400">
                                                                <Check className="h-3 w-3 shrink-0 text-emerald-400" aria-hidden="true" /> Added
                                                            </span>
                                                        ) : (
                                                            <button
                                                                type="button"
                                                                onClick={() => handleAddSchool(school)}
                                                                className="inline-flex items-center gap-1 rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-black hover:bg-amber-300 transition-colors shadow-sm"
                                                            >
                                                                <Plus className="h-3 w-3 shrink-0" aria-hidden="true" /> Assign
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                                {!isSearchingSchools && visibleManageSchoolResults.length === 0 && (
                                    <p className="mt-2 text-[11px] text-gray-400 italic">
                                        {schoolSearchQuery.trim().length > 0
                                            ? `No ${lockedManageRegion ? `${lockedManageRegion} ` : ''}institutions found matching "${schoolSearchQuery}".`
                                            : `No active institutions found for ${lockedManageRegion || 'this region'}.`}
                                    </p>
                                )}
                            </div>

                            {/* Assigned Campuses Section */}
                            <div>
                                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                    <span className="text-xs font-bold uppercase tracking-wider text-gray-300 flex flex-wrap items-center gap-1.5">
                                        <span>Assigned Campuses ({assignedSchoolsList.length})</span>
                                        <span className="text-[11px] font-normal normal-case text-gray-400">
                                            ({lockedManageRegion ? `${lockedManageRegion} jurisdiction` : 'Institutions under this admin'})
                                        </span>
                                    </span>
                                    {assignedSchoolsList.length > 0 && (
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setManageSchoolsError('');
                                                setAssignedSchoolsList([]);
                                            }}
                                            className="text-[11px] font-semibold text-red-400 hover:text-red-300 transition-colors"
                                        >
                                            Remove All
                                        </button>
                                    )}
                                </div>

                                {assignedSchoolsList.length === 0 ? (
                                    <div className="rounded-xl border border-dashed border-white/10 bg-white/[0.01] p-6 text-center">
                                        <Building2 className="h-8 w-8 text-gray-500 mx-auto mb-2 opacity-50" aria-hidden="true" />
                                        <p className="text-xs font-semibold text-gray-300">No campuses assigned yet</p>
                                        <p className="text-[11px] text-gray-500 mt-1">
                                            {lockedManageRegion
                                                ? `Select from the available ${lockedManageRegion} schools above to assign campuses under this admin's jurisdiction.`
                                                : "Select from the available schools above to assign campuses under this admin's jurisdiction."}
                                        </p>
                                    </div>
                                ) : (
                                    <div className="grid grid-cols-1 gap-2 max-h-64 overflow-y-auto pr-1">
                                        {assignedSchoolsList.map((school) => {
                                            const isRegionMismatch = Boolean(
                                                manageRegions.length > 0 && school.region && !manageRegions.includes(school.region)
                                            );
                                            return (
                                                <div
                                                    key={school.id}
                                                    className={`flex items-center justify-between gap-3 rounded-xl border p-3 transition-all ${
                                                        isRegionMismatch
                                                            ? 'border-red-500/40 bg-red-500/[0.06]'
                                                            : 'border-white/10 bg-white/[0.03] hover:border-white/20'
                                                    }`}
                                                >
                                                    <div className="min-w-0 flex-1">
                                                        <div className="flex items-center gap-2 flex-wrap">
                                                            <span className="font-semibold text-white text-xs break-words">
                                                                {school.name}
                                                            </span>
                                                            {school.acronym && (
                                                                <span className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-gray-300">
                                                                    {school.acronym}
                                                                </span>
                                                            )}
                                                            {school.region && (
                                                                <span
                                                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                                                        isRegionMismatch
                                                                            ? 'border-red-500/30 bg-red-500/15 text-red-300'
                                                                            : 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400'
                                                                    }`}
                                                                >
                                                                    {isRegionMismatch ? `Outside ${lockedManageRegion}: ${school.region}` : school.region}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={() => handleRemoveSchool(school.id)}
                                                        aria-label={`Remove ${school.name}`}
                                                        className="shrink-0 rounded-lg p-1.5 text-gray-400 hover:bg-red-500/20 hover:text-red-400 transition-colors"
                                                        title="Remove campus assignment"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                                    </button>
                                                </div>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Footer */}
                        <div className="border-t border-white/10 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
                            <span className="text-[11px] text-gray-400">
                                {assignedSchoolsList.length} total institution{assignedSchoolsList.length === 1 ? '' : 's'} assigned
                            </span>
                            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 w-full sm:w-auto">
                                <button
                                    type="button"
                                    disabled={isSavingSchools}
                                    onClick={() => setManageSchoolsAdmin(null)}
                                    className="min-h-[40px] w-full sm:w-auto rounded-xl border border-white/10 px-4 py-2 text-xs font-semibold text-gray-400 hover:text-white"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={isSavingSchools}
                                    onClick={handleSaveAssignedSchools}
                                    className="min-h-[40px] w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-black hover:bg-amber-300 transition-colors shadow-[0_0_15px_rgba(251,191,36,0.25)] disabled:opacity-50"
                                >
                                    {isSavingSchools ? (
                                        <LoaderCircle className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
                                    ) : (
                                        <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                                    )}
                                    <span>Save School Assignments</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>,
                document.body
            )}
        </AdminLayout>
    );
}
