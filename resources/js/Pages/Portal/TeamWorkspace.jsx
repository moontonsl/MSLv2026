import BaseModal from '@/Components/Admin/BaseModal';
import WorkspaceOverviewPanel from '@/Components/Admin/Workspace/WorkspaceOverviewPanel';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
    getInitials,
    getTitleBadgeClass,
} from '@/Components/Admin/Workspace/workspaceThemes';
import MainLayout from '@/Layouts/MainLayout';
import { Head, router } from '@inertiajs/react';
import {
    Crown,
    ExternalLink,
    Eye,
    FolderKanban,
    Globe2,
    Lock,
    Star,
    Users,
} from 'lucide-react';
import { useState } from 'react';

export default function PortalTeamWorkspace({
    workspaces = [],
    starredBoards = [],
    overview = null,
    actorRole = 'member',
    projectUrlPrefix = '/team-workspace',
}) {
    const [rosterWorkspace, setRosterWorkspace] = useState(null);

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
                                ? 'Monitor your department team workload and open your assigned projects.'
                                : 'Track your assigned tasks and open your assigned projects.'}
                        </p>
                    </div>
                </div>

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
                                                {board.cards_count} cards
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

                                            {isTeamLeader &&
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

                                    {isTeamLeader ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setRosterWorkspace(ws)
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-[#18181d] px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:border-[#FBBF24]/50 hover:text-white"
                                        >
                                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            Team ({ws.members.length})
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
                                                                cards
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

            {/* Read-only Team Roster Modal (Team Leader) */}
            <BaseModal
                isOpen={Boolean(rosterWorkspace)}
                onClose={() => setRosterWorkspace(null)}
                title={`Team Roster — ${rosterWorkspace?.name ?? ''}`}
                maxWidth="max-w-xl"
            >
                {rosterWorkspace ? (
                    <div className="space-y-2.5">
                        {(rosterWorkspace.members ?? []).map((m) => (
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
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTitleBadgeClass(m.team_role, rosterWorkspace.titles)}`}
                                    >
                                        {m.team_role}
                                    </span>
                                    <span
                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ACCESS_ROLE_STYLES[m.access_role] ?? ''}`}
                                    >
                                        {m.access_role}
                                    </span>
                                </div>
                            </div>
                        ))}
                    </div>
                ) : null}
            </BaseModal>
        </MainLayout>
    );
}
