import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
    formatActivityMessage,
    getInitials,
    TEAM_ROLE_STYLES,
    WORKSPACE_ACCENTS,
} from '@/Components/Admin/Workspace/workspaceThemes';
import AdminLayout from '@/Layouts/AdminLayout';
import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    Activity,
    AlertTriangle,
    Eye,
    FolderKanban,
    Globe2,
    Kanban,
    Layers,
    Lock,
    Plus,
    ShieldCheck,
    Star,
    Trash2,
    UserPlus,
    Users,
} from 'lucide-react';
import { useState } from 'react';

export default function WorkspaceIndex({
    workspaces = [],
    starredBoards = [],
    monitoring = null,
    staffUsers = [],
    canCreateWorkspace = false,
    canMonitorAll = false,
    teamRoles = [],
    accessRoles = [],
    coverThemes = [],
}) {
    const { flash } = usePage().props;

    const [createWsOpen, setCreateWsOpen] = useState(false);
    const [boardModalWorkspace, setBoardModalWorkspace] = useState(null);
    const [membersModalWorkspace, setMembersModalWorkspace] = useState(null);
    const [deleteWorkspaceTarget, setDeleteWorkspaceTarget] = useState(null);

    const wsForm = useForm({
        name: '',
        description: '',
        accent_color: 'amber',
        team_role: 'Team Lead',
    });

    const boardForm = useForm({
        title: '',
        description: '',
        visibility: 'workspace',
        cover_theme: 'gold-obsidian',
        seed_default_lists: true,
    });

    const memberForm = useForm({
        admin_user_id: '',
        access_role: 'member',
        team_role: 'Backend Dev',
    });

    const handleCreateWorkspace = (e) => {
        e.preventDefault();
        wsForm.post('/admin/workspaces', {
            preserveScroll: true,
            onSuccess: () => {
                setCreateWsOpen(false);
                wsForm.reset();
            },
        });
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

    const handleAddMember = (e) => {
        e.preventDefault();
        if (!membersModalWorkspace) return;
        memberForm.post(
            `/admin/workspaces/${membersModalWorkspace.id}/members`,
            {
                preserveScroll: true,
                onSuccess: () => {
                    memberForm.setData('admin_user_id', '');
                },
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

    // Keep members modal synced with latest Inertia props
    const activeMembersWorkspace = membersModalWorkspace
        ? workspaces.find((w) => w.id === membersModalWorkspace.id) ??
          membersModalWorkspace
        : null;

    return (
        <AdminLayout
            activeNavId="team-workspace"
            title="Team Workspace"
            subtitle="Trello-style workspaces, Kanban boards, role-based access, and Admin monitoring."
        >
            <Head title="Team Workspace — Admin" />

            <div className="space-y-6">
                {/* Top Header Actions */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                        {canMonitorAll ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-300">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                Admin Monitoring Active
                            </span>
                        ) : null}
                    </div>

                    {canCreateWorkspace ? (
                        <button
                            type="button"
                            onClick={() => setCreateWsOpen(true)}
                            className="inline-flex items-center gap-2 rounded-xl bg-[#FBBF24] px-4 py-2.5 text-sm font-bold text-black transition hover:bg-[#FCD34D]"
                        >
                            <Plus className="h-4 w-4" />
                            New Workspace
                        </button>
                    ) : null}
                </div>

                {flash?.success ? (
                    <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
                        {flash.success}
                    </div>
                ) : null}

                {/* Admin Monitoring Overview Strip */}
                {monitoring ? (
                    <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h2 className="text-sm font-bold uppercase tracking-wider text-[#FBBF24]">
                                    Admin Monitoring Overview
                                </h2>
                                <p className="text-xs text-zinc-400">
                                    Live snapshot across all team workspaces,
                                    boards, and engineering roles.
                                </p>
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                                {teamRoles.map((role) => (
                                    <span
                                        key={role}
                                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TEAM_ROLE_STYLES[role] ?? 'border-white/15 bg-white/5 text-zinc-300'}`}
                                    >
                                        {role}
                                        <span className="rounded-full bg-black/40 px-1.5 py-0.2 text-[10px]">
                                            {monitoring.role_counts?.[role] ??
                                                0}
                                        </span>
                                    </span>
                                ))}
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Workspaces</span>
                                    <FolderKanban className="h-4 w-4 text-amber-400" />
                                </div>
                                <p className="mt-2 text-2xl font-bold text-white">
                                    {monitoring.total_workspaces}
                                </p>
                            </div>
                            <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div className="flex items-center justify-between text-xs text-zinc-400">
                                    <span>Active Boards</span>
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

                {/* Starred Boards */}
                {starredBoards.length > 0 ? (
                    <div className="space-y-3">
                        <div className="flex items-center gap-2 text-sm font-bold text-white">
                            <Star className="h-4 w-4 fill-[#FBBF24] text-[#FBBF24]" />
                            Starred Boards
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            {starredBoards.map((board) => {
                                const theme =
                                    BOARD_COVER_THEMES[board.cover_theme] ??
                                    BOARD_COVER_THEMES['gold-obsidian'];
                                return (
                                    <Link
                                        key={`star-${board.id}`}
                                        href={`/admin/workspaces/${board.workspace_id}/boards/${board.id}`}
                                        className={`group relative flex h-32 flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-[#FBBF24]/60 ${theme.cardClass}`}
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="truncate text-[11px] font-medium uppercase tracking-wider text-zinc-400">
                                                    {board.workspace_name}
                                                </p>
                                                <h3 className="mt-0.5 truncate text-base font-bold text-white group-hover:text-[#FBBF24]">
                                                    {board.title}
                                                </h3>
                                            </div>
                                            <button
                                                type="button"
                                                onClick={(e) =>
                                                    handleToggleStar(e, board)
                                                }
                                                className="rounded-lg p-1 text-[#FBBF24] hover:bg-white/10"
                                                title="Unstar board"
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
                                                    : 'Workspace'}
                                            </span>
                                            <span>
                                                {board.cards_count} cards
                                            </span>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </div>
                ) : null}

                {/* Workspaces List */}
                {workspaces.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-[#121216] p-12 text-center">
                        <FolderKanban className="mx-auto h-10 w-10 text-[#FBBF24]" />
                        <h3 className="mt-4 text-lg font-bold text-white">
                            No Workspaces Yet
                        </h3>
                        <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
                            Create your first Trello-style workspace to organize
                            sprints, assign Team Leads, Backend/Frontend Devs,
                            and UI/UX Designers, and track progress in real
                            time.
                        </p>
                        {canCreateWorkspace ? (
                            <button
                                type="button"
                                onClick={() => setCreateWsOpen(true)}
                                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FBBF24] px-5 py-2.5 text-sm font-bold text-black hover:bg-[#FCD34D]"
                            >
                                <Plus className="h-4 w-4" />
                                Create First Workspace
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
                                {/* Workspace Header */}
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
                                                {ws.my_access_role ? (
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ACCESS_ROLE_STYLES[ws.my_access_role] ?? ''}`}
                                                    >
                                                        {ws.my_access_role}
                                                    </span>
                                                ) : null}
                                                {ws.my_team_role ? (
                                                    <span
                                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TEAM_ROLE_STYLES[ws.my_team_role] ?? ''}`}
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
                                        </div>
                                    </div>

                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setMembersModalWorkspace(ws)
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#18181d] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FBBF24]/50 hover:text-white"
                                        >
                                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            Members ({ws.members.length})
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
                                                New Board
                                            </button>
                                        ) : null}

                                        {ws.can_manage ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setDeleteWorkspaceTarget(ws)
                                                }
                                                title="Delete Workspace"
                                                className="rounded-xl border border-white/10 p-2 text-zinc-400 transition hover:border-rose-500/40 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-4 w-4" />
                                            </button>
                                        ) : null}
                                    </div>
                                </div>

                                {/* Boards Grid */}
                                <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    {ws.boards.map((board) => {
                                        const theme =
                                            BOARD_COVER_THEMES[
                                                board.cover_theme
                                            ] ??
                                            BOARD_COVER_THEMES['gold-obsidian'];
                                        return (
                                            <Link
                                                key={board.id}
                                                href={`/admin/workspaces/${ws.id}/boards/${board.id}`}
                                                className={`group relative flex h-36 flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-[#FBBF24]/60 ${theme.cardClass}`}
                                            >
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h3 className="truncate text-base font-bold text-white group-hover:text-[#FBBF24]">
                                                            {board.title}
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
                                                                ? 'Unstar'
                                                                : 'Star board'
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
                                                            : 'Workspace'}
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
                                            </Link>
                                        );
                                    })}

                                    {ws.can_edit ? (
                                        <button
                                            type="button"
                                            onClick={() => openBoardModal(ws)}
                                            className="flex h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] text-sm font-semibold text-zinc-400 transition hover:border-[#FBBF24]/50 hover:bg-[#FBBF24]/5 hover:text-[#FBBF24]"
                                        >
                                            <Plus className="h-5 w-5" />
                                            Create new board
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Create Workspace Modal */}
            <BaseModal
                isOpen={createWsOpen}
                onClose={() => setCreateWsOpen(false)}
                title="Create New Workspace"
                maxWidth="max-w-lg"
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
                            disabled={wsForm.processing}
                            className="rounded-lg bg-[#FBBF24] px-5 py-2 text-sm font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                            {wsForm.processing
                                ? 'Creating...'
                                : 'Create Workspace'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={handleCreateWorkspace} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Workspace Name
                        </label>
                        <input
                            type="text"
                            required
                            value={wsForm.data.name}
                            onChange={(e) =>
                                wsForm.setData('name', e.target.value)
                            }
                            placeholder="e.g. MSL Platform Engineering"
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Description (Optional)
                        </label>
                        <textarea
                            rows={3}
                            value={wsForm.data.description}
                            onChange={(e) =>
                                wsForm.setData('description', e.target.value)
                            }
                            placeholder="What projects or teams live in this workspace?"
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="mb-1 block text-xs font-semibold text-zinc-300">
                                Your Team Role
                            </label>
                            <select
                                value={wsForm.data.team_role}
                                onChange={(e) =>
                                    wsForm.setData('team_role', e.target.value)
                                }
                                className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                            >
                                {teamRoles.map((role) => (
                                    <option key={role} value={role}>
                                        {role}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold text-zinc-300">
                                Accent Color
                            </label>
                            <div className="flex items-center gap-2 pt-2">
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
                                            wsForm.data.accent_color ===
                                            accent.id
                                                ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121215]'
                                                : 'opacity-60 hover:opacity-100'
                                        }`}
                                        title={accent.label}
                                    />
                                ))}
                            </div>
                        </div>
                    </div>
                </form>
            </BaseModal>

            {/* Create Board Modal */}
            <BaseModal
                isOpen={Boolean(boardModalWorkspace)}
                onClose={() => setBoardModalWorkspace(null)}
                title={`New Board in ${boardModalWorkspace?.name ?? ''}`}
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
                                : 'Create Board'}
                        </button>
                    </div>
                }
            >
                <form onSubmit={handleCreateBoard} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Board Title
                        </label>
                        <input
                            type="text"
                            required
                            value={boardForm.data.title}
                            onChange={(e) =>
                                boardForm.setData('title', e.target.value)
                            }
                            placeholder="e.g. Sprint 12 — Web & API Roadmap"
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
                            placeholder="Scope or sprint objective..."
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
                                    Workspace (All workspace members)
                                </option>
                                <option value="private">
                                    Private (Board members & Admins only)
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

            {/* Workspace Members Modal */}
            <BaseModal
                isOpen={Boolean(activeMembersWorkspace)}
                onClose={() => setMembersModalWorkspace(null)}
                title={`Members — ${activeMembersWorkspace?.name ?? ''}`}
                maxWidth="max-w-2xl"
            >
                {activeMembersWorkspace ? (
                    <div className="space-y-5">
                        {activeMembersWorkspace.can_manage ? (
                            <form
                                onSubmit={handleAddMember}
                                className="rounded-xl border border-white/10 bg-[#18181d] p-4 space-y-3"
                            >
                                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                    <UserPlus className="h-4 w-4" />
                                    Add / Assign Team Member
                                </div>
                                <div className="grid gap-2.5 sm:grid-cols-3">
                                    <select
                                        required
                                        value={memberForm.data.admin_user_id}
                                        onChange={(e) =>
                                            memberForm.setData(
                                                'admin_user_id',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    >
                                        <option value="">
                                            Select staff account...
                                        </option>
                                        {staffUsers.map((u) => (
                                            <option key={u.id} value={u.id}>
                                                {u.name} ({u.email})
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={memberForm.data.team_role}
                                        onChange={(e) =>
                                            memberForm.setData(
                                                'team_role',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    >
                                        {teamRoles.map((r) => (
                                            <option key={r} value={r}>
                                                {r}
                                            </option>
                                        ))}
                                    </select>

                                    <select
                                        value={memberForm.data.access_role}
                                        onChange={(e) =>
                                            memberForm.setData(
                                                'access_role',
                                                e.target.value,
                                            )
                                        }
                                        className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    >
                                        {accessRoles.map((r) => (
                                            <option key={r} value={r}>
                                                Access: {r}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        type="submit"
                                        disabled={memberForm.processing}
                                        className="rounded-lg bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                                    >
                                        Add Member
                                    </button>
                                </div>
                            </form>
                        ) : null}

                        <div className="space-y-2">
                            {activeMembersWorkspace.members.map((m) => (
                                <div
                                    key={m.id}
                                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#18181d] px-3.5 py-2.5"
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/20 text-xs font-bold text-[#FBBF24]">
                                            {getInitials(m.name)}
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
                                        {activeMembersWorkspace.can_manage ? (
                                            <>
                                                <select
                                                    value={m.team_role}
                                                    onChange={(e) =>
                                                        handleUpdateMember(
                                                            activeMembersWorkspace.id,
                                                            m,
                                                            m.access_role,
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="rounded-lg border border-white/10 bg-[#121216] px-2 py-1 text-xs text-white"
                                                >
                                                    {teamRoles.map((r) => (
                                                        <option
                                                            key={r}
                                                            value={r}
                                                        >
                                                            {r}
                                                        </option>
                                                    ))}
                                                </select>
                                                <select
                                                    value={m.access_role}
                                                    onChange={(e) =>
                                                        handleUpdateMember(
                                                            activeMembersWorkspace.id,
                                                            m,
                                                            e.target.value,
                                                            m.team_role,
                                                        )
                                                    }
                                                    className="rounded-lg border border-white/10 bg-[#121216] px-2 py-1 text-xs uppercase text-white"
                                                >
                                                    {accessRoles.map((r) => (
                                                        <option
                                                            key={r}
                                                            value={r}
                                                        >
                                                            {r}
                                                        </option>
                                                    ))}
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
                                                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${TEAM_ROLE_STYLES[m.team_role] ?? ''}`}
                                                >
                                                    {m.team_role}
                                                </span>
                                                <span
                                                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ACCESS_ROLE_STYLES[m.access_role] ?? ''}`}
                                                >
                                                    {m.access_role}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}
            </BaseModal>

            {/* Delete Workspace Confirmation */}
            <DeleteConfirmationModal
                isOpen={Boolean(deleteWorkspaceTarget)}
                onClose={() => setDeleteWorkspaceTarget(null)}
                onConfirm={confirmDeleteWorkspace}
                title="Delete Workspace"
                message={`Delete "${deleteWorkspaceTarget?.name ?? ''}" along with all its boards, lists, and cards? This cannot be undone.`}
            />
        </AdminLayout>
    );
}
