import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import UserCombobox from '@/Components/Admin/Workspace/UserCombobox';
import WorkspaceOverviewPanel from '@/Components/Admin/Workspace/WorkspaceOverviewPanel';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
    getInitials,
    getTitleBadgeClass,
    TITLE_COLOR_DOTS,
} from '@/Components/Admin/Workspace/workspaceThemes';
import MainLayout from '@/Layouts/MainLayout';
import { Head, router, usePage } from '@inertiajs/react';
import {
    Crown,
    ExternalLink,
    Eye,
    FolderKanban,
    Globe2,
    Lock,
    Star,
    Tag,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';

export default function PortalTeamWorkspace({
    workspaces = [],
    starredBoards = [],
    overview = null,
    actorRole = 'member',
    projectUrlPrefix = '/team-workspace',
    memberAccessRoles = ['member', 'viewer'],
    titleColors = ['sky', 'emerald', 'pink', 'violet', 'cyan', 'orange', 'amber', 'rose', 'zinc'],
}) {
    const { flash, errors } = usePage().props;

    const [rosterWorkspace, setRosterWorkspace] = useState(null);
    const [newTitleName, setNewTitleName] = useState('');
    const [newTitleColor, setNewTitleColor] = useState('sky');
    const [titleSubmitting, setTitleSubmitting] = useState(false);

    const [memberCandidate, setMemberCandidate] = useState(null);
    const [memberTitleMode, setMemberTitleMode] = useState('select');
    const [memberTitle, setMemberTitle] = useState('');
    const [memberCustomTitle, setMemberCustomTitle] = useState('');
    const [memberAccessRole, setMemberAccessRole] = useState('member');
    const [memberSubmitting, setMemberSubmitting] = useState(false);
    const [pendingDelete, setPendingDelete] = useState(null);

    const activeRosterWorkspace = rosterWorkspace
        ? workspaces.find((w) => w.id === rosterWorkspace.id) ?? rosterWorkspace
        : null;

    const openTeamModal = (ws) => {
        setRosterWorkspace(ws);
        setNewTitleName('');
        setNewTitleColor('sky');
        setMemberCandidate(null);
        const firstTitle = ws.titles?.[0]?.name ?? '';
        setMemberTitle(firstTitle);
        setMemberCustomTitle('');
        setMemberTitleMode(firstTitle ? 'select' : 'custom');
        setMemberAccessRole('member');
    };

    const handleCreateTitle = (e) => {
        e.preventDefault();
        if (!activeRosterWorkspace || !newTitleName.trim() || titleSubmitting)
            return;

        const submittedName = newTitleName.trim();
        setTitleSubmitting(true);
        router.post(
            `${projectUrlPrefix}/${activeRosterWorkspace.id}/titles`,
            { name: submittedName, color: newTitleColor },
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
        if (!activeRosterWorkspace) return;
        router.delete(
            `${projectUrlPrefix}/${activeRosterWorkspace.id}/titles/${titleId}`,
            { preserveScroll: true },
        );
    };

    const handleAddMember = (e) => {
        e.preventDefault();
        if (!activeRosterWorkspace || !memberCandidate || memberSubmitting)
            return;

        const resolvedTitle =
            memberTitleMode === 'custom'
                ? memberCustomTitle.trim()
                : (memberTitle || '').trim();

        if (!resolvedTitle) return;

        setMemberSubmitting(true);
        router.post(
            `${projectUrlPrefix}/${activeRosterWorkspace.id}/members`,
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
            `${projectUrlPrefix}/${wsId}/members/${member.id}`,
            { access_role: nextAccess, team_role: nextTeam },
            { preserveScroll: true },
        );
    };

    const handleRemoveMember = (wsId, memberId) => {
        router.delete(`${projectUrlPrefix}/${wsId}/members/${memberId}`, {
            preserveScroll: true,
        });
    };

    const handleConfirmPendingDelete = () => {
        if (!pendingDelete) return;
        const target = pendingDelete;
        setPendingDelete(null);
        if (target.type === 'title') {
            handleDeleteTitle(target.titleId);
        } else if (target.type === 'member') {
            handleRemoveMember(target.wsId, target.memberId);
        }
    };

    const handleToggleStar = (e, board) => {
        e.preventDefault();
        e.stopPropagation();
        router.patch(
            `${projectUrlPrefix}/${board.workspace_id}/boards/${board.id}/star`,
            {},
            { preserveScroll: true },
        );
    };

    const isTeamLeader = actorRole === 'team_leader';
    const firstError =
        errors?.member || errors?.title || errors?.team_role || null;

    return (
        <MainLayout>
            <Head title="Team Workspace" />

            <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
                {/* Page Header */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="font-heading text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                            Team Workspace
                        </h1>
                        <p className="mt-1 text-sm text-zinc-400">
                            {isTeamLeader
                                ? 'Manage your team members, monitor workload, review submitted tasks, and open assigned projects.'
                                : 'Track your assigned tasks and open your assigned projects.'}
                        </p>
                    </div>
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

                {/* Role-specific Overview (Member: My Projects Overview | Team Leader: Team Overview) */}
                <WorkspaceOverviewPanel overview={overview} />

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
                                        href={`${projectUrlPrefix}/${board.workspace_id}/boards/${board.id}`}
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
                                                {board.cards_count} tasks
                                            </span>
                                        </div>
                                    </a>
                                );
                            })}
                        </div>
                    </div>
                ) : null}

                {/* Assigned Departments & Projects (NO New Project button!) */}
                {workspaces.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-white/15 bg-[#121216] p-12 text-center">
                        <FolderKanban className="mx-auto h-10 w-10 text-[#FBBF24]" />
                        <h3 className="mt-4 text-lg font-bold text-white">
                            No Assigned Projects Yet
                        </h3>
                        <p className="mx-auto mt-1 max-w-md text-sm text-zinc-400">
                            Once a Super Admin assigns you to a department
                            project, it will appear here.
                        </p>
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
                                                ) : null}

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

                                            {ws.can_manage_members &&
                                            (ws.titles ?? []).length > 0 ? (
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

                                    {ws.can_manage_members ? (
                                        <button
                                            type="button"
                                            onClick={() => openTeamModal(ws)}
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-[#FBBF24]/40 bg-[#FBBF24]/10 px-3.5 py-2 text-xs font-bold text-[#FBBF24] transition hover:bg-[#FBBF24] hover:text-black"
                                        >
                                            <UserPlus className="h-3.5 w-3.5" />
                                            Manage Team ({ws.members.length})
                                        </button>
                                    ) : null}
                                </div>

                                {/* Assigned Projects Grid (Opens standalone in new tab, NO New Project button) */}
                                {ws.boards.length === 0 ? (
                                    <p className="mt-4 rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-xs text-zinc-500">
                                        No active projects in {ws.name} yet.
                                    </p>
                                ) : (
                                    <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                        {ws.boards.map((board) => {
                                            const theme =
                                                BOARD_COVER_THEMES[
                                                    board.cover_theme
                                                ] ??
                                                BOARD_COVER_THEMES[
                                                    'gold-obsidian'
                                                ];
                                            return (
                                                <a
                                                    key={board.id}
                                                    href={`${projectUrlPrefix}/${ws.id}/boards/${board.id}`}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={`group relative flex h-36 flex-col justify-between rounded-2xl border p-4 transition hover:-translate-y-0.5 hover:border-[#FBBF24]/60 ${theme.cardClass}`}
                                                >
                                                    <div className="flex items-start justify-between gap-2">
                                                        <div className="min-w-0">
                                                            <h3 className="flex items-center gap-1.5 truncate text-base font-bold text-white group-hover:text-[#FBBF24]">
                                                                <span className="truncate">
                                                                    {
                                                                        board.title
                                                                    }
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
                                                                {
                                                                    board.cards_count
                                                                }{' '}
                                                                tasks
                                                            </span>
                                                        </div>
                                                    </div>
                                                </a>
                                            );
                                        })}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Team Leader: Manage Team & Job Descriptions Modal */}
            <BaseModal
                isOpen={Boolean(activeRosterWorkspace)}
                onClose={() => setRosterWorkspace(null)}
                title={`Manage Team — ${activeRosterWorkspace?.name ?? ''}`}
                maxWidth="max-w-2xl"
            >
                {activeRosterWorkspace ? (
                    <div className="space-y-5">
                        {/* Job Descriptions */}
                        <div className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                                <Tag className="h-4 w-4" />
                                Job Descriptions
                            </div>

                            {(activeRosterWorkspace.titles ?? []).length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {activeRosterWorkspace.titles.map((t) => (
                                        <span
                                            key={t.id}
                                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${getTitleBadgeClass(t.name, activeRosterWorkspace.titles)}`}
                                        >
                                            {t.name}
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPendingDelete({
                                                        type: 'title',
                                                        titleId: t.id,
                                                        message: `Delete job description "${t.name}"?`,
                                                    })
                                                }
                                                className="rounded-full p-0.5 hover:bg-black/30"
                                            >
                                                <X className="h-3 w-3" />
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-zinc-400">
                                    Add job descriptions for your team (e.g.
                                    Backend Dev, Frontend Dev, UI/UX Designer).
                                </p>
                            )}

                            <form
                                onSubmit={handleCreateTitle}
                                className="space-y-2 border-t border-white/10 pt-3"
                            >
                                <div className="flex flex-wrap items-center gap-2">
                                    <input
                                        type="text"
                                        value={newTitleName}
                                        onChange={(e) =>
                                            setNewTitleName(e.target.value)
                                        }
                                        placeholder="New job description..."
                                        className="min-w-[180px] flex-1 rounded-lg border border-white/15 bg-[#121216] px-3 py-1.5 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    />
                                    <button
                                        type="submit"
                                        disabled={
                                            !newTitleName.trim() ||
                                            titleSubmitting
                                        }
                                        className="shrink-0 rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-xs font-bold text-sky-200 hover:bg-sky-500/30 disabled:opacity-45"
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
                                            onClick={() => setNewTitleColor(c)}
                                            className={`h-4 w-4 rounded-full ${TITLE_COLOR_DOTS[c] ?? 'bg-zinc-400'} transition ${
                                                newTitleColor === c
                                                    ? 'ring-2 ring-white ring-offset-1 ring-offset-[#18181d]'
                                                    : 'opacity-55 hover:opacity-100'
                                            }`}
                                        />
                                    ))}
                                </div>
                            </form>
                        </div>

                        {/* Add Member Form */}
                        <form
                            onSubmit={handleAddMember}
                            className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4"
                        >
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                <UserPlus className="h-4 w-4" />
                                Add Team Member
                            </div>

                            <UserCombobox
                                value={memberCandidate}
                                onChange={setMemberCandidate}
                                apiPrefix={projectUrlPrefix}
                                excludeAdminIds={activeRosterWorkspace.members.map(
                                    (m) => m.admin_user_id,
                                )}
                                placeholder="Search user across all accounts or quick-create outside hire..."
                            />

                            <div className="grid gap-2.5 sm:grid-cols-2">
                                {(activeRosterWorkspace.titles ?? []).length >
                                    0 && memberTitleMode === 'select' ? (
                                    <select
                                        required
                                        value={memberTitle}
                                        onChange={(e) => {
                                            if (
                                                e.target.value === '__custom__'
                                            ) {
                                                setMemberTitleMode('custom');
                                                setMemberCustomTitle('');
                                            } else {
                                                setMemberTitle(e.target.value);
                                            }
                                        }}
                                        className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    >
                                        <option value="">
                                            Select job description...
                                        </option>
                                        {activeRosterWorkspace.titles.map(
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
                                            + Type a new job description...
                                        </option>
                                    </select>
                                ) : (
                                    <div className="flex gap-1.5">
                                        <input
                                            type="text"
                                            required
                                            value={memberCustomTitle}
                                            onChange={(e) =>
                                                setMemberCustomTitle(
                                                    e.target.value,
                                                )
                                            }
                                            placeholder="Job description (e.g. Backend Dev)"
                                            className="w-full rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                        />
                                        {(activeRosterWorkspace.titles ?? [])
                                            .length > 0 ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setMemberTitleMode('select')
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
                                        setMemberAccessRole(e.target.value)
                                    }
                                    className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                >
                                    {memberAccessRoles.map((r) => (
                                        <option key={r} value={r}>
                                            Access:{' '}
                                            {r === 'member'
                                                ? 'Member (Can work on tasks)'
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
                                        (memberTitleMode === 'custom'
                                            ? !memberCustomTitle.trim()
                                            : !memberTitle.trim())
                                    }
                                    className="rounded-lg bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:opacity-45"
                                >
                                    {memberSubmitting
                                        ? 'Adding...'
                                        : 'Add Member'}
                                </button>
                            </div>
                        </form>

                        {/* Current Team Roster */}
                        <div className="space-y-2">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                                <Users className="h-4 w-4 text-[#FBBF24]" />
                                Current Team (
                                {(activeRosterWorkspace.members ?? []).length})
                            </div>

                            {(activeRosterWorkspace.members ?? []).map((m) => {
                                const titleOptions = Array.from(
                                    new Set([
                                        m.team_role,
                                        ...(
                                            activeRosterWorkspace.titles ?? []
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

                                        {m.is_team_leader ? (
                                            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                                                <Crown className="h-3 w-3 text-[#FBBF24]" />
                                                Team Leader
                                            </span>
                                        ) : (
                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={m.team_role}
                                                    onChange={(e) =>
                                                        handleUpdateMember(
                                                            activeRosterWorkspace.id,
                                                            m,
                                                            m.access_role,
                                                            e.target.value,
                                                        )
                                                    }
                                                    className="rounded-lg border border-white/10 bg-[#121216] px-2 py-1 text-xs text-white"
                                                >
                                                    {titleOptions.map((opt) => (
                                                        <option
                                                            key={opt}
                                                            value={opt}
                                                        >
                                                            {opt}
                                                        </option>
                                                    ))}
                                                </select>
                                                <select
                                                    value={m.access_role}
                                                    onChange={(e) =>
                                                        handleUpdateMember(
                                                            activeRosterWorkspace.id,
                                                            m,
                                                            e.target.value,
                                                            m.team_role,
                                                        )
                                                    }
                                                    className={`rounded-lg border px-2 py-1 text-xs font-semibold ${ACCESS_ROLE_STYLES[m.access_role] ?? 'border-white/10 bg-[#121216] text-white'}`}
                                                >
                                                    {memberAccessRoles.map(
                                                        (r) => (
                                                            <option
                                                                key={r}
                                                                value={r}
                                                            >
                                                                {r}
                                                            </option>
                                                        ),
                                                    )}
                                                </select>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setPendingDelete({
                                                            type: 'member',
                                                            wsId: activeRosterWorkspace.id,
                                                            memberId: m.id,
                                                            message: `Remove "${m.name}" from ${activeRosterWorkspace.name}?`,
                                                        })
                                                    }
                                                    title="Remove member"
                                                    className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                                                >
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : null}
            </BaseModal>

            {/* Delete Job Description / Remove Member Confirmation */}
            <DeleteConfirmationModal
                isOpen={Boolean(pendingDelete)}
                onCancel={() => setPendingDelete(null)}
                onConfirm={handleConfirmPendingDelete}
                message={
                    pendingDelete?.message ||
                    'Are you sure you want to delete this item?'
                }
            />
        </MainLayout>
    );
}
