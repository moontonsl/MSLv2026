import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import UserCombobox from '@/Components/Admin/Workspace/UserCombobox';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
    formatActivityMessage,
    getInitials,
    getTitleBadgeClass,
    TITLE_COLOR_DOTS,
    WORKSPACE_ACCENTS,
} from '@/Components/Admin/Workspace/workspaceThemes';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    Crown,
    ExternalLink,
    Eye,
    FolderKanban,
    Globe2,
    Kanban,
    Layers,
    Lock,
    Plus,
    ShieldCheck,
    Star,
    Tag,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';

export default function WorkspaceIndex({
    workspaces = [],
    starredBoards = [],
    monitoring = null,
    isSuperAdmin = false,
    canCreateWorkspace = false,
    canMonitorAll = false,
    memberAccessRoles = ['member', 'viewer'],
    titleColors = ['sky', 'emerald', 'pink', 'violet', 'cyan', 'orange', 'amber', 'rose', 'zinc'],
    coverThemes = [],
}) {
    const { flash, errors } = usePage().props;

    const [createWsOpen, setCreateWsOpen] = useState(false);
    const [boardModalWorkspace, setBoardModalWorkspace] = useState(null);
    const [membersModalWorkspace, setMembersModalWorkspace] = useState(null);
    const [deleteWorkspaceTarget, setDeleteWorkspaceTarget] = useState(null);

    // Create Department form + combobox state
    const [selectedCreateLeader, setSelectedCreateLeader] = useState(null);

    const wsForm = useForm({
        name: '',
        description: '',
        accent_color: 'amber',
        team_leader_admin_user_id: null,
        team_leader_portal_user_id: null,
    });

    const boardForm = useForm({
        title: '',
        description: '',
        visibility: 'workspace',
        cover_theme: 'gold-obsidian',
        seed_default_lists: true,
    });

    // Manage Department Team & Titles modal state
    const [leaderCandidate, setLeaderCandidate] = useState(null);
    const [leaderSubmitting, setLeaderSubmitting] = useState(false);

    const [newTitleName, setNewTitleName] = useState('');
    const [newTitleColor, setNewTitleColor] = useState('sky');
    const [titleSubmitting, setTitleSubmitting] = useState(false);

    const [memberCandidate, setMemberCandidate] = useState(null);
    const [memberTitleMode, setMemberTitleMode] = useState('select'); // 'select' | 'custom'
    const [memberTitle, setMemberTitle] = useState('');
    const [memberCustomTitle, setMemberCustomTitle] = useState('');
    const [memberAccessRole, setMemberAccessRole] = useState('member');
    const [memberSubmitting, setMemberSubmitting] = useState(false);

    // Keep members modal synced with latest Inertia props
    const activeMembersWorkspace = membersModalWorkspace
        ? workspaces.find((w) => w.id === membersModalWorkspace.id) ??
          membersModalWorkspace
        : null;

    const openCreateDepartmentModal = () => {
        wsForm.reset();
        setSelectedCreateLeader(null);
        setCreateWsOpen(true);
    };

    const handleCreateWorkspace = (e) => {
        e.preventDefault();
        router.post(
            '/admin/workspaces',
            {
                name: wsForm.data.name,
                description: wsForm.data.description,
                accent_color: wsForm.data.accent_color,
                team_leader_admin_user_id:
                    selectedCreateLeader?.admin_user_id ?? null,
                team_leader_portal_user_id:
                    selectedCreateLeader?.admin_user_id
                        ? null
                        : selectedCreateLeader?.portal_user_id ?? null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setCreateWsOpen(false);
                    wsForm.reset();
                    setSelectedCreateLeader(null);
                },
            },
        );
    };

    const openBoardModal = (ws) => {
        setBoardModalWorkspace(ws);
        boardForm.reset();
        boardForm.setData({
            title: '',
            description: '',
            visibility: 'workspace',
            cover_theme: 'gold-obsidian',
            seed_default_lists: true,
        });
    };

    const handleCreateBoard = (e) => {
        e.preventDefault();
        if (!boardModalWorkspace) return;
        boardForm.post(`/admin/workspaces/${boardModalWorkspace.id}/boards`, {
            onSuccess: () => {
                setBoardModalWorkspace(null);
                boardForm.reset();
            },
        });
    };

    const openMembersModal = (ws) => {
        setMembersModalWorkspace(ws);
        setLeaderCandidate(null);
        setNewTitleName('');
        setNewTitleColor('sky');
        setMemberCandidate(null);
        const firstTitle = ws.titles?.[0]?.name ?? '';
        setMemberTitle(firstTitle);
        setMemberCustomTitle('');
        setMemberTitleMode(firstTitle ? 'select' : 'custom');
        setMemberAccessRole('member');
    };

    const handleAssignTeamLeader = (e) => {
        e.preventDefault();
        if (!activeMembersWorkspace || !leaderCandidate || leaderSubmitting) return;

        setLeaderSubmitting(true);
        router.post(
            `/admin/workspaces/${activeMembersWorkspace.id}/team-leader`,
            {
                admin_user_id: leaderCandidate.admin_user_id ?? null,
                portal_user_id: leaderCandidate.admin_user_id
                    ? null
                    : leaderCandidate.portal_user_id ?? null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setLeaderCandidate(null);
                },
                onFinish: () => setLeaderSubmitting(false),
            },
        );
    };

    const handleRemoveTeamLeader = () => {
        if (!activeMembersWorkspace || leaderSubmitting) return;
        setLeaderSubmitting(true);
        router.delete(
            `/admin/workspaces/${activeMembersWorkspace.id}/team-leader`,
            {
                preserveScroll: true,
                onFinish: () => setLeaderSubmitting(false),
            },
        );
    };

    const handleCreateTitle = (e) => {
        e.preventDefault();
        if (!activeMembersWorkspace || !newTitleName.trim() || titleSubmitting) return;

        const submittedName = newTitleName.trim();
        setTitleSubmitting(true);
        router.post(
            `/admin/workspaces/${activeMembersWorkspace.id}/titles`,
            {
                name: submittedName,
                color: newTitleColor,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setNewTitleName('');
                    if (!memberTitle) {
                        setMemberTitle(submittedName);
                        setMemberTitleMode('select');
                    }
                },
                onFinish: () => setTitleSubmitting(false),
            },
        );
    };

    const handleDeleteTitle = (titleId) => {
        if (!activeMembersWorkspace) return;
        router.delete(
            `/admin/workspaces/${activeMembersWorkspace.id}/titles/${titleId}`,
            { preserveScroll: true },
        );
    };

    const handleAddMember = (e) => {
        e.preventDefault();
        if (!activeMembersWorkspace || !memberCandidate || memberSubmitting) return;

        const resolvedTitle =
            memberTitleMode === 'custom'
                ? memberCustomTitle.trim()
                : (memberTitle || '').trim();

        if (!resolvedTitle) return;

        setMemberSubmitting(true);
        router.post(
            `/admin/workspaces/${activeMembersWorkspace.id}/members`,
            {
                admin_user_id: memberCandidate.admin_user_id ?? null,
                portal_user_id: memberCandidate.admin_user_id
                    ? null
                    : memberCandidate.portal_user_id ?? null,
                team_role: resolvedTitle,
                access_role: memberAccessRole,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setMemberCandidate(null);
                    setMemberCustomTitle('');
                },
                onFinish: () => setMemberSubmitting(false),
            },
        );
    };

    const handleUpdateMember = (wsId, member, nextAccess, nextTeam) => {
        router.patch(
            `/admin/workspaces/${wsId}/members/${member.id}`,
            { access_role: nextAccess, team_role: nextTeam },
            { preserveScroll: true },
        );
    };

    const handleRemoveMember = (wsId, memberId) => {
        router.delete(`/admin/workspaces/${wsId}/members/${memberId}`, {
            preserveScroll: true,
        });
    };

    const handleToggleStar = (e, board) => {
        e.preventDefault();
        e.stopPropagation();
        router.patch(
            `/admin/workspaces/${board.workspace_id}/boards/${board.id}/star`,
            {},
            { preserveScroll: true },
        );
    };

    const confirmDeleteWorkspace = () => {
        if (!deleteWorkspaceTarget) return;
        router.delete(`/admin/workspaces/${deleteWorkspaceTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteWorkspaceTarget(null),
        });
    };

    const firstError =
        errors?.member ||
        errors?.title ||
        errors?.team_role ||
        errors?.name ||
        null;

    return (
        <AdminLayout
            activeNavId="team-workspace"
            title="Team Workspace"
            subtitle="Department workspaces, Team Leaders, job descriptions, projects, and Admin monitoring."
        >
            <Head title="Team Workspace — Admin" />

            <div className="space-y-6">
                {/* Top Header Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        {canMonitorAll ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {isSuperAdmin
                                    ? 'Super Admin Governance Active'
                                    : 'Admin Monitoring Active'}
                            </span>
                        ) : null}
                    </div>

                    {canCreateWorkspace ? (
                        <button
                            type="button"
                            onClick={openCreateDepartmentModal}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#FBBF24] px-4 py-2.5 text-sm font-bold text-black transition hover:bg-[#FCD34D]"
                        >
                            <Plus className="h-4 w-4" />
                            New Department
                        </button>
                    ) : null}
                </div>

                {flash?.success ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                        {flash.success}
                    </div>
                ) : null}

                {firstError ? (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                        {firstError}
                    </div>
                ) : null}

                {/* Admin Monitoring Overview Strip */}
                {monitoring ? (
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold uppercase tracking-wider text-[#FBBF24]">
                                    Department Monitoring Overview
                                </h2>
                                <p className="text-xs text-zinc-400">
                                    Live snapshot across all departments, team
                                    leaders, job descriptions, and active
                                    projects.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {Object.entries(monitoring.role_counts ?? {})
                                    .length > 0 ? (
                                    Object.entries(monitoring.role_counts).map(
                                        ([role, count]) => (
                                            <span
                                                key={role}
                                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTitleBadgeClass(role)}`}
                                            >
                                                {role}
                                                <span className="rounded-full bg-black/40 px-1.5 py-0.2 text-[10px]">
                                                    {count}
                                                </span>
                                            </span>
                                        ),
                                    )
                                ) : (
                                    <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[11px] text-zinc-400">
                                        No assigned job descriptions yet
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Departments</span>
                                    <FolderKanban className="h-4 w-4 text-amber-400" />
                                </div>
                                <p className="mt-2 text-2xl font-bold text-white">
                                    {monitoring.total_workspaces}
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Active Projects</span>
                                    <Kanban className="h-4 w-4 text-sky-400" />
                                </div>
                                <p className="mt-2 text-2xl font-bold text-white">
                                    {monitoring.total_boards}
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Open Cards</span>
                                    <Layers className="h-4 w-4 text-emerald-400" />
                                </div>
                                <p className="mt-2 text-2xl font-bold text-white">
                                    {monitoring.open_cards}
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Overdue Tasks</span>
                                    <AlertTriangle className="h-4 w-4 text-rose-400" />
                                </div>
                                <p className="mt-2 text-2xl font-bold text-rose-400">
                                    {monitoring.overdue_cards}
                                </p>
                            </div>
                        </div>

                        {(monitoring.recent_activities ?? []).length > 0 ? (
                            <div className="border-t border-white/10 pt-3">
                                <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                                    <Activity className="h-3.5 w-3.5 text-[#FBBF24]" />
                                    Recent Team Activity
                                </div>
                                <div className="grid gap-1.5 md:grid-cols-2">
                                    {monitoring.recent_activities
                                        .slice(0, 6)
                                        .map((act) => (
                                            <div
                                                key={act.id}
                                                className="flex items-center justify-between gap-2 rounded-lg bg-white/[0.03] px-3 py-1.5 text-xs"
                                            >
                                                <span className="truncate text-zinc-300">
                                                    <strong className="text-white">
                                                        {act.actor_name}
                                                    </strong>{' '}
                                                    {formatActivityMessage(act)}
                                                    {act.board_title ? (
                                                        <span className="text-zinc-500">
                                                            {' '}
                                                            in {act.board_title}
                                                        </span>
                                                    ) : null}
                                                </span>
                                                <span className="shrink-0 text-[11px] text-zinc-500">
                                                    {act.created_at}
                                                </span>
                                            </div>
                                        ))}
                                </div>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                {/* Starred Projects */}
                {starredBoards.length > 0 ? (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-white">
                            <Star className="h-4 w-4 fill-[#FBBF24] text-[#FBBF24]" />
                            Starred Projects
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {starredBoards.map((board) => {
                                const theme =
                                    BOARD_COVER_THEMES[board.cover_theme] ??
                                    BOARD_COVER_THEMES['gold-obsidian'];
                                return (
                                    <a
                                        key={`star-${board.id}`}
                                        href={`/admin/workspaces/${board.workspace_id}/boards/${board.id}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className={`group relative flex h-32 flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-[#FBBF24]/60 ${theme.cardClass}`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                                                    {board.workspace_name}
                                                </p>
                                                <h3 className="mt-0.5 flex items-center gap-1.5 truncate text-base font-bold text-white group-hover:text-[#FBBF24]">
                                                    <span className="truncate">
                                                        {board.title}
                                                    </span>
                                                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-80" />
                                                </h3>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) =>
                                                    handleToggleStar(e, board)
                                                }
                                                className="rounded-lg p-1 text-[#FBBF24] hover:bg-white/10"
                                                title="Unstar project"
                                            >
                                                <Star className="h-4 w-4 fill-[#FBBF24]" />
                                            </button>
                                        </div>

                                        <div className="flex items-center justify-between text-xs text-zinc-400">
                                            <span className="inline-flex items-center gap-1">
                                                {board.visibility ===
                                                'private' ? (
                                                    <Lock className="h-3 w-3 text-amber-400" />
                                                ) : (
                                                    <Globe2 className="h-3 w-3" />
                                                )}
                                                {board.visibility === 'private'
                                                    ? 'Private'
                                                    : 'Department'}
                                            </span>
                                            <span>
                                                {board.cards_count} cards
                                            </span>
                                        </div>
                                    </a>
                                );
                            })}
                        </div>
                    </div>
                ) : null}

                {/* Departments / Workspaces List */}
                {workspaces.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-[#121216] p-12 text-center">
                        <FolderKanban className="mx-auto h-10 w-10 text-[#FBBF24]" />
                        <h3 className="mt-4 text-lg font-bold text-white">
                            No Departments Yet
                        </h3>
                        <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
                            Create a department workspace (e.g. Web Development,
                            Marketing &amp; Media, Esports Operations, Events),
                            assign 1 Team Leader, set up job descriptions, and
                            organize your team&apos;s projects.
                        </p>
                        {canCreateWorkspace ? (
                            <button
                                type="button"
                                onClick={openCreateDepartmentModal}
                                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FBBF24] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FCD34D]"
                            >
                                <Plus className="h-4 w-4" />
                                Create First Department
                            </button>
                        ) : null}
                    </div>
                ) : (
                    <div className="space-y-6">
                        {workspaces.map((ws) => (
                            <div
                                key={ws.id}
                                className="rounded-2xl border border-white/10 bg-[#121216] p-5"
                            >
                                {/* Department Header */}
                                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-4">
                                    <div className="flex items-start gap-3">
                                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FBBF24]/30 bg-[#FBBF24]/15 text-base font-extrabold text-[#FBBF24]">
                                            {getInitials(ws.name)}
                                        </div>
                                        <div>
                                            <div className="flex flex-wrap items-center gap-2">
                                                <h2 className="text-lg font-bold text-white">
                                                    {ws.name}
                                                </h2>

                                                {ws.team_leader ? (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                                                        <Crown className="h-3 w-3 text-[#FBBF24]" />
                                                        Team Leader:{' '}
                                                        {ws.team_leader.name}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/35 bg-rose-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-rose-300">
                                                        <AlertTriangle className="h-3 w-3" />
                                                        No Team Leader Assigned
                                                    </span>
                                                )}

                                                {ws.my_team_role &&
                                                ![
                                                    'team leader',
                                                    'super admin',
                                                    'super_admin',
                                                    'core admin',
                                                ].includes(
                                                    String(
                                                        ws.my_team_role,
                                                    ).toLowerCase(),
                                                ) ? (
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getTitleBadgeClass(ws.my_team_role, ws.titles)}`}
                                                    >
                                                        {ws.my_team_role}
                                                    </span>
                                                ) : null}
                                            </div>

                                            {ws.description ? (
                                                <p className="mt-1 text-xs text-zinc-400">
                                                    {ws.description}
                                                </p>
                                            ) : null}

                                            {(ws.titles ?? []).length > 0 ? (
                                                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                                    <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                                                        Job Descriptions:
                                                    </span>
                                                    {ws.titles.map((t) => (
                                                        <span
                                                            key={t.id}
                                                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${getTitleBadgeClass(t.name, ws.titles)}`}
                                                        >
                                                            {t.name}
                                                        </span>
                                                    ))}
                                                </div>
                                            ) : null}
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() => openMembersModal(ws)}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#18181d] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FBBF24]/50 hover:text-white"
                                        >
                                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            {ws.can_manage_department
                                                ? `Team & Job Descriptions (${ws.members.length})`
                                                : `Team (${ws.members.length})`}
                                        </button>

                                        {ws.can_edit ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    openBoardModal(ws)
                                                }
                                                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBBF24] px-3.5 py-2 text-xs font-bold text-black transition hover:bg-[#FCD34D]"
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                New Project
                                            </button>
                                        ) : null}

                                        {ws.can_manage_department ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDeleteWorkspaceTarget(ws)
                                                }
                                                title="Delete Department"
                                                className="rounded-xl border border-white/10 p-2 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        ) : null}
                                    </div>
                                </div>

                                {/* Projects Grid (Each project opens standalone in a new tab) */}
                                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    {ws.boards.map((board) => {
                                        const theme =
                                            BOARD_COVER_THEMES[
                                                board.cover_theme
                                            ] ??
                                            BOARD_COVER_THEMES['gold-obsidian'];
                                        return (
                                            <a
                                                key={board.id}
                                                href={`/admin/workspaces/${ws.id}/boards/${board.id}`}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className={`group relative flex h-36 flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-[#FBBF24]/60 ${theme.cardClass}`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h3 className="flex items-center gap-1.5 truncate text-base font-bold text-white group-hover:text-[#FBBF24]">
                                                            <span className="truncate">
                                                                {board.title}
                                                            </span>
                                                            <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-0 transition group-hover:opacity-80" />
                                                        </h3>
                                                        {board.description ? (
                                                            <p className="mt-1 line-clamp-2 text-xs text-zinc-400">
                                                                {
                                                                    board.description
                                                                }
                                                            </p>
                                                        ) : null}
                                                    </div>
                                                    <button
                                                        type="button"
                                                        onClick={(e) =>
                                                            handleToggleStar(
                                                                e,
                                                                board,
                                                            )
                                                        }
                                                        className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-[#FBBF24]"
                                                        title={
                                                            board.is_starred
                                                                ? 'Unstar project'
                                                                : 'Star project'
                                                        }
                                                    >
                                                        <Star
                                                            className={`h-4 w-4 ${board.is_starred ? 'fill-[#FBBF24] text-[#FBBF24]' : ''}`}
                                                        />
                                                    </button>
                                                </div>

                                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                                    <span className="inline-flex items-center gap-1">
                                                        {board.visibility ===
                                                        'private' ? (
                                                            <Lock className="h-3 w-3 text-amber-400" />
                                                        ) : (
                                                            <Globe2 className="h-3 w-3" />
                                                        )}
                                                        {board.visibility ===
                                                        'private'
                                                            ? 'Private'
                                                            : 'Department'}
                                                    </span>
                                                    <div className="flex items-center gap-2">
                                                        {!board.can_edit ? (
                                                            <span className="inline-flex items-center gap-1 text-[10px] text-violet-300">
                                                                <Eye className="h-3 w-3" />
                                                                View
                                                            </span>
                                                        ) : null}
                                                        <span className="rounded-md bg-black/40 px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                                                            {board.cards_count}{' '}
                                                            cards
                                                        </span>
                                                    </div>
                                                </div>
                                            </a>
                                        );
                                    })}

                                    {ws.can_edit ? (
                                        <button
                                            type="button"
                                            onClick={() => openBoardModal(ws)}
                                            className="flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] text-sm font-semibold text-zinc-400 transition hover:border-[#FBBF24]/50 hover:bg-[#FBBF24]/5 hover:text-[#FBBF24]"
                                        >
                                            <Plus className="h-5 w-5" />
                                            Create new project
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create New Department Modal (Super Admin ONLY) */}
            <BaseModal
                isOpen={createWsOpen}
                onClose={() => setCreateWsOpen(false)}
                title="Create New Department"
                maxWidth="max-w-xl"
                footer={
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setCreateWsOpen(false)}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3f3f46]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleCreateWorkspace}
                            disabled={wsForm.processing || !wsForm.data.name.trim()}
                            className="rounded-lg bg-[#FBBF24] px-5 py-2 text-sm font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                            {wsForm.processing
                                ? 'Creating...'
                                : 'Create Department'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={handleCreateWorkspace} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Department Name
                        </label>
                        <input
                            type="text"
                            required
                            value={wsForm.data.name}
                            onChange={(e) =>
                                wsForm.setData('name', e.target.value)
                            }
                            placeholder="e.g. Web Development, Creatives & Media, Esports Operations"
                            className="w-full rounded-xl border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Description (Optional)
                        </label>
                        <textarea
                            rows={2}
                            value={wsForm.data.description}
                            onChange={(e) =>
                                wsForm.setData('description', e.target.value)
                            }
                            placeholder="What teams, deliverables, or projects live in this department?"
                            className="w-full rounded-xl border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    {/* Assign 1 Team Leader via Combobox */}
                    <div>
                        <div className="mb-1 flex items-center justify-between gap-2">
                            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-300">
                                <Crown className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Assign Team Leader (Optional · 1 per Department)
                            </label>
                        </div>
                        <UserCombobox
                            value={selectedCreateLeader}
                            onChange={setSelectedCreateLeader}
                            placeholder="Search existing user or quick-create an outside hire..."
                        />
                        <p className="mt-1 text-[11px] text-zinc-500">
                            Job descriptions and department members can be
                            managed inside the department once a Team Leader is
                            assigned.
                        </p>
                    </div>

                    {/* Accent Color */}
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Accent Color
                        </label>
                        <div className="flex items-center gap-2 pt-1">
                            {WORKSPACE_ACCENTS.map((accent) => (
                                <button
                                    key={accent.id}
                                    type="button"
                                    onClick={() =>
                                        wsForm.setData(
                                            'accent_color',
                                            accent.id,
                                        )
                                    }
                                    className={`h-7 w-7 rounded-full ${accent.dot} transition ${
                                        wsForm.data.accent_color === accent.id
                                            ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121215]'
                                            : 'opacity-60 hover:opacity-100'
                                    }`}
                                    title={accent.label}
                                />
                            ))}
                        </div>
                    </div>
                </form>
            </BaseModal>

            {/* Create Project Modal */}
            <BaseModal
                isOpen={Boolean(boardModalWorkspace)}
                onClose={() => setBoardModalWorkspace(null)}
                title={`New Project in ${boardModalWorkspace?.name ?? ''}`}
                maxWidth="max-w-lg"
                footer={
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setBoardModalWorkspace(null)}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-sm font-semibold text-white hover:bg-[#3f3f46]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleCreateBoard}
                            disabled={boardForm.processing}
                            className="rounded-lg bg-[#FBBF24] px-5 py-2 text-sm font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                            {boardForm.processing
                                ? 'Creating...'
                                : 'Create Project'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={handleCreateBoard} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Project Name
                        </label>
                        <input
                            type="text"
                            required
                            value={boardForm.data.title}
                            onChange={(e) =>
                                boardForm.setData('title', e.target.value)
                            }
                            placeholder="e.g. MSL 2026 Website, Q1 Campaign Deliverables"
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Description (Optional)
                        </label>
                        <textarea
                            rows={2}
                            value={boardForm.data.description}
                            onChange={(e) =>
                                boardForm.setData('description', e.target.value)
                            }
                            placeholder="Scope, goals, or milestone summary..."
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div>
                        <label className="mb-1.5 block text-xs font-semibold text-zinc-300">
                            Cover Theme
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {coverThemes.map((key) => {
                                const t =
                                    BOARD_COVER_THEMES[key] ??
                                    BOARD_COVER_THEMES['gold-obsidian'];
                                const selected =
                                    boardForm.data.cover_theme === key;
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() =>
                                            boardForm.setData(
                                                'cover_theme',
                                                key,
                                            )
                                        }
                                        className={`h-11 rounded-xl bg-gradient-to-br ${t.swatch} transition ${
                                            selected
                                                ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#121215]'
                                                : 'opacity-75 hover:opacity-100'
                                        }`}
                                        title={t.label}
                                    />
                                );
                            })}
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-zinc-300">
                                Visibility
                            </label>
                            <select
                                value={boardForm.data.visibility}
                                onChange={(e) =>
                                    boardForm.setData(
                                        'visibility',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                <option value="workspace">
                                    Department (All department members)
                                </option>
                                <option value="private">
                                    Private (Project members &amp; Admins only)
                                </option>
                            </select>
                        </div>

                        <div className="flex items-end pb-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-200">
                                <input
                                    type="checkbox"
                                    checked={boardForm.data.seed_default_lists}
                                    onChange={(e) =>
                                        boardForm.setData(
                                            'seed_default_lists',
                                            e.target.checked,
                                        )
                                    }
                                    className="h-4 w-4 rounded border-white/20 bg-[#18181b] text-[#FBBF24]"
                                />
                                Add starter lists (Backlog → Done)
                            </label>
                        </div>
                    </div>
                </form>
            </BaseModal>

            {/* Department Team Leader, Job Descriptions & Members Modal */}
            <BaseModal
                isOpen={Boolean(activeMembersWorkspace)}
                onClose={() => setMembersModalWorkspace(null)}
                title={`Team & Job Descriptions — ${activeMembersWorkspace?.name ?? ''}`}
                maxWidth="max-w-2xl"
            >
                {activeMembersWorkspace ? (
                    <div className="space-y-6">
                        {/* STEP 1: DEPARTMENT TEAM LEADER (1 per Department) */}
                        <div className="space-y-3 rounded-xl border border-amber-400/25 bg-[#18181d] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                    <Crown className="h-4 w-4" />
                                    1. Department Team Leader (1 per Department)
                                </div>
                                <span className="text-[11px] text-zinc-400">
                                    Manages projects &amp; tasks
                                </span>
                            </div>

                            {activeMembersWorkspace.team_leader ? (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FBBF24] text-xs font-extrabold text-black">
                                            {getInitials(
                                                activeMembersWorkspace
                                                    .team_leader.name,
                                            )}
                                        </span>
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-1.5">
                                                <p className="truncate text-sm font-bold text-white">
                                                    {
                                                        activeMembersWorkspace
                                                            .team_leader.name
                                                    }
                                                </p>
                                                <span className="rounded-full border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                                                    Team Leader
                                                </span>
                                            </div>
                                            <p className="truncate text-xs text-zinc-300">
                                                {
                                                    activeMembersWorkspace
                                                        .team_leader.email
                                                }
                                            </p>
                                        </div>
                                    </div>
                                    {activeMembersWorkspace.can_manage_department ? (
                                        <button
                                            type="button"
                                            disabled={leaderSubmitting}
                                            onClick={handleRemoveTeamLeader}
                                            className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                        >
                                            Remove
                                        </button>
                                    ) : null}
                                </div>
                            ) : (
                                <div className="rounded-xl border border-dashed border-amber-400/30 bg-black/25 px-3.5 py-3 text-xs text-amber-200/90">
                                    No Team Leader assigned yet. Assign a Team
                                    Leader below to unlock job descriptions and
                                    adding department members.
                                </div>
                            )}

                            {activeMembersWorkspace.can_manage_department ? (
                                <form
                                    onSubmit={handleAssignTeamLeader}
                                    className="space-y-2.5 pt-1"
                                >
                                    <UserCombobox
                                        value={leaderCandidate}
                                        onChange={setLeaderCandidate}
                                        placeholder={
                                            activeMembersWorkspace.team_leader
                                                ? 'Search user to replace current Team Leader...'
                                                : 'Search existing account or quick-create outside hire...'
                                        }
                                    />
                                    <div className="flex justify-end">
                                        <button
                                            type="submit"
                                            disabled={
                                                !leaderCandidate ||
                                                leaderSubmitting
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-45"
                                        >
                                            <Crown className="h-3.5 w-3.5" />
                                            {leaderSubmitting
                                                ? 'Assigning...'
                                                : activeMembersWorkspace.team_leader
                                                  ? 'Replace Team Leader'
                                                  : 'Assign as Team Leader'}
                                        </button>
                                    </div>
                                </form>
                            ) : null}
                        </div>

                        {/* STEP 2: PER-DEPARTMENT JOB DESCRIPTIONS (Unlocked after Team Leader is assigned) */}
                        <div className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                                    <Tag className="h-4 w-4" />
                                    2. Department Job Descriptions
                                </div>
                                <span className="text-[11px] text-zinc-400">
                                    Job descriptions for{' '}
                                    {activeMembersWorkspace.name}
                                </span>
                            </div>

                            {(activeMembersWorkspace.titles ?? []).length >
                            0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {activeMembersWorkspace.titles.map((t) => (
                                        <span
                                            key={t.id}
                                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getTitleBadgeClass(t.name, activeMembersWorkspace.titles)}`}
                                        >
                                            {t.name}
                                            {activeMembersWorkspace.can_manage_department ? (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        handleDeleteTitle(t.id)
                                                    }
                                                    title="Delete job description"
                                                    className="rounded-full p-0.5 hover:bg-black/30"
                                                >
                                                    <X className="h-3 w-3" />
                                                </button>
                                            ) : null}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-zinc-400">
                                    No job descriptions created yet (e.g. UI/UX
                                    Designer, Backend Dev, Video Editor,
                                    Copywriter, Marshall).
                                </p>
                            )}

                            {activeMembersWorkspace.can_manage_department ? (
                                !activeMembersWorkspace.has_team_leader ? (
                                    <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                                        <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                                        <span>
                                            Assign a{' '}
                                            <strong>Team Leader</strong> in Step
                                            1 first before adding job
                                            descriptions.
                                        </span>
                                    </div>
                                ) : (
                                    <form
                                        onSubmit={handleCreateTitle}
                                        className="space-y-2.5 border-t border-white/10 pt-3"
                                    >
                                        <div className="flex flex-wrap items-center gap-2">
                                            <input
                                                type="text"
                                                value={newTitleName}
                                                onChange={(e) =>
                                                    setNewTitleName(
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder="New job description (e.g. UI/UX Designer, Backend Dev, Video Editor)..."
                                                className="min-w-[200px] flex-1 rounded-lg border border-white/15 bg-[#121216] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FBBF24]"
                                            />
                                            <button
                                                type="submit"
                                                disabled={
                                                    !newTitleName.trim() ||
                                                    titleSubmitting
                                                }
                                                className="shrink-0 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3.5 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30 disabled:opacity-45"
                                            >
                                                {titleSubmitting
                                                    ? 'Adding...'
                                                    : '+ Add Job Description'}
                                            </button>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-[10px] text-zinc-500">
                                                Badge color:
                                            </span>
                                            {titleColors.map((c) => (
                                                <button
                                                    key={c}
                                                    type="button"
                                                    onClick={() =>
                                                        setNewTitleColor(c)
                                                    }
                                                    className={`h-4 w-4 rounded-full ${TITLE_COLOR_DOTS[c] ?? 'bg-zinc-400'} transition ${
                                                        newTitleColor === c
                                                            ? 'ring-2 ring-white ring-offset-1 ring-offset-[#18181d]'
                                                            : 'opacity-55 hover:opacity-100'
                                                    }`}
                                                    title={c}
                                                />
                                            ))}
                                        </div>
                                    </form>
                                )
                            ) : null}
                        </div>

                        {/* STEP 3: DEPARTMENT MEMBERS (Unlocked ONLY after Team Leader is assigned) */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-200">
                                    <UserPlus className="h-4 w-4 text-[#FBBF24]" />
                                    3. Department Members
                                </div>
                                <span className="text-[11px] text-zinc-400">
                                    {
                                        activeMembersWorkspace.members.filter(
                                            (m) => !m.is_team_leader,
                                        ).length
                                    }{' '}
                                    members
                                </span>
                            </div>

                            {activeMembersWorkspace.can_manage_department ? (
                                !activeMembersWorkspace.has_team_leader ? (
                                    <div className="flex items-center gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs text-amber-200">
                                        <Lock className="h-4 w-4 shrink-0 text-amber-400" />
                                        <span>
                                            Assign a{' '}
                                            <strong>Team Leader</strong> in Step
                                            1 first before adding members to
                                            this department.
                                        </span>
                                    </div>
                                ) : (
                                    <form
                                        onSubmit={handleAddMember}
                                        className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4"
                                    >
                                        <UserCombobox
                                            value={memberCandidate}
                                            onChange={setMemberCandidate}
                                            excludeAdminIds={activeMembersWorkspace.members.map(
                                                (m) => m.admin_user_id,
                                            )}
                                            placeholder="Search member across all accounts or quick-create outside hire..."
                                        />

                                        <div className="grid gap-2.5 sm:grid-cols-2">
                                            {(
                                                activeMembersWorkspace.titles ??
                                                []
                                            ).length > 0 &&
                                            memberTitleMode === 'select' ? (
                                                <select
                                                    required
                                                    value={memberTitle}
                                                    onChange={(e) => {
                                                        if (
                                                            e.target.value ===
                                                            '__custom__'
                                                        ) {
                                                            setMemberTitleMode(
                                                                'custom',
                                                            );
                                                            setMemberCustomTitle(
                                                                '',
                                                            );
                                                        } else {
                                                            setMemberTitle(
                                                                e.target.value,
                                                            );
                                                        }
                                                    }}
                                                    className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                                >
                                                    <option value="">
                                                        Select job
                                                        description...
                                                    </option>
                                                    {activeMembersWorkspace.titles.map(
                                                        (t) => (
                                                            <option
                                                                key={t.id}
                                                                value={t.name}
                                                            >
                                                                {t.name}
                                                            </option>
                                                        ),
                                                    )}
                                                    <option value="__custom__">
                                                        + Type a new job
                                                        description...
                                                    </option>
                                                </select>
                                            ) : (
                                                <div className="flex gap-1.5">
                                                    <input
                                                        type="text"
                                                        required
                                                        value={
                                                            memberCustomTitle
                                                        }
                                                        onChange={(e) =>
                                                            setMemberCustomTitle(
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Job description (e.g. UI/UX Designer)"
                                                        className="w-full rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                                    />
                                                    {(
                                                        activeMembersWorkspace.titles ??
                                                        []
                                                    ).length > 0 ? (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                setMemberTitleMode(
                                                                    'select',
                                                                )
                                                            }
                                                            className="shrink-0 rounded-lg border border-white/10 px-2 text-[11px] text-zinc-400 hover:text-white"
                                                        >
                                                            List
                                                        </button>
                                                    ) : null}
                                                </div>
                                            )}

                                            <select
                                                value={memberAccessRole}
                                                onChange={(e) =>
                                                    setMemberAccessRole(
                                                        e.target.value,
                                                    )
                                                }
                                                className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                            >
                                                {memberAccessRoles.map((r) => (
                                                    <option key={r} value={r}>
                                                        Access:{' '}
                                                        {r === 'member'
                                                            ? 'Member (Can edit)'
                                                            : 'Viewer (Read-only)'}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={
                                                    !memberCandidate ||
                                                    memberSubmitting ||
                                                    (memberTitleMode ===
                                                    'custom'
                                                        ? !memberCustomTitle.trim()
                                                        : !memberTitle.trim())
                                                }
                                                className="rounded-lg bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-45"
                                            >
                                                {memberSubmitting
                                                    ? 'Adding...'
                                                    : 'Add Member'}
                                            </button>
                                        </div>
                                    </form>
                                )
                            ) : null}

                            {/* Members Roster */}
                            <div className="space-y-2">
                                {activeMembersWorkspace.members.filter(
                                    (m) => !m.is_team_leader,
                                ).length === 0 ? (
                                    <p className="rounded-xl border border-dashed border-white/10 px-4 py-5 text-center text-xs text-zinc-500">
                                        No members added to this department yet.
                                    </p>
                                ) : (
                                    activeMembersWorkspace.members
                                        .filter((m) => !m.is_team_leader)
                                        .map((m) => {
                                            const titleOptions = Array.from(
                                                new Set([
                                                    m.team_role,
                                                    ...(
                                                        activeMembersWorkspace.titles ??
                                                        []
                                                    ).map((t) => t.name),
                                                ]),
                                            ).filter(Boolean);

                                            return (
                                                <div
                                                    key={m.id}
                                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#18181d] px-3.5 py-2.5"
                                                >
                                                    <div className="flex min-w-0 items-center gap-3">
                                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/20 text-xs font-bold text-[#FBBF24]">
                                                            {getInitials(
                                                                m.name,
                                                            )}
                                                        </span>
                                                        <div className="min-w-0">
                                                            <p className="truncate text-sm font-semibold text-white">
                                                                {m.name}
                                                            </p>
                                                            <p className="truncate text-xs text-zinc-400">
                                                                {m.email}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2">
                                                        {activeMembersWorkspace.can_manage_department ? (
                                                            <>
                                                                <select
                                                                    value={
                                                                        m.team_role
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        handleUpdateMember(
                                                                            activeMembersWorkspace.id,
                                                                            m,
                                                                            m.access_role,
                                                                            e
                                                                                .target
                                                                                .value,
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-white/10 bg-[#121216] px-2 py-1 text-xs text-white"
                                                                >
                                                                    {titleOptions.map(
                                                                        (
                                                                            opt,
                                                                        ) => (
                                                                            <option
                                                                                key={
                                                                                    opt
                                                                                }
                                                                                value={
                                                                                    opt
                                                                                }
                                                                            >
                                                                                {
                                                                                    opt
                                                                                }
                                                                            </option>
                                                                        ),
                                                                    )}
                                                                </select>
                                                                <select
                                                                    value={
                                                                        m.access_role
                                                                    }
                                                                    onChange={(
                                                                        e,
                                                                    ) =>
                                                                        handleUpdateMember(
                                                                            activeMembersWorkspace.id,
                                                                            m,
                                                                            e
                                                                                .target
                                                                                .value,
                                                                            m.team_role,
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-white/10 bg-[#121216] px-2 py-1 text-xs uppercase text-white"
                                                                >
                                                                    {memberAccessRoles.map(
                                                                        (r) => (
                                                                            <option
                                                                                key={
                                                                                    r
                                                                                }
                                                                                value={
                                                                                    r
                                                                                }
                                                                            >
                                                                                {
                                                                                    r
                                                                                }
                                                                            </option>
                                                                        ),
                                                                    )}
                                                                </select>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        handleRemoveMember(
                                                                            activeMembersWorkspace.id,
                                                                            m.id,
                                                                        )
                                                                    }
                                                                    className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                                                                    title="Remove member"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </>
                                                        ) : (
                                                            <>
                                                                <span
                                                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTitleBadgeClass(m.team_role, activeMembersWorkspace.titles)}`}
                                                                >
                                                                    {
                                                                        m.team_role
                                                                    }
                                                                </span>
                                                                <span
                                                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ACCESS_ROLE_STYLES[m.access_role] ?? ''}`}
                                                                >
                                                                    {
                                                                        m.access_role
                                                                    }
                                                                </span>
                                                            </>
                                                        )}
                                                    </div>
                                                </div>
                                            );
                                        })
                                )}
                            </div>
                        </div>
                    </div>
                ) : null}
            </BaseModal>

            {/* Delete Department Confirmation */}
            <DeleteConfirmationModal
                isOpen={Boolean(deleteWorkspaceTarget)}
                onClose={() => setDeleteWorkspaceTarget(null)}
                onConfirm={confirmDeleteWorkspace}
                title="Delete Department"
                message={`Delete "${deleteWorkspaceTarget?.name ?? ''}" along with all its boards, lists, titles, and cards? This cannot be undone.`}
            />
        </AdminLayout>
    );
}
