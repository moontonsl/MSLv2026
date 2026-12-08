import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import SectionCard from '@/Components/Admin/SectionCard';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Award,
    BarChart3,
    Download,
    ExternalLink,
    Eye,
    EyeOff,
    FileSpreadsheet,
    Pencil,
    Plus,
    Search,
    Trash2,
    Trophy,
    Users,
    Vote,
} from 'lucide-react';
import { useState } from 'react';

const TABS = [
    { id: 'overview', label: 'Vote Tally & Overview', icon: BarChart3 },
    { id: 'finalists', label: 'Voting Finalists', icon: Trophy },
    { id: 'nominations', label: 'Nominations Log', icon: Award },
    { id: 'votes', label: 'Votes Log', icon: Vote },
];

export default function NetworkAwards({
    stats = {},
    nominees = [],
    voteTallies = [],
    nominations = { data: [], links: [] },
    votes = { data: [], links: [] },
    filters = {},
    awardCategories = {},
    votingCategories = {},
}) {
    const { flash } = usePage().props;
    const [activeTab, setActiveTab] = useState(filters.tab || 'overview');
    const [searchTerm, setSearchTerm] = useState(filters.search || '');
    const [categoryFilter, setCategoryFilter] = useState(
        filters.category || 'all',
    );
    const [finalistCategoryFilter, setFinalistCategoryFilter] = useState('all');

    const [modalOpen, setModalOpen] = useState(false);
    const [editingNominee, setEditingNominee] = useState(null);
    const [deleteTarget, setDeleteTarget] = useState(null);

    const nomineeForm = useForm({
        category: 'organization-of-the-year',
        name: '',
        school: '',
        sort_order: 0,
        is_active: true,
        image: null,
    });

    const navigateTab = (tabId) => {
        setActiveTab(tabId);
        setSearchTerm('');
        setCategoryFilter('all');
        router.get(
            '/admin/network-awards',
            { tab: tabId },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const applyFilters = (nextTab = activeTab, nextSearch = searchTerm, nextCategory = categoryFilter) => {
        router.get(
            '/admin/network-awards',
            {
                tab: nextTab,
                search: nextSearch || undefined,
                category: nextCategory !== 'all' ? nextCategory : undefined,
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const openCreateModal = () => {
        setEditingNominee(null);
        nomineeForm.reset();
        nomineeForm.setData({
            category: 'organization-of-the-year',
            name: '',
            school: '',
            sort_order: nominees.length,
            is_active: true,
            image: null,
        });
        nomineeForm.clearErrors();
        setModalOpen(true);
    };

    const openEditModal = (nominee) => {
        setEditingNominee(nominee);
        nomineeForm.setData({
            category: nominee.category,
            name: nominee.name,
            school: nominee.school || '',
            sort_order: nominee.sort_order ?? 0,
            is_active: Boolean(nominee.is_active),
            image: null,
        });
        nomineeForm.clearErrors();
        setModalOpen(true);
    };

    const submitNominee = (e) => {
        e.preventDefault();
        const url = editingNominee
            ? `/admin/network-awards/nominees/${editingNominee.id}`
            : '/admin/network-awards/nominees';

        nomineeForm.post(url, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setModalOpen(false);
                setEditingNominee(null);
                nomineeForm.reset();
            },
        });
    };

    const handleToggleNominee = (nominee) => {
        router.patch(
            `/admin/network-awards/nominees/${nominee.id}/toggle`,
            {},
            { preserveScroll: true },
        );
    };

    const confirmDelete = () => {
        if (!deleteTarget) return;
        const { type, item } = deleteTarget;
        const urlMap = {
            nominee: `/admin/network-awards/nominees/${item.id}`,
            nomination: `/admin/network-awards/nominations/${item.id}`,
            vote: `/admin/network-awards/votes/${item.id}`,
        };

        router.delete(urlMap[type], {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    const filteredNominees =
        finalistCategoryFilter === 'all'
            ? nominees
            : nominees.filter((n) => n.category === finalistCategoryFilter);

    const kpiCards = [
        {
            label: 'Total Nominations',
            value: stats.total_nominations ?? 0,
            icon: Award,
            accent: 'text-amber-400',
            bg: 'bg-amber-500/10 border-amber-500/20',
        },
        {
            label: 'Total Votes Cast',
            value: stats.total_votes ?? 0,
            icon: Vote,
            accent: 'text-emerald-400',
            bg: 'bg-emerald-500/10 border-emerald-500/20',
        },
        {
            label: 'Unique Voters (MLBB)',
            value: stats.unique_voters ?? 0,
            icon: Users,
            accent: 'text-sky-400',
            bg: 'bg-sky-500/10 border-sky-500/20',
        },
        {
            label: 'Active Finalists',
            value: stats.active_finalists ?? 0,
            icon: Trophy,
            accent: 'text-purple-400',
            bg: 'bg-purple-500/10 border-purple-500/20',
        },
    ];

    return (
        <AdminLayout
            activeNavId="network-awards"
            title="MSL Network Awards"
            subtitle="Manage voting finalists, review nominations, monitor live vote tallies, and export CSV reports."
        >
            <Head title="MSL Network Awards — Admin" />

            <div className="space-y-6">
                {/* Top Action Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        <a
                            href="/Awards"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FBBF24]/50 hover:text-[#FBBF24]"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View /Awards
                        </a>
                        <a
                            href="/MNA"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FBBF24]/50 hover:text-[#FBBF24]"
                        >
                            <ExternalLink className="h-3.5 w-3.5" />
                            View /MNA Voting
                        </a>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <a
                            href={`/admin/network-awards/export/nominations${activeTab === 'nominations' && categoryFilter !== 'all' ? `?category=${encodeURIComponent(categoryFilter)}` : ''}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-amber-400/50 hover:text-amber-300"
                        >
                            <Download className="h-3.5 w-3.5" />
                            Export Nominations CSV
                        </a>
                        <a
                            href={`/admin/network-awards/export/votes${activeTab === 'votes' && categoryFilter !== 'all' ? `?category=${encodeURIComponent(categoryFilter)}` : ''}`}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-emerald-400/50 hover:text-emerald-300"
                        >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Export Votes CSV
                        </a>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-3.5 py-2 text-xs font-bold text-black transition hover:bg-[#FCD34D]"
                        >
                            <Plus className="h-4 w-4" />
                            Add Finalist
                        </button>
                    </div>
                </div>

                {flash?.success ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                        {flash.success}
                    </div>
                ) : null}

                {/* KPI Cards */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                    {kpiCards.map((card) => {
                        const Icon = card.icon;
                        return (
                            <div
                                key={card.label}
                                className="rounded-2xl border border-white/10 bg-[#121215] p-4"
                            >
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                        {card.label}
                                    </span>
                                    <span
                                        className={`flex h-8 w-8 items-center justify-center rounded-lg border ${card.bg} ${card.accent}`}
                                    >
                                        <Icon className="h-4 w-4" />
                                    </span>
                                </div>
                                <p className="mt-3 text-2xl font-bold text-white">
                                    {Number(card.value).toLocaleString()}
                                </p>
                            </div>
                        );
                    })}
                </div>

                {/* Tab Navigation */}
                <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
                    {TABS.map((tab) => {
                        const Icon = tab.icon;
                        const active = activeTab === tab.id;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => navigateTab(tab.id)}
                                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
                                    active
                                        ? 'bg-[#FBBF24] text-black'
                                        : 'border border-white/10 bg-[#18181b] text-zinc-300 hover:border-white/20 hover:text-white'
                                }`}
                            >
                                <Icon className="h-4 w-4" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>

                {/* TAB 1: OVERVIEW & LIVE VOTE TALLY */}
                {activeTab === 'overview' ? (
                    <div className="grid gap-6 lg:grid-cols-2">
                        {voteTallies.map((tally) => (
                            <SectionCard
                                key={tally.category}
                                title={tally.label}
                                subtitle={`${tally.total_votes.toLocaleString()} total vote${tally.total_votes === 1 ? '' : 's'} cast`}
                            >
                                {tally.entries.length === 0 ? (
                                    <p className="py-6 text-center text-sm text-zinc-500">
                                        No votes recorded yet for this category.
                                    </p>
                                ) : (
                                    <div className="space-y-4">
                                        {tally.entries.map((entry, idx) => (
                                            <div
                                                key={`${tally.category}-${entry.nominee_name}`}
                                                className="space-y-1.5"
                                            >
                                                <div className="flex items-center justify-between text-sm">
                                                    <span className="font-semibold text-white">
                                                        <span className="mr-2 text-xs font-bold text-[#FBBF24]">
                                                            #{idx + 1}
                                                        </span>
                                                        {entry.nominee_name}
                                                    </span>
                                                    <span className="text-xs font-semibold text-zinc-300">
                                                        {entry.votes.toLocaleString()}{' '}
                                                        ({entry.percentage}%)
                                                    </span>
                                                </div>
                                                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] transition-all"
                                                        style={{
                                                            width: `${Math.max(entry.percentage, 2)}%`,
                                                        }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </SectionCard>
                        ))}
                    </div>
                ) : null}

                {/* TAB 2: VOTING FINALISTS CMS */}
                {activeTab === 'finalists' ? (
                    <SectionCard
                        title="Voting Finalists (/MNA Ballots)"
                        subtitle="Finalists added here dynamically appear on /MNA/v/Org and /MNA/v/Student."
                        headerRight={
                            <div className="flex items-center gap-2">
                                <select
                                    value={finalistCategoryFilter}
                                    onChange={(e) =>
                                        setFinalistCategoryFilter(
                                            e.target.value,
                                        )
                                    }
                                    className="rounded-lg border border-white/10 bg-[#18181b] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FBBF24]"
                                >
                                    <option value="all">All Categories</option>
                                    {Object.entries(votingCategories).map(
                                        ([slug, label]) => (
                                            <option key={slug} value={slug}>
                                                {label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </div>
                        }
                    >
                        {filteredNominees.length === 0 ? (
                            <div className="py-10 text-center">
                                <p className="text-sm text-zinc-400">
                                    No custom finalists added yet. Public voting
                                    pages will show default placeholders until
                                    you add finalists here.
                                </p>
                                <button
                                    type="button"
                                    onClick={openCreateModal}
                                    className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-black hover:bg-[#FCD34D]"
                                >
                                    <Plus className="h-4 w-4" />
                                    Add First Finalist
                                </button>
                            </div>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                {filteredNominees.map((nominee) => (
                                    <div
                                        key={nominee.id}
                                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                                            nominee.is_active
                                                ? 'border-white/10 bg-[#18181b]'
                                                : 'border-white/5 bg-[#121215] opacity-60'
                                        }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <img
                                                src={nominee.image_url}
                                                alt={nominee.name}
                                                className="h-16 w-16 shrink-0 rounded-lg border border-white/10 object-cover"
                                            />
                                            <div className="min-w-0 flex-1">
                                                <span className="inline-block rounded-full border border-[#FBBF24]/30 bg-[#FBBF24]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#FBBF24]">
                                                    {votingCategories[
                                                        nominee.category
                                                    ] ?? nominee.category}
                                                </span>
                                                <h3 className="mt-1 truncate text-sm font-bold text-white">
                                                    {nominee.name}
                                                </h3>
                                                {nominee.school ? (
                                                    <p className="truncate text-xs text-zinc-400">
                                                        {nominee.school}
                                                    </p>
                                                ) : null}
                                                <p className="mt-1 text-xs font-semibold text-emerald-400">
                                                    {nominee.votes_count ?? 0}{' '}
                                                    votes
                                                </p>
                                            </div>
                                        </div>

                                        <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
                                            <span className="text-[11px] text-zinc-500">
                                                Order: #{nominee.sort_order}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleToggleNominee(
                                                            nominee,
                                                        )
                                                    }
                                                    title={
                                                        nominee.is_active
                                                            ? 'Hide finalist'
                                                            : 'Show finalist'
                                                    }
                                                    className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:border-white/25 hover:text-white"
                                                >
                                                    {nominee.is_active ? (
                                                        <Eye className="h-3.5 w-3.5" />
                                                    ) : (
                                                        <EyeOff className="h-3.5 w-3.5" />
                                                    )}
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        openEditModal(nominee)
                                                    }
                                                    title="Edit finalist"
                                                    className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:border-[#FBBF24]/50 hover:text-[#FBBF24]"
                                                >
                                                    <Pencil className="h-3.5 w-3.5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget({
                                                            type: 'nominee',
                                                            item: nominee,
                                                        })
                                                    }
                                                    title="Delete finalist"
                                                    className="rounded-lg border border-white/10 p-1.5 text-zinc-300 transition hover:border-red-500/50 hover:text-red-400"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </SectionCard>
                ) : null}

                {/* TAB 3: NOMINATIONS LOG */}
                {activeTab === 'nominations' ? (
                    <SectionCard
                        title="Submitted Nominations"
                        subtitle="All verified MLBB nominations submitted through /Awards."
                    >
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilters(
                                        'nominations',
                                        searchTerm,
                                        categoryFilter,
                                    );
                                }}
                                className="relative flex-1 min-w-[220px]"
                            >
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) =>
                                        setSearchTerm(e.target.value)
                                    }
                                    placeholder="Search nominee, nominator, MLBB ID, or reason..."
                                    className="w-full rounded-lg border border-white/10 bg-[#18181b] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                />
                            </form>

                            <select
                                value={categoryFilter}
                                onChange={(e) => {
                                    setCategoryFilter(e.target.value);
                                    applyFilters(
                                        'nominations',
                                        searchTerm,
                                        e.target.value,
                                    );
                                }}
                                className="rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                <option value="all">All Award Categories</option>
                                {Object.entries(awardCategories).map(
                                    ([slug, label]) => (
                                        <option key={slug} value={slug}>
                                            {label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#FBBF24]">
                                        <th className="px-3 py-3">Award</th>
                                        <th className="px-3 py-3">Nominee</th>
                                        <th className="px-3 py-3">Nominator</th>
                                        <th className="px-3 py-3">MLBB Account</th>
                                        <th className="px-3 py-3">Reason</th>
                                        <th className="px-3 py-3 text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-zinc-200">
                                    {(nominations.data ?? []).length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={6}
                                                className="px-3 py-8 text-center text-zinc-500"
                                            >
                                                No nominations found.
                                            </td>
                                        </tr>
                                    ) : (
                                        nominations.data.map((row) => (
                                            <tr
                                                key={row.id}
                                                className="hover:bg-white/[0.02]"
                                            >
                                                <td className="px-3 py-3">
                                                    <div className="font-semibold text-white">
                                                        {awardCategories[
                                                            row.award_id
                                                        ] ?? row.award_id}
                                                    </div>
                                                    <div className="text-[11px] uppercase text-zinc-500">
                                                        {row.award_type}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 font-semibold text-[#FBBF24]">
                                                    {row.nominee_name}
                                                </td>
                                                <td className="px-3 py-3">
                                                    {row.nominator_name}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-zinc-400">
                                                    <div className="font-medium text-zinc-200">
                                                        {row.ml_ign || '—'}
                                                    </div>
                                                    <div>
                                                        {row.ml_id}
                                                        {row.ml_server
                                                            ? ` (${row.ml_server})`
                                                            : ''}
                                                    </div>
                                                </td>
                                                <td className="max-w-xs px-3 py-3 text-xs text-zinc-300">
                                                    <p className="line-clamp-3">
                                                        {row.reason}
                                                    </p>
                                                </td>
                                                <td className="px-3 py-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteTarget({
                                                                type: 'nomination',
                                                                item: row,
                                                            })
                                                        }
                                                        className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:border-red-500/50 hover:text-red-400"
                                                        title="Delete nomination"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </SectionCard>
                ) : null}

                {/* TAB 4: VOTES LOG */}
                {activeTab === 'votes' ? (
                    <SectionCard
                        title="Recorded Votes (/MNA)"
                        subtitle="All verified MLBB votes cast on /MNA/v/Org and /MNA/v/Student."
                    >
                        <div className="mb-4 flex flex-wrap items-center gap-3">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyFilters(
                                        'votes',
                                        searchTerm,
                                        categoryFilter,
                                    );
                                }}
                                className="relative flex-1 min-w-[220px]"
                            >
                                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
                                <input
                                    type="text"
                                    value={searchTerm}
                                    onChange={(e) =>
                                        setSearchTerm(e.target.value)
                                    }
                                    placeholder="Search nominee, MLBB ID, or IGN..."
                                    className="w-full rounded-lg border border-white/10 bg-[#18181b] py-2 pl-9 pr-3 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                />
                            </form>

                            <select
                                value={categoryFilter}
                                onChange={(e) => {
                                    setCategoryFilter(e.target.value);
                                    applyFilters(
                                        'votes',
                                        searchTerm,
                                        e.target.value,
                                    );
                                }}
                                className="rounded-lg border border-white/10 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                <option value="all">
                                    All Voting Categories
                                </option>
                                {Object.entries(votingCategories).map(
                                    ([slug, label]) => (
                                        <option key={slug} value={slug}>
                                            {label}
                                        </option>
                                    ),
                                )}
                            </select>
                        </div>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead>
                                    <tr className="border-b border-white/10 text-xs uppercase tracking-wider text-[#FBBF24]">
                                        <th className="px-3 py-3">Category</th>
                                        <th className="px-3 py-3">Voted For</th>
                                        <th className="px-3 py-3">MLBB Account</th>
                                        <th className="px-3 py-3">Date</th>
                                        <th className="px-3 py-3 text-right">
                                            Action
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5 text-zinc-200">
                                    {(votes.data ?? []).length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={5}
                                                className="px-3 py-8 text-center text-zinc-500"
                                            >
                                                No votes recorded yet.
                                            </td>
                                        </tr>
                                    ) : (
                                        votes.data.map((row) => (
                                            <tr
                                                key={row.id}
                                                className="hover:bg-white/[0.02]"
                                            >
                                                <td className="px-3 py-3 font-medium text-white">
                                                    {votingCategories[
                                                        row.category
                                                    ] ?? row.category}
                                                </td>
                                                <td className="px-3 py-3 font-semibold text-[#FBBF24]">
                                                    {row.nominee_name}
                                                </td>
                                                <td className="px-3 py-3 text-xs text-zinc-400">
                                                    <div className="font-medium text-zinc-200">
                                                        {row.ml_ign || '—'}
                                                    </div>
                                                    <div>
                                                        {row.ml_id}
                                                        {row.ml_server
                                                            ? ` (${row.ml_server})`
                                                            : ''}
                                                    </div>
                                                </td>
                                                <td className="px-3 py-3 text-xs text-zinc-400">
                                                    {row.created_at
                                                        ? new Date(
                                                              row.created_at,
                                                          ).toLocaleString()
                                                        : '—'}
                                                </td>
                                                <td className="px-3 py-3 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setDeleteTarget({
                                                                type: 'vote',
                                                                item: row,
                                                            })
                                                        }
                                                        className="rounded-lg border border-white/10 p-1.5 text-zinc-400 transition hover:border-red-500/50 hover:text-red-400"
                                                        title="Delete vote"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </SectionCard>
                ) : null}
            </div>

            {/* Add / Edit Finalist Modal */}
            <BaseModal
                isOpen={modalOpen}
                onClose={() => setModalOpen(false)}
                title={editingNominee ? 'Edit Finalist' : 'Add Voting Finalist'}
                maxWidth="max-w-lg"
                footer={
                    <div className="flex justify-end gap-2.5">
                        <button
                            type="button"
                            onClick={() => setModalOpen(false)}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3f3f46]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={submitNominee}
                            disabled={nomineeForm.processing}
                            className="rounded-lg bg-[#FBBF24] px-5 py-2 text-sm font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                            {nomineeForm.processing
                                ? 'Saving...'
                                : editingNominee
                                  ? 'Save Changes'
                                  : 'Add Finalist'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={submitNominee} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Voting Category
                        </label>
                        <select
                            value={nomineeForm.data.category}
                            onChange={(e) =>
                                nomineeForm.setData('category', e.target.value)
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        >
                            {Object.entries(votingCategories).map(
                                ([slug, label]) => (
                                    <option key={slug} value={slug}>
                                        {label}
                                    </option>
                                ),
                            )}
                        </select>
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Finalist Name
                        </label>
                        <input
                            type="text"
                            required
                            value={nomineeForm.data.name}
                            onChange={(e) =>
                                nomineeForm.setData('name', e.target.value)
                            }
                            placeholder="e.g. Teletigers Esports Club or Juan Dela Cruz"
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                        {nomineeForm.errors.name ? (
                            <p className="mt-1 text-xs text-red-400">
                                {nomineeForm.errors.name}
                            </p>
                        ) : null}
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            School / Campus
                        </label>
                        <input
                            type="text"
                            value={nomineeForm.data.school}
                            onChange={(e) =>
                                nomineeForm.setData('school', e.target.value)
                            }
                            placeholder="e.g. University of Santo Tomas"
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-zinc-300">
                                Sort Order
                            </label>
                            <input
                                type="number"
                                min="0"
                                value={nomineeForm.data.sort_order}
                                onChange={(e) =>
                                    nomineeForm.setData(
                                        'sort_order',
                                        Number(e.target.value),
                                    )
                                }
                                className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                            />
                        </div>
                        <div className="flex items-end pb-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-zinc-200">
                                <input
                                    type="checkbox"
                                    checked={nomineeForm.data.is_active}
                                    onChange={(e) =>
                                        nomineeForm.setData(
                                            'is_active',
                                            e.target.checked,
                                        )
                                    }
                                    className="h-4 w-4 rounded border-white/20 bg-[#18181b] text-[#FBBF24] focus:ring-[#FBBF24]"
                                />
                                Active on ballot
                            </label>
                        </div>
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Photo / Logo (Optional)
                        </label>
                        <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                                nomineeForm.setData(
                                    'image',
                                    e.target.files?.[0] ?? null,
                                )
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-xs text-zinc-300 file:mr-3 file:rounded-md file:border-0 file:bg-[#FBBF24] file:px-3 file:py-1 file:text-xs file:font-bold file:text-black"
                        />
                    </div>
                </form>
            </BaseModal>

            {/* Delete Confirmation Modal */}
            <DeleteConfirmationModal
                isOpen={Boolean(deleteTarget)}
                onClose={() => setDeleteTarget(null)}
                onConfirm={confirmDelete}
                title="Confirm Removal"
                message={
                    deleteTarget?.type === 'nominee'
                        ? `Are you sure you want to delete finalist "${deleteTarget.item.name}"?`
                        : deleteTarget?.type === 'nomination'
                          ? `Remove this nomination for "${deleteTarget.item.nominee_name}"?`
                          : 'Remove this recorded vote?'
                }
            />
        </AdminLayout>
    );
}
