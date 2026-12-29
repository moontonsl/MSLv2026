import {
    formatActivityMessage,
    getInitials,
    getTitleBadgeClass,
} from '@/Components/Admin/Workspace/workspaceThemes';
import {
    Activity,
    AlertTriangle,
    CheckCircle2,
    Clock,
    Crown,
    FolderKanban,
    Kanban,
    Layers,
    PlayCircle,
    Users,
} from 'lucide-react';

export default function WorkspaceOverviewPanel({ overview }) {
    if (!overview) return null;

    const mode = overview.mode || 'admin';
    const activities = overview.recent_activities ?? [];

    if (mode === 'member') {
        return (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h2 className="text-sm font-bold uppercase tracking-wider text-[#FBBF24]">
                            My Projects Overview
                        </h2>
                        <p className="text-xs text-zinc-400">
                            Live snapshot of your assigned projects and task
                            progress.
                        </p>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Active Projects</span>
                            <Kanban className="h-4 w-4 text-sky-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-white">
                            {overview.active_projects ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Completed Task</span>
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-emerald-400">
                            {overview.completed_tasks ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Pending Task</span>
                            <Clock className="h-4 w-4 text-amber-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-amber-300">
                            {overview.pending_tasks ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Ongoing Task</span>
                            <PlayCircle className="h-4 w-4 text-violet-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-violet-300">
                            {overview.ongoing_tasks ?? 0}
                        </p>
                    </div>

                    <div className="col-span-2 rounded-xl border border-white/10 bg-[#18181d] p-3.5 sm:col-span-1">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Overdue Task</span>
                            <AlertTriangle className="h-4 w-4 text-rose-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-rose-400">
                            {overview.overdue_tasks ?? 0}
                        </p>
                    </div>
                </div>

                {activities.length > 0 ? (
                    <div className="border-t border-white/10 pt-3">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                            <Activity className="h-3.5 w-3.5 text-[#FBBF24]" />
                            Recent Project Activity
                        </div>
                        <div className="grid gap-1.5 md:grid-cols-2">
                            {activities.slice(0, 6).map((act) => (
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
        );
    }

    if (mode === 'team_leader') {
        const teamBreakdown = overview.team_breakdown ?? [];
        const roleCounts = overview.role_counts ?? {};

        return (
            <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <div className="flex flex-wrap items-center gap-2">
                            <h2 className="inline-flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-[#FBBF24]">
                                <Crown className="h-4 w-4" />
                                Team Overview
                            </h2>
                            {(overview.department_names ?? []).map((dept) => (
                                <span
                                    key={dept}
                                    className="rounded-full border border-amber-400/35 bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200"
                                >
                                    {dept}
                                </span>
                            ))}
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-400">
                            Live snapshot of your team&apos;s projects, member
                            workload, and task progress.
                        </p>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                        {Object.entries(roleCounts).map(([role, count]) => (
                            <span
                                key={role}
                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTitleBadgeClass(role)}`}
                            >
                                {role}
                                <span className="rounded-full bg-black/40 px-1.5 py-0.2 text-[10px]">
                                    {count}
                                </span>
                            </span>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Active Projects</span>
                            <Kanban className="h-4 w-4 text-sky-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-white">
                            {overview.active_projects ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Team Members</span>
                            <Users className="h-4 w-4 text-amber-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-white">
                            {overview.team_members ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Completed Task</span>
                            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-emerald-400">
                            {overview.completed_tasks ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Pending Task</span>
                            <Clock className="h-4 w-4 text-amber-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-amber-300">
                            {overview.pending_tasks ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Ongoing Task</span>
                            <PlayCircle className="h-4 w-4 text-violet-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-violet-300">
                            {overview.ongoing_tasks ?? 0}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <div className="flex items-center justify-between text-xs text-zinc-400">
                            <span>Overdue Task</span>
                            <AlertTriangle className="h-4 w-4 text-rose-400" />
                        </div>
                        <p className="mt-2 text-2xl font-bold text-rose-400">
                            {overview.overdue_tasks ?? 0}
                        </p>
                    </div>
                </div>

                {/* Team Member Workload Breakdown */}
                {teamBreakdown.length > 0 ? (
                    <div className="border-t border-white/10 pt-3">
                        <div className="mb-2.5 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                            Team Workload Breakdown
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                            {teamBreakdown.map((member) => (
                                <div
                                    key={member.admin_user_id}
                                    className="flex items-center justify-between gap-2.5 rounded-xl border border-white/10 bg-[#18181d] px-3 py-2.5"
                                >
                                    <div className="flex min-w-0 items-center gap-2.5">
                                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#FBBF24]/15 text-[11px] font-bold text-[#FBBF24]">
                                            {getInitials(member.name)}
                                        </span>
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-white">
                                                {member.name}
                                            </p>
                                            <span
                                                className={`mt-0.5 inline-block rounded-full border px-2 py-0.2 text-[9px] font-semibold ${getTitleBadgeClass(member.team_role)}`}
                                            >
                                                {member.team_role}
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold">
                                        <span
                                            title="Pending Tasks"
                                            className="rounded-md border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 text-amber-300"
                                        >
                                            P:{member.pending}
                                        </span>
                                        <span
                                            title="Ongoing Tasks"
                                            className="rounded-md border border-violet-500/30 bg-violet-500/10 px-1.5 py-0.5 text-violet-300"
                                        >
                                            O:{member.ongoing}
                                        </span>
                                        <span
                                            title="Completed Tasks"
                                            className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-emerald-300"
                                        >
                                            D:{member.completed}
                                        </span>
                                        {member.overdue > 0 ? (
                                            <span
                                                title="Overdue Tasks"
                                                className="rounded-md border border-rose-500/40 bg-rose-500/15 px-1.5 py-0.5 text-rose-300"
                                            >
                                                !{member.overdue}
                                            </span>
                                        ) : null}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : null}

                {activities.length > 0 ? (
                    <div className="border-t border-white/10 pt-3">
                        <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                            <Activity className="h-3.5 w-3.5 text-[#FBBF24]" />
                            Recent Team Activity
                        </div>
                        <div className="grid gap-1.5 md:grid-cols-2">
                            {activities.slice(0, 6).map((act) => (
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
        );
    }

    // Default: Super Admin / Monitoring Overview
    return (
        <div className="space-y-4 rounded-2xl border border-white/10 bg-[#121216] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                    <h2 className="text-sm font-bold uppercase tracking-wider text-[#FBBF24]">
                        Department Monitoring Overview
                    </h2>
                    <p className="text-xs text-zinc-400">
                        Live snapshot across all departments, team leaders, job
                        descriptions, and active projects.
                    </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                    {Object.entries(overview.role_counts ?? {}).length > 0 ? (
                        Object.entries(overview.role_counts).map(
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
                        {overview.total_workspaces ?? 0}
                    </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Active Projects</span>
                        <Kanban className="h-4 w-4 text-sky-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-white">
                        {overview.total_boards ?? 0}
                    </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Open Cards</span>
                        <Layers className="h-4 w-4 text-emerald-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-white">
                        {overview.open_cards ?? 0}
                    </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                    <div className="flex items-center justify-between text-xs text-zinc-400">
                        <span>Overdue Tasks</span>
                        <AlertTriangle className="h-4 w-4 text-rose-400" />
                    </div>
                    <p className="mt-2 text-2xl font-bold text-rose-400">
                        {overview.overdue_cards ?? 0}
                    </p>
                </div>
            </div>

            {activities.length > 0 ? (
                <div className="border-t border-white/10 pt-3">
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-zinc-400">
                        <Activity className="h-3.5 w-3.5 text-[#FBBF24]" />
                        Recent Team Activity
                    </div>
                    <div className="grid gap-1.5 md:grid-cols-2">
                        {activities.slice(0, 6).map((act) => (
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
    );
}
