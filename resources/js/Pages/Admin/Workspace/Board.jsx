import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import CardDetailModal from '@/Components/Admin/Workspace/CardDetailModal';
import SubmitTaskModal from '@/Components/Admin/Workspace/SubmitTaskModal';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
    DELIVERABLE_OPTIONS,
    formatActivityMessage,
    getInitials,
    getTitleBadgeClass,
    LABEL_COLOR_CLASSES,
    LABEL_PRESETS,
    PRIORITY_STYLES,
} from '@/Components/Admin/Workspace/workspaceThemes';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import axios from 'axios';
import {
    Activity,
    AlertTriangle,
    Calendar,
    CheckCircle2,
    CheckSquare,
    Clock,
    Eye,
    FileCheck2,
    Hand,
    Link2,
    Lock,
    MessageSquare,
    Paperclip,
    Plus,
    RotateCcw,
    Search,
    Settings,
    Square,
    Star,
    Trash2,
    Undo2,
    Upload,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

function getListStage(title = '') {
    const t = String(title).toLowerCase();
    if (t.includes('done') || t.includes('complete') || t.includes('finish')) {
        return 'done';
    }
    if (t.includes('review') || t.includes('checking')) {
        return 'in_review';
    }
    if (t.includes('progress') || t.includes('ongoing') || t.includes('doing')) {
        return 'in_progress';
    }
    if (t.includes('backlog') || t.includes('revision')) {
        return 'revision';
    }
    return 'task';
}

export default function WorkspaceBoard({
    workspace,
    board,
    members = [],
    lists: initialLists = [],
    pendingTasks: initialPendingTasks = [],
    activities = [],
    staffUsers = [],
    teamRoles = [],
    accessRoles = [],
    coverThemes = [],
    currentAdminId = null,
    apiBase: initialApiBase = null,
}) {
    const { auth } = usePage().props;

    const [lists, setLists] = useState(initialLists);
    const [pendingTasks, setPendingTasks] = useState(initialPendingTasks);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');

    // Create / Propose Task Modal state
    const [createTaskOpen, setCreateTaskOpen] = useState(false);
    const [taskListId, setTaskListId] = useState(() => {
        const taskList = initialLists.find((l) => getListStage(l.title) === 'task');
        return taskList?.id ?? initialLists[0]?.id ?? '';
    });
    const [taskTitle, setTaskTitle] = useState('');
    const [taskDescription, setTaskDescription] = useState('');
    const [taskPriority, setTaskPriority] = useState('medium');
    const [taskDueDate, setTaskDueDate] = useState('');
    const [taskLabels, setTaskLabels] = useState([]);
    const [taskAssigneeIds, setTaskAssigneeIds] = useState([]);
    const [taskChecklists, setTaskChecklists] = useState([]);
    const [taskChecklistInput, setTaskChecklistInput] = useState('');
    const [taskReferenceLinks, setTaskReferenceLinks] = useState([]);
    const [taskRefLabel, setTaskRefLabel] = useState('');
    const [taskRefUrl, setTaskRefUrl] = useState('');
    const [taskReferenceFiles, setTaskReferenceFiles] = useState([]);
    const [taskRequiredDeliverables, setTaskRequiredDeliverables] = useState([]);
    const [taskDeliverableHint, setTaskDeliverableHint] = useState('');
    const [taskSubmitting, setTaskSubmitting] = useState(false);
    const [taskError, setTaskError] = useState('');

    // Member Submit for Checking Modal target
    const [submitModalCard, setSubmitModalCard] = useState(null);

    // Inline quick-revision modal for Team Leader returning an In Review task
    const [revisionTarget, setRevisionTarget] = useState(null);
    const [revisionReason, setRevisionReason] = useState('');
    const [workflowBusyId, setWorkflowBusyId] = useState(null);

    const [activeCard, setActiveCard] = useState(null);
    const [activityOpen, setActivityOpen] = useState(false);
    const [membersOpen, setMembersOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [deleteBoardOpen, setDeleteBoardOpen] = useState(false);

    // Card drag-and-drop state
    const [dragCard, setDragCard] = useState(null);
    const [dragOverListId, setDragOverListId] = useState(null);

    const isSuperAdmin = Boolean(board.is_super_admin ?? auth?.is_super_admin);
    const isTeamLeader = Boolean(board.is_team_leader);
    const isMember = Boolean(board.is_member);
    const canEdit = isSuperAdmin ? false : Boolean(board.can_edit);
    const canManageTasks = isSuperAdmin
        ? true
        : Boolean(board.can_manage_tasks ?? isTeamLeader);
    const canReviewTasks = Boolean(board.can_review_tasks ?? isTeamLeader);
    const canApproveProposals = Boolean(
        board.can_approve_proposals ?? (isSuperAdmin || isTeamLeader),
    );
    const canProposeTask = Boolean(board.can_propose_task ?? isMember);
    const canCreateTask = canManageTasks || canProposeTask;
    const canManage = Boolean(board.can_manage);
    const canManageMembers = Boolean(board.can_manage_members);
    const theme =
        BOARD_COVER_THEMES[board.cover_theme] ??
        BOARD_COVER_THEMES['gold-obsidian'];

    const visibleJobDescriptions = useMemo(
        () =>
            teamRoles.filter(
                (r) =>
                    !['super admin', 'super_admin', 'core admin', 'core_admin'].includes(
                        String(r || '').toLowerCase(),
                    ),
            ),
        [teamRoles],
    );

    const assignableMembers = useMemo(
        () =>
            members.filter(
                (m) =>
                    !m.is_super_admin &&
                    !['super admin', 'super_admin', 'core admin', 'core_admin'].includes(
                        String(m.team_role || '').toLowerCase(),
                    ),
            ),
        [members],
    );

    const memberById = useMemo(() => {
        const map = {};
        assignableMembers.forEach((m) => {
            map[m.admin_user_id] = m;
        });
        return map;
    }, [assignableMembers]);

    const settingsForm = useForm({
        title: board.title,
        description: board.description || '',
        visibility: board.visibility,
        cover_theme: board.cover_theme,
    });

    const memberForm = useForm({
        admin_user_id: '',
        access_role: 'member',
        team_role: visibleJobDescriptions[0] || 'Member',
    });

    const apiBase =
        initialApiBase || `/admin/workspaces/${workspace.id}/boards/${board.id}`;

    const isAssignedToMe = (card) =>
        currentAdminId !== null &&
        Array.isArray(card?.assignee_ids) &&
        card.assignee_ids.map(Number).includes(Number(currentAdminId));

    const canDragCard = (card, listStage) => {
        if (!canEdit) return false;
        if (isTeamLeader) return true;
        if (!isMember) return false;
        if (listStage === 'in_review' || listStage === 'done') return false;
        if (listStage === 'in_progress') return isAssignedToMe(card);
        return true;
    };

    const matchesFilters = (card) => {
        if (search.trim()) {
            const q = search.toLowerCase();
            const inTitle = (card.title || '').toLowerCase().includes(q);
            const inDesc = (card.description || '').toLowerCase().includes(q);
            if (!inTitle && !inDesc) return false;
        }
        if (priorityFilter !== 'all' && card.priority !== priorityFilter) {
            return false;
        }
        if (roleFilter !== 'all') {
            const assignedRoles = (card.assignee_ids ?? [])
                .map((id) => memberById[id]?.team_role)
                .filter(Boolean);
            if (!assignedRoles.includes(roleFilter)) return false;
        }
        return true;
    };

    const upsertCardIntoLists = (updatedCard) => {
        setLists((prev) =>
            prev.map((l) => {
                const without = l.cards.filter((c) => c.id !== updatedCard.id);
                if (l.id === updatedCard.list_id) {
                    return { ...l, cards: [...without, updatedCard] };
                }
                return { ...l, cards: without };
            }),
        );
    };

    const openCreateTaskModal = (preferredListId = null) => {
        const defaultTaskList =
            lists.find((l) => getListStage(l.title) === 'task') ?? lists[0];
        const targetId = preferredListId ?? defaultTaskList?.id ?? '';
        setTaskListId(targetId);
        setTaskTitle('');
        setTaskDescription('');
        setTaskPriority('medium');
        setTaskDueDate('');
        setTaskLabels([]);
        setTaskAssigneeIds([]);
        setTaskChecklists([]);
        setTaskChecklistInput('');
        setTaskReferenceLinks([]);
        setTaskRefLabel('');
        setTaskRefUrl('');
        setTaskReferenceFiles([]);
        setTaskRequiredDeliverables([]);
        setTaskDeliverableHint('');
        setTaskError('');
        setCreateTaskOpen(true);
    };

    const addDraftReferenceLink = () => {
        const raw = taskRefUrl.trim();
        if (!raw) return;
        const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const label =
            taskRefLabel.trim() ||
            url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
        setTaskReferenceLinks((prev) => [...prev, { label, url }]);
        setTaskRefLabel('');
        setTaskRefUrl('');
    };

    const toggleTaskRequiredDeliverable = (id) => {
        setTaskRequiredDeliverables((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
    };

    const addDraftChecklistItem = () => {
        const cleaned = taskChecklistInput.trim();
        if (!cleaned) return;
        setTaskChecklists((prev) => [...prev, cleaned]);
        setTaskChecklistInput('');
    };

    const removeDraftChecklistItem = (indexToRemove) => {
        setTaskChecklists((prev) =>
            prev.filter((_, idx) => idx !== indexToRemove),
        );
    };

    const toggleTaskLabel = (preset) => {
        const exists = taskLabels.some((l) => l.name === preset.name);
        setTaskLabels(
            exists
                ? taskLabels.filter((l) => l.name !== preset.name)
                : [...taskLabels, preset],
        );
    };

    const toggleTaskAssignee = (adminUserId) => {
        const exists = taskAssigneeIds.includes(adminUserId);
        setTaskAssigneeIds(
            exists
                ? taskAssigneeIds.filter((id) => id !== adminUserId)
                : [...taskAssigneeIds, adminUserId],
        );
    };

    const handleCreateTaskSubmit = async (e) => {
        e.preventDefault();
        if (!canCreateTask || !taskListId || !taskTitle.trim() || taskSubmitting) {
            return;
        }
        setTaskSubmitting(true);
        setTaskError('');
        const pendingChecklist = taskChecklistInput.trim();
        const finalChecklists = pendingChecklist
            ? [...taskChecklists, pendingChecklist]
            : taskChecklists;

        let finalRefLinks = [...taskReferenceLinks];
        if (taskRefUrl.trim()) {
            const raw = taskRefUrl.trim();
            const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
            const label =
                taskRefLabel.trim() ||
                url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
            finalRefLinks.push({ label, url });
        }

        try {
            const fd = new FormData();
            fd.append('title', taskTitle.trim());
            if (taskDescription.trim()) {
                fd.append('description', taskDescription.trim());
            }
            fd.append('priority', taskPriority);
            if (taskDueDate) {
                fd.append('due_date', taskDueDate);
            }
            fd.append('labels', JSON.stringify(taskLabels));
            fd.append(
                'assignee_ids',
                JSON.stringify(canManageTasks ? taskAssigneeIds : []),
            );
            fd.append('checklists', JSON.stringify(finalChecklists));
            fd.append('reference_links', JSON.stringify(finalRefLinks));
            if (canManageTasks) {
                fd.append(
                    'required_deliverables',
                    JSON.stringify(taskRequiredDeliverables),
                );
                if (taskDeliverableHint.trim()) {
                    fd.append(
                        'deliverable_instructions',
                        taskDeliverableHint.trim(),
                    );
                }
            }
            taskReferenceFiles.forEach((file) => {
                fd.append('reference_files[]', file);
            });

            const { data } = await axios.post(
                `${apiBase}/lists/${taskListId}/cards`,
                fd,
                { headers: { 'Content-Type': 'multipart/form-data' } },
            );
            const created = data.card;
            if (created.approval_status === 'pending_approval') {
                setPendingTasks((prev) => [created, ...prev]);
            } else {
                upsertCardIntoLists(created);
            }
            setCreateTaskOpen(false);
        } catch (err) {
            setTaskError(
                err?.response?.data?.message || 'Failed to create task.',
            );
        } finally {
            setTaskSubmitting(false);
        }
    };

    const handleApproveProposal = async (card) => {
        if (workflowBusyId) return;
        setWorkflowBusyId(card.id);
        try {
            const { data } = await axios.post(
                `${apiBase}/cards/${card.id}/approve`,
            );
            setPendingTasks((prev) => prev.filter((c) => c.id !== card.id));
            upsertCardIntoLists(data.card);
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleRejectProposal = async (card) => {
        if (workflowBusyId) return;
        setWorkflowBusyId(card.id);
        try {
            await axios.post(`${apiBase}/cards/${card.id}/reject`);
            setPendingTasks((prev) => prev.filter((c) => c.id !== card.id));
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleQuickGrab = async (e, card) => {
        e.stopPropagation();
        if (workflowBusyId) return;
        setWorkflowBusyId(card.id);
        try {
            const { data } = await axios.post(`${apiBase}/cards/${card.id}/grab`);
            upsertCardIntoLists(data.card);
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleQuickRelease = async (e, card) => {
        e.stopPropagation();
        if (workflowBusyId) return;
        setWorkflowBusyId(card.id);
        try {
            const { data } = await axios.post(
                `${apiBase}/cards/${card.id}/release`,
            );
            upsertCardIntoLists(data.card);
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleQuickSubmitReview = (e, card) => {
        e.stopPropagation();
        setSubmitModalCard(card);
    };

    const handleQuickApproveDone = async (e, card) => {
        e.stopPropagation();
        if (workflowBusyId) return;
        setWorkflowBusyId(card.id);
        try {
            const { data } = await axios.post(
                `${apiBase}/cards/${card.id}/review`,
                { decision: 'approve' },
            );
            upsertCardIntoLists(data.card);
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleSubmitRevisionReturn = async (e) => {
        e.preventDefault();
        if (!revisionTarget || workflowBusyId) return;
        setWorkflowBusyId(revisionTarget.id);
        try {
            const { data } = await axios.post(
                `${apiBase}/cards/${revisionTarget.id}/review`,
                {
                    decision: 'revision',
                    revision_note: revisionReason.trim() || null,
                },
            );
            upsertCardIntoLists(data.card);
            setRevisionTarget(null);
            setRevisionReason('');
        } finally {
            setWorkflowBusyId(null);
        }
    };

    const handleCardUpdated = (updatedCard) => {
        setLists((prev) =>
            prev.map((l) => ({
                ...l,
                cards: l.cards.map((c) =>
                    c.id === updatedCard.id ? updatedCard : c,
                ),
            })),
        );
        setActiveCard(updatedCard);
    };

    const handleCardDeleted = (cardId) => {
        setLists((prev) =>
            prev.map((l) => ({
                ...l,
                cards: l.cards.filter((c) => c.id !== cardId),
            })),
        );
    };

    // Card Drag & Drop
    const onCardDragStart = (e, card, sourceListId, listStage) => {
        if (!canDragCard(card, listStage)) return;
        e.stopPropagation();
        setDragCard({ card, sourceListId });
        e.dataTransfer.effectAllowed = 'move';
    };

    const onListDragOver = (e, targetList) => {
        if (!canEdit || !dragCard) return;
        const targetStage = getListStage(targetList.title);
        if (isMember && targetStage === 'done') return;
        e.preventDefault();
        if (dragOverListId !== targetList.id) {
            setDragOverListId(targetList.id);
        }
    };

    const onListDrop = async (e, targetList, targetIndex = null) => {
        if (!canEdit || !dragCard) return;
        e.preventDefault();
        e.stopPropagation();

        const targetStage = getListStage(targetList.title);
        if (isMember && targetStage === 'done') {
            setDragCard(null);
            setDragOverListId(null);
            return;
        }

        const { card, sourceListId } = dragCard;
        const insertPosition =
            targetIndex !== null ? targetIndex : targetList.cards.length;

        // Optimistic update
        setLists((prev) =>
            prev.map((l) => {
                if (l.id === sourceListId && l.id === targetList.id) {
                    const remaining = l.cards.filter((c) => c.id !== card.id);
                    const bounded = Math.min(insertPosition, remaining.length);
                    remaining.splice(bounded, 0, {
                        ...card,
                        list_id: targetList.id,
                    });
                    return { ...l, cards: remaining };
                }
                if (l.id === sourceListId) {
                    return {
                        ...l,
                        cards: l.cards.filter((c) => c.id !== card.id),
                    };
                }
                if (l.id === targetList.id) {
                    const nextCards = [...l.cards];
                    const bounded = Math.min(insertPosition, nextCards.length);
                    nextCards.splice(bounded, 0, {
                        ...card,
                        list_id: targetList.id,
                    });
                    return { ...l, cards: nextCards };
                }
                return l;
            }),
        );

        setDragCard(null);
        setDragOverListId(null);

        try {
            const { data } = await axios.post(
                `${apiBase}/cards/${card.id}/move`,
                {
                    target_list_id: targetList.id,
                    position: insertPosition,
                },
            );
            if (data?.card) {
                upsertCardIntoLists(data.card);
            }
        } catch (err) {
            router.reload({ only: ['lists'] });
            if (err?.response?.data?.requires_submission) {
                setSubmitModalCard(card);
            }
        }
    };

    const handleSaveBoardSettings = (e) => {
        e.preventDefault();
        settingsForm.put(apiBase, {
            preserveScroll: true,
            onSuccess: () => setSettingsOpen(false),
        });
    };

    const handleAddBoardMember = (e) => {
        e.preventDefault();
        memberForm.post(`${apiBase}/members`, {
            preserveScroll: true,
            onSuccess: () => memberForm.setData('admin_user_id', ''),
        });
    };

    const handleToggleStar = () => {
        router.patch(`${apiBase}/star`, {}, { preserveScroll: true });
    };

    const activeCardListStage = activeCard
        ? getListStage(
              lists.find((l) => l.id === activeCard.list_id)?.title || '',
          )
        : 'task';

    return (
        <div className="flex min-h-screen flex-col bg-[#09090b] text-white">
            <Head title={`${board.title} — ${workspace.name}`} />

            {/* Standalone Project Top Bar (No Sidebar, No Footer) */}
            <header
                className={`sticky top-0 z-30 border-b border-white/10 ${theme.bannerClass} backdrop-blur-md`}
            >
                <div className="px-4 py-3 sm:px-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
                            <div className="flex min-w-0 items-center gap-2.5">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#FBBF24]/35 bg-[#FBBF24]/15 text-xs font-extrabold text-[#FBBF24]">
                                    {getInitials(workspace.name)}
                                </span>
                                <div className="min-w-0">
                                    <p className="truncate text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                                        {workspace.name}
                                    </p>
                                    <h1 className="truncate text-sm font-bold text-white sm:text-base">
                                        {board.title}
                                    </h1>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={handleToggleStar}
                                className="rounded-xl border border-white/10 bg-black/35 p-2 text-zinc-300 transition hover:text-[#FBBF24]"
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

                            {board.visibility === 'private' ? (
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/35 bg-black/35 px-2.5 py-1 text-[11px] font-semibold text-amber-200">
                                    <Lock className="h-3 w-3 text-amber-400" />
                                    Private Project
                                </span>
                            ) : null}

                            {!canEdit ? (
                                <span
                                    className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                        isSuperAdmin
                                            ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                                            : 'border-violet-400/40 bg-violet-500/15 text-violet-200'
                                    }`}
                                >
                                    <Eye className="h-3 w-3" />
                                    {isSuperAdmin
                                        ? 'Super Admin · Manage Tasks & Monitor'
                                        : board.is_monitoring_only
                                          ? 'Admin Monitor (Read-Only)'
                                          : 'Viewer (Read-Only)'}
                                </span>
                            ) : null}
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {canCreateTask && lists.length > 0 ? (
                                <button
                                    type="button"
                                    onClick={() => openCreateTaskModal()}
                                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#FBBF24] px-3.5 py-1.5 text-xs font-bold text-black transition hover:bg-[#FCD34D]"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    {canManageTasks
                                        ? 'New Task'
                                        : 'Propose Task'}
                                </button>
                            ) : null}

                            {/* Member Avatars */}
                            <div className="flex -space-x-2">
                                {assignableMembers.slice(0, 6).map((m) => (
                                    <span
                                        key={m.admin_user_id}
                                        title={`${m.name} — ${m.team_role} (${m.access_role})`}
                                        className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121216] bg-[#27272a] text-[11px] font-bold text-[#FBBF24]"
                                    >
                                        {getInitials(m.name)}
                                    </span>
                                ))}
                                {assignableMembers.length > 6 ? (
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-[#121216] bg-white/10 text-[10px] font-bold text-white">
                                        +{assignableMembers.length - 6}
                                    </span>
                                ) : null}
                            </div>

                            <button
                                type="button"
                                onClick={() => setMembersOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#FBBF24]/50 hover:text-white"
                            >
                                <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Members ({assignableMembers.length})
                            </button>

                            <button
                                type="button"
                                onClick={() => setActivityOpen(true)}
                                className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#FBBF24]/50 hover:text-white"
                            >
                                <Activity className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Activity
                            </button>

                            {canManage ? (
                                <button
                                    type="button"
                                    onClick={() => setSettingsOpen(true)}
                                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-black/35 px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#FBBF24]/50 hover:text-white"
                                >
                                    <Settings className="h-3.5 w-3.5" />
                                    Settings
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {/* Filter Toolbar */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-2.5">
                        <div className="relative min-w-[200px] max-w-xs flex-1">
                            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Search tasks..."
                                className="w-full rounded-lg border border-white/10 bg-black/40 py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                        </div>

                        <select
                            value={roleFilter}
                            onChange={(e) => setRoleFilter(e.target.value)}
                            className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-[#FBBF24]"
                        >
                            <option value="all">All Job Descriptions</option>
                            {visibleJobDescriptions.map((r) => (
                                <option key={r} value={r}>
                                    {r}
                                </option>
                            ))}
                        </select>

                        <select
                            value={priorityFilter}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                            className="rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-zinc-200 outline-none focus:border-[#FBBF24]"
                        >
                            <option value="all">All Priorities</option>
                            {Object.entries(PRIORITY_STYLES).map(
                                ([key, info]) => (
                                    <option key={key} value={key}>
                                        {info.label}
                                    </option>
                                ),
                            )}
                        </select>

                        {search ||
                        roleFilter !== 'all' ||
                        priorityFilter !== 'all' ? (
                            <button
                                type="button"
                                onClick={() => {
                                    setSearch('');
                                    setRoleFilter('all');
                                    setPriorityFilter('all');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs text-zinc-300 hover:text-white"
                            >
                                <X className="h-3 w-3" />
                                Clear
                            </button>
                        ) : null}
                    </div>
                </div>
            </header>

            {/* Pending Task Approvals Strip (Member Proposals awaiting Team Leader / Super Admin) */}
            {pendingTasks.length > 0 ? (
                <section className="border-b border-amber-400/20 bg-amber-500/[0.06] px-4 py-3 sm:px-6">
                    <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
                        <Clock className="h-4 w-4" />
                        Pending Task Approvals ({pendingTasks.length})
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                        {pendingTasks.map((card) => (
                            <div
                                key={card.id}
                                className="flex flex-col justify-between gap-2.5 rounded-xl border border-amber-400/30 bg-[#141418] p-3"
                            >
                                <div>
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="truncate text-sm font-bold text-white">
                                            {card.title}
                                        </span>
                                        <span className="shrink-0 rounded-full border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                                            For Approval
                                        </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-zinc-400">
                                        Proposed by{' '}
                                        <strong className="text-zinc-200">
                                            {card.creator_name}
                                        </strong>
                                        {(card.checklists ?? []).length > 0
                                            ? ` · ${card.checklists.length} checklist item(s)`
                                            : ''}
                                    </p>
                                    {card.description ? (
                                        <p className="mt-1 line-clamp-2 text-xs text-zinc-300">
                                            {card.description}
                                        </p>
                                    ) : null}
                                </div>

                                {canApproveProposals ? (
                                    <div className="flex items-center justify-end gap-2 border-t border-white/10 pt-2">
                                        <button
                                            type="button"
                                            disabled={
                                                workflowBusyId === card.id
                                            }
                                            onClick={() =>
                                                handleRejectProposal(card)
                                            }
                                            className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                                        >
                                            Decline
                                        </button>
                                        <button
                                            type="button"
                                            disabled={
                                                workflowBusyId === card.id
                                            }
                                            onClick={() =>
                                                handleApproveProposal(card)
                                            }
                                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
                                        >
                                            <CheckCircle2 className="h-3 w-3" />
                                            Approve → Task
                                        </button>
                                    </div>
                                ) : (
                                    <p className="border-t border-white/10 pt-2 text-[11px] text-amber-200/80">
                                        Waiting for Team Leader or Super Admin
                                        approval...
                                    </p>
                                )}
                            </div>
                        ))}
                    </div>
                </section>
            ) : null}

            {/* Full-Viewport Standalone Kanban Canvas (Fixed Workflow Columns, No Add Another List) */}
            <main className="flex flex-1 items-start gap-4 overflow-x-auto px-4 py-5 sm:px-6">
                {lists.map((list) => {
                    const listStage = getListStage(list.title);
                    const visibleCards = list.cards.filter(matchesFilters);
                    const isDropTarget = dragOverListId === list.id;

                    return (
                        <div
                            key={list.id}
                            onDragOver={(e) => onListDragOver(e, list)}
                            onDragLeave={() => {
                                if (dragOverListId === list.id)
                                    setDragOverListId(null);
                            }}
                            onDrop={(e) => onListDrop(e, list)}
                            className={`flex w-72 shrink-0 flex-col rounded-2xl border bg-[#121216] p-3 transition ${
                                isDropTarget
                                    ? 'border-[#FBBF24] ring-1 ring-[#FBBF24]/50'
                                    : 'border-white/10'
                            }`}
                        >
                            {/* List Header */}
                            <div className="mb-3 flex items-center justify-between gap-2 px-1">
                                <div className="flex min-w-0 items-center gap-1.5">
                                    <h3 className="truncate text-sm font-bold text-white">
                                        {list.title}
                                    </h3>
                                    <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                                        {visibleCards.length}
                                    </span>
                                </div>
                            </div>

                            {/* Cards */}
                            <div className="space-y-2.5">
                                {visibleCards.map((card, cardIdx) => {
                                    const priorityInfo =
                                        PRIORITY_STYLES[card.priority] ??
                                        PRIORITY_STYLES.medium;
                                    const totalChecks = (card.checklists ?? [])
                                        .length;
                                    const doneChecks = (
                                        card.checklists ?? []
                                    ).filter((c) => c.is_completed).length;
                                    const isOverdue =
                                        listStage !== 'done' &&
                                        card.due_date &&
                                        new Date(card.due_date) < new Date();
                                    const assignedToMe = isAssignedToMe(card);
                                    const draggable = canDragCard(
                                        card,
                                        listStage,
                                    );

                                    const hasSubmissionOutput =
                                        (card.submission_links ?? []).length >
                                            0 ||
                                        (card.submission_attachments ?? [])
                                            .length > 0 ||
                                        Boolean(
                                            (
                                                card.submission_notes || ''
                                            ).trim(),
                                        );
                                    const canReturnToTask =
                                        isMember &&
                                        listStage === 'in_progress' &&
                                        assignedToMe &&
                                        doneChecks === 0 &&
                                        !hasSubmissionOutput;
                                    const refCount =
                                        (card.reference_links ?? []).length +
                                        (card.reference_attachments ?? [])
                                            .length;
                                    const requiredDeliverables =
                                        card.required_deliverables ?? [];

                                    return (
                                        <div
                                            key={card.id}
                                            draggable={draggable}
                                            onDragStart={(e) =>
                                                onCardDragStart(
                                                    e,
                                                    card,
                                                    list.id,
                                                    listStage,
                                                )
                                            }
                                            onDragEnd={() => {
                                                setDragCard(null);
                                                setDragOverListId(null);
                                            }}
                                            onDrop={(e) =>
                                                onListDrop(e, list, cardIdx)
                                            }
                                            onClick={() => setActiveCard(card)}
                                            className="group cursor-pointer rounded-xl border border-white/10 bg-[#1a1a20] p-3 transition hover:border-[#FBBF24]/50 hover:bg-[#1f1f27]"
                                        >
                                            {/* Labels & Priority */}
                                            <div className="mb-2 flex flex-wrap items-center gap-1">
                                                <span
                                                    className={`rounded border px-1.5 py-0.5 text-[10px] font-bold uppercase ${priorityInfo.badge}`}
                                                >
                                                    {priorityInfo.label}
                                                </span>
                                                {(card.labels ?? []).map(
                                                    (lbl) => (
                                                        <span
                                                            key={lbl.name}
                                                            className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${LABEL_COLOR_CLASSES[lbl.color] ?? 'border-white/15 bg-white/10 text-zinc-300'}`}
                                                        >
                                                            {lbl.name}
                                                        </span>
                                                    ),
                                                )}
                                            </div>

                                            <p className="text-sm font-semibold text-white group-hover:text-[#FBBF24]">
                                                {card.title}
                                            </p>

                                            {/* Revision Note Preview */}
                                            {card.revision_note &&
                                            listStage === 'revision' ? (
                                                <div className="mt-2 flex items-start gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2 py-1.5 text-[10px] text-rose-200">
                                                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-rose-400" />
                                                    <span className="line-clamp-2">
                                                        {card.revision_note}
                                                    </span>
                                                </div>
                                            ) : null}

                                            {/* Required Deliverable & Reference Hint Badges */}
                                            {requiredDeliverables.length > 0 ? (
                                                <div className="mt-2 flex flex-wrap items-center gap-1">
                                                    {requiredDeliverables.map(
                                                        (req) => (
                                                            <span
                                                                key={req}
                                                                className="inline-flex items-center gap-1 rounded border border-amber-400/30 bg-amber-500/10 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200"
                                                            >
                                                                <FileCheck2 className="h-2.5 w-2.5" />
                                                                Req:{' '}
                                                                {req === 'link'
                                                                    ? 'Link'
                                                                    : req ===
                                                                        'attachment'
                                                                      ? 'Proof File'
                                                                      : 'Notes'}
                                                            </span>
                                                        ),
                                                    )}
                                                </div>
                                            ) : null}

                                            {/* Card Footer Metadata */}
                                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400">
                                                    {card.due_date ? (
                                                        <span
                                                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 ${
                                                                isOverdue
                                                                    ? 'bg-rose-500/20 text-rose-300'
                                                                    : 'bg-white/5 text-zinc-300'
                                                            }`}
                                                        >
                                                            <Calendar className="h-3 w-3" />
                                                            {card.due_date}
                                                        </span>
                                                    ) : null}
                                                    {refCount > 0 ? (
                                                        <span
                                                            title="Reference links / files"
                                                            className="inline-flex items-center gap-1 text-sky-300"
                                                        >
                                                            <Paperclip className="h-3 w-3" />
                                                            {refCount}
                                                        </span>
                                                    ) : null}
                                                    {hasSubmissionOutput ? (
                                                        <span
                                                            title="Submitted output / proof attached"
                                                            className="inline-flex items-center gap-1 text-emerald-400"
                                                        >
                                                            <FileCheck2 className="h-3 w-3" />
                                                            Proof
                                                        </span>
                                                    ) : null}
                                                    {totalChecks > 0 ? (
                                                        <span
                                                            className={`inline-flex items-center gap-1 ${
                                                                doneChecks ===
                                                                totalChecks
                                                                    ? 'text-emerald-400'
                                                                    : ''
                                                            }`}
                                                        >
                                                            <CheckSquare className="h-3 w-3" />
                                                            {doneChecks}/
                                                            {totalChecks}
                                                        </span>
                                                    ) : null}
                                                    {(card.comments ?? [])
                                                        .length > 0 ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <MessageSquare className="h-3 w-3" />
                                                            {
                                                                card.comments
                                                                    .length
                                                            }
                                                        </span>
                                                    ) : null}
                                                </div>

                                                {/* Multiple Assignees */}
                                                {(card.assignee_ids ?? [])
                                                    .length > 0 ? (
                                                    <div className="flex -space-x-1.5">
                                                        {card.assignee_ids
                                                            .slice(0, 4)
                                                            .map((id) => {
                                                                const m =
                                                                    memberById[
                                                                        id
                                                                    ];
                                                                if (!m)
                                                                    return null;
                                                                const hasSubmissionOutput =
                                        (card.submission_links ?? []).length >
                                            0 ||
                                        (card.submission_attachments ?? [])
                                            .length > 0 ||
                                        Boolean(
                                            (
                                                card.submission_notes || ''
                                            ).trim(),
                                        );
                                    const canReturnToTask =
                                        isMember &&
                                        listStage === 'in_progress' &&
                                        assignedToMe &&
                                        doneChecks === 0 &&
                                        !hasSubmissionOutput;
                                    const refCount =
                                        (card.reference_links ?? []).length +
                                        (card.reference_attachments ?? [])
                                            .length;
                                    const requiredDeliverables =
                                        card.required_deliverables ?? [];

                                    return (
                                                                    <span
                                                                        key={id}
                                                                        title={`${m.name} (${m.team_role})`}
                                                                        className="flex h-6 w-6 items-center justify-center rounded-full border border-[#1a1a20] bg-[#FBBF24]/20 text-[9px] font-bold text-[#FBBF24]"
                                                                    >
                                                                        {getInitials(
                                                                            m.name,
                                                                        )}
                                                                    </span>
                                                                );
                                                            })}
                                                        {card.assignee_ids
                                                            .length > 4 ? (
                                                            <span className="flex h-6 w-6 items-center justify-center rounded-full border border-[#1a1a20] bg-white/10 text-[9px] font-bold text-white">
                                                                +
                                                                {card
                                                                    .assignee_ids
                                                                    .length - 4}
                                                            </span>
                                                        ) : null}
                                                    </div>
                                                ) : null}
                                            </div>

                                            {/* Quick Workflow Action Buttons */}
                                            {isMember &&
                                            listStage === 'task' &&
                                            !assignedToMe ? (
                                                <button
                                                    type="button"
                                                    disabled={
                                                        workflowBusyId ===
                                                        card.id
                                                    }
                                                    onClick={(e) =>
                                                        handleQuickGrab(e, card)
                                                    }
                                                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#FBBF24]/40 bg-[#FBBF24]/15 py-1.5 text-[11px] font-bold text-[#FBBF24] transition hover:bg-[#FBBF24] hover:text-black disabled:opacity-50"
                                                >
                                                    <Hand className="h-3 w-3" />
                                                    Grab Task
                                                </button>
                                            ) : null}

                                            {isMember &&
                                            ((listStage === 'task' &&
                                                assignedToMe) ||
                                                (listStage === 'revision' &&
                                                    assignedToMe)) ? (
                                                <button
                                                    type="button"
                                                    disabled={
                                                        workflowBusyId ===
                                                        card.id
                                                    }
                                                    onClick={(e) =>
                                                        handleQuickGrab(e, card)
                                                    }
                                                    className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/15 py-1.5 text-[11px] font-bold text-sky-300 transition hover:bg-sky-500 hover:text-black disabled:opacity-50"
                                                >
                                                    <Hand className="h-3 w-3" />
                                                    {listStage === 'revision'
                                                        ? 'Resume Work'
                                                        : 'Start Task'}
                                                </button>
                                            ) : null}

                                            {isMember &&
                                            listStage === 'in_progress' &&
                                            assignedToMe ? (
                                                <div
                                                    className={`mt-2.5 grid gap-1.5 ${canReturnToTask ? 'grid-cols-2' : 'grid-cols-1'}`}
                                                >
                                                    {canReturnToTask ? (
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                workflowBusyId ===
                                                                card.id
                                                            }
                                                            onClick={(e) =>
                                                                handleQuickRelease(
                                                                    e,
                                                                    card,
                                                                )
                                                            }
                                                            className="inline-flex items-center justify-center gap-1 rounded-lg border border-zinc-500/40 bg-zinc-700/30 px-2 py-1.5 text-[10px] font-bold text-zinc-200 transition hover:bg-zinc-600/60 disabled:opacity-50"
                                                        >
                                                            <Undo2 className="h-3 w-3" />
                                                            Return
                                                        </button>
                                                    ) : null}
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            workflowBusyId ===
                                                            card.id
                                                        }
                                                        onClick={(e) =>
                                                            handleQuickSubmitReview(
                                                                e,
                                                                card,
                                                            )
                                                        }
                                                        className="inline-flex items-center justify-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1.5 text-[10px] font-bold text-emerald-300 transition hover:bg-emerald-500 hover:text-black disabled:opacity-50"
                                                    >
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        Submit
                                                    </button>
                                                </div>
                                            ) : null}

                                            {canReviewTasks &&
                                            listStage === 'in_review' ? (
                                                <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            workflowBusyId ===
                                                            card.id
                                                        }
                                                        onClick={(e) =>
                                                            handleQuickApproveDone(
                                                                e,
                                                                card,
                                                            )
                                                        }
                                                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-500/20 px-2 py-1.5 text-[10px] font-bold text-emerald-300 transition hover:bg-emerald-500 hover:text-black disabled:opacity-50"
                                                    >
                                                        <CheckCircle2 className="h-3 w-3" />
                                                        Mark Done
                                                    </button>
                                                    <button
                                                        type="button"
                                                        disabled={
                                                            workflowBusyId ===
                                                            card.id
                                                        }
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            setRevisionTarget(
                                                                card,
                                                            );
                                                            setRevisionReason(
                                                                '',
                                                            );
                                                        }}
                                                        className="inline-flex items-center justify-center gap-1 rounded-lg bg-rose-500/15 px-2 py-1.5 text-[10px] font-bold text-rose-300 transition hover:bg-rose-500 hover:text-white disabled:opacity-50"
                                                    >
                                                        <RotateCcw className="h-3 w-3" />
                                                        Revision
                                                    </button>
                                                </div>
                                            ) : null}
                                        </div>
                                    );
                                })}
                            </div>

                            {/* Column Footer Action (Create Task on Task/Revision for Managers, Propose Task on Task for Members) */}
                            {canManageTasks &&
                            (listStage === 'task' ||
                                listStage === 'revision') ? (
                                <div className="mt-3">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openCreateTaskModal(list.id)
                                        }
                                        className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-[#FBBF24]/10 hover:text-[#FBBF24]"
                                    >
                                        <Plus className="h-4 w-4" />
                                        Add task
                                    </button>
                                </div>
                            ) : canProposeTask && listStage === 'task' ? (
                                <div className="mt-3">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            openCreateTaskModal(list.id)
                                        }
                                        className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-amber-500/10 hover:text-amber-300"
                                    >
                                        <Plus className="h-4 w-4" />
                                        Propose task (For Approval)
                                    </button>
                                </div>
                            ) : null}
                        </div>
                    );
                })}
            </main>

            {/* Quick Return for Revision Modal (Team Leader) */}
            <BaseModal
                isOpen={Boolean(revisionTarget)}
                onClose={() => setRevisionTarget(null)}
                title={`Return to Backlog / Revision`}
                maxWidth="max-w-md"
                footer={
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setRevisionTarget(null)}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-xs font-semibold text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleSubmitRevisionReturn}
                            disabled={workflowBusyId === revisionTarget?.id}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                        >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Send to Backlog / Revision
                        </button>
                    </div>
                }
            >
                <form
                    onSubmit={handleSubmitRevisionReturn}
                    className="space-y-3"
                >
                    <p className="text-xs text-zinc-300">
                        Returning{' '}
                        <strong className="text-white">
                            {revisionTarget?.title}
                        </strong>{' '}
                        back to <strong>Backlog / Revision</strong>.
                    </p>
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-400">
                            Revision Notes (Optional)
                        </label>
                        <textarea
                            rows={3}
                            value={revisionReason}
                            onChange={(e) => setRevisionReason(e.target.value)}
                            placeholder="Explain what needs to be revised or fixed..."
                            className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-rose-400"
                        />
                    </div>
                </form>
            </BaseModal>

            {/* Create / Propose Task Modal */}
            <BaseModal
                isOpen={createTaskOpen}
                onClose={() => setCreateTaskOpen(false)}
                title={
                    canManageTasks
                        ? `Create Task — ${board.title}`
                        : `Propose Task (For Approval) — ${board.title}`
                }
                maxWidth="max-w-2xl"
                footer={
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setCreateTaskOpen(false)}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3f3f46]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={handleCreateTaskSubmit}
                            disabled={
                                taskSubmitting ||
                                !taskTitle.trim() ||
                                !taskListId
                            }
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                        >
                            <Plus className="h-3.5 w-3.5" />
                            {taskSubmitting
                                ? 'Submitting...'
                                : canManageTasks
                                  ? 'Create Task'
                                  : 'Submit for Approval'}
                        </button>
                    </div>
                }
            >
                <form
                    onSubmit={handleCreateTaskSubmit}
                    className={`grid gap-5 ${canManageTasks ? 'lg:grid-cols-3' : ''}`}
                >
                    <div
                        className={`space-y-4 ${canManageTasks ? 'lg:col-span-2' : ''}`}
                    >
                        {!canManageTasks ? (
                            <div className="flex items-start gap-2 rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                                <span>
                                    Member-created tasks require{' '}
                                    <strong>Team Leader</strong> or{' '}
                                    <strong>Super Admin</strong> approval before
                                    appearing in the <strong>Task</strong>{' '}
                                    column.
                                </span>
                            </div>
                        ) : null}

                        {taskError ? (
                            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                                {taskError}
                            </div>
                        ) : null}

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Task Title
                            </label>
                            <input
                                type="text"
                                required
                                value={taskTitle}
                                onChange={(e) => setTaskTitle(e.target.value)}
                                placeholder="e.g. Build Homepage Hero Banner"
                                className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3.5 py-2.5 text-sm font-semibold text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Description (Optional)
                            </label>
                            <textarea
                                rows={3}
                                value={taskDescription}
                                onChange={(e) =>
                                    setTaskDescription(e.target.value)
                                }
                                placeholder="Add details, requirements, reference links, or notes..."
                                className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3.5 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                        </div>

                        {/* Checklist Builder */}
                        <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                    <CheckSquare className="h-4 w-4" />
                                    Checklist ({taskChecklists.length})
                                </span>
                            </div>

                            {taskChecklists.length > 0 ? (
                                <div className="space-y-1.5">
                                    {taskChecklists.map((item, idx) => (
                                        <div
                                            key={`${item}-${idx}`}
                                            className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-1.5 text-xs text-zinc-200"
                                        >
                                            <span className="flex min-w-0 items-center gap-2">
                                                <Square className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                                                <span className="truncate">
                                                    {item}
                                                </span>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    removeDraftChecklistItem(
                                                        idx,
                                                    )
                                                }
                                                className="shrink-0 text-zinc-500 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : null}

                            <div className="flex gap-2">
                                <input
                                    type="text"
                                    value={taskChecklistInput}
                                    onChange={(e) =>
                                        setTaskChecklistInput(e.target.value)
                                    }
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            e.preventDefault();
                                            addDraftChecklistItem();
                                        }
                                    }}
                                    placeholder="Add a subtask..."
                                    className="flex-1 rounded-lg border border-white/10 bg-[#121216] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                />
                                <button
                                    type="button"
                                    onClick={addDraftChecklistItem}
                                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FBBF24] hover:text-black"
                                >
                                    <Plus className="h-3.5 w-3.5" />
                                    Add
                                </button>
                            </div>
                        </div>

                        {/* References (Links & Files) */}
                        <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                                    <Paperclip className="h-3.5 w-3.5" />
                                    References (Links &amp; Attachments)
                                </span>
                                <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[10px] font-semibold text-sky-200 hover:bg-sky-500/25">
                                    <Upload className="h-3 w-3" />
                                    + File
                                    <input
                                        type="file"
                                        multiple
                                        onChange={(e) => {
                                            const picked = Array.from(
                                                e.target.files || [],
                                            );
                                            if (picked.length > 0) {
                                                setTaskReferenceFiles((prev) => [
                                                    ...prev,
                                                    ...picked,
                                                ]);
                                            }
                                            e.target.value = '';
                                        }}
                                        className="hidden"
                                    />
                                </label>
                            </div>

                            {taskReferenceLinks.length > 0 ? (
                                <div className="space-y-1">
                                    {taskReferenceLinks.map((lnk, idx) => (
                                        <div
                                            key={`draft-ref-${idx}`}
                                            className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-2.5 py-1.5 text-xs"
                                        >
                                            <span className="flex min-w-0 items-center gap-1.5 text-sky-300">
                                                <Link2 className="h-3 w-3 shrink-0" />
                                                <span className="truncate font-semibold">
                                                    {lnk.label}
                                                </span>
                                                <span className="truncate text-[10px] text-zinc-500">
                                                    ({lnk.url})
                                                </span>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setTaskReferenceLinks(
                                                        (prev) =>
                                                            prev.filter(
                                                                (_, i) =>
                                                                    i !== idx,
                                                            ),
                                                    )
                                                }
                                                className="shrink-0 text-zinc-500 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : null}

                            {taskReferenceFiles.length > 0 ? (
                                <div className="space-y-1">
                                    {taskReferenceFiles.map((file, idx) => (
                                        <div
                                            key={`draft-file-${idx}`}
                                            className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/20 bg-sky-500/5 px-2.5 py-1.5 text-xs text-zinc-200"
                                        >
                                            <span className="flex min-w-0 items-center gap-1.5">
                                                <Paperclip className="h-3 w-3 shrink-0 text-sky-400" />
                                                <span className="truncate">
                                                    {file.name}
                                                </span>
                                            </span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setTaskReferenceFiles(
                                                        (prev) =>
                                                            prev.filter(
                                                                (_, i) =>
                                                                    i !== idx,
                                                            ),
                                                    )
                                                }
                                                className="shrink-0 text-zinc-500 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-3 w-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            ) : null}

                            <div className="grid gap-1.5 sm:grid-cols-5">
                                <input
                                    type="text"
                                    value={taskRefLabel}
                                    onChange={(e) =>
                                        setTaskRefLabel(e.target.value)
                                    }
                                    placeholder="Label (e.g. Figma)"
                                    className="rounded-lg border border-white/10 bg-[#121216] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-sky-400 sm:col-span-2"
                                />
                                <div className="flex gap-1.5 sm:col-span-3">
                                    <input
                                        type="text"
                                        value={taskRefUrl}
                                        onChange={(e) =>
                                            setTaskRefUrl(e.target.value)
                                        }
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter') {
                                                e.preventDefault();
                                                addDraftReferenceLink();
                                            }
                                        }}
                                        placeholder="Reference link (https://...)"
                                        className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-sky-400"
                                    />
                                    <button
                                        type="button"
                                        onClick={addDraftReferenceLink}
                                        className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 hover:text-black"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Add
                                    </button>
                                </div>
                            </div>
                        </div>

                        {/* Required Proof / Deliverables (Super Admin & Team Leader) */}
                        {canManageTasks ? (
                            <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                                <div>
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
                                        <FileCheck2 className="h-3.5 w-3.5" />
                                        Required Proof to Submit (Optional)
                                    </span>
                                    <p className="mt-0.5 text-[10px] text-zinc-500">
                                        Choose what the member must provide when
                                        clicking Submit for Checking (leave
                                        unchecked for simple tasks).
                                    </p>
                                </div>

                                <div className="flex flex-wrap gap-2">
                                    {DELIVERABLE_OPTIONS.map((opt) => {
                                        const active =
                                            taskRequiredDeliverables.includes(
                                                opt.id,
                                            );
                                        return (
                                            <button
                                                key={opt.id}
                                                type="button"
                                                onClick={() =>
                                                    toggleTaskRequiredDeliverable(
                                                        opt.id,
                                                    )
                                                }
                                                title={opt.hint}
                                                className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                                                    active
                                                        ? 'border-[#FBBF24]/60 bg-[#FBBF24]/15 text-[#FBBF24]'
                                                        : 'border-white/10 bg-black/25 text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                                                }`}
                                            >
                                                {active ? (
                                                    <CheckSquare className="h-3.5 w-3.5" />
                                                ) : (
                                                    <Square className="h-3.5 w-3.5" />
                                                )}
                                                {opt.label}
                                            </button>
                                        );
                                    })}
                                </div>

                                <input
                                    type="text"
                                    value={taskDeliverableHint}
                                    onChange={(e) =>
                                        setTaskDeliverableHint(e.target.value)
                                    }
                                    placeholder="Optional deliverable hint (e.g. Figma link, staging URL, poster file, or event sheet)"
                                    className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                />
                            </div>
                        ) : null}

                        <div
                            className={`grid gap-3 ${canManageTasks ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}
                        >
                            {canManageTasks ? (
                                <div>
                                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                        Column
                                    </label>
                                    <select
                                        value={taskListId}
                                        onChange={(e) =>
                                            setTaskListId(e.target.value)
                                        }
                                        className="w-full rounded-lg border border-white/15 bg-[#18181d] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                    >
                                        {lists.map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : null}

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                    Priority
                                </label>
                                <select
                                    value={taskPriority}
                                    onChange={(e) =>
                                        setTaskPriority(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-white/15 bg-[#18181d] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                >
                                    {Object.entries(PRIORITY_STYLES).map(
                                        ([key, info]) => (
                                            <option key={key} value={key}>
                                                {info.label}
                                            </option>
                                        ),
                                    )}
                                </select>
                            </div>

                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                    Due Date
                                </label>
                                <input
                                    type="date"
                                    value={taskDueDate}
                                    onChange={(e) =>
                                        setTaskDueDate(e.target.value)
                                    }
                                    className="w-full rounded-lg border border-white/15 bg-[#18181d] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24]"
                                />
                            </div>
                        </div>

                        <div>
                            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Labels
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {LABEL_PRESETS.map((preset) => {
                                    const active = taskLabels.some(
                                        (l) => l.name === preset.name,
                                    );
                                    const hasSubmissionOutput =
                                        (card.submission_links ?? []).length >
                                            0 ||
                                        (card.submission_attachments ?? [])
                                            .length > 0 ||
                                        Boolean(
                                            (
                                                card.submission_notes || ''
                                            ).trim(),
                                        );
                                    const canReturnToTask =
                                        isMember &&
                                        listStage === 'in_progress' &&
                                        assignedToMe &&
                                        doneChecks === 0 &&
                                        !hasSubmissionOutput;
                                    const refCount =
                                        (card.reference_links ?? []).length +
                                        (card.reference_attachments ?? [])
                                            .length;
                                    const requiredDeliverables =
                                        card.required_deliverables ?? [];

                                    return (
                                        <button
                                            key={preset.name}
                                            type="button"
                                            onClick={() =>
                                                toggleTaskLabel(preset)
                                            }
                                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
                                                active
                                                    ? LABEL_COLOR_CLASSES[
                                                          preset.color
                                                      ]
                                                    : 'border-white/10 bg-black/30 text-zinc-500 hover:text-zinc-300'
                                            }`}
                                        >
                                            {preset.name}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>
                    </div>

                    {/* Multiple Assignees Selector (Super Admin & Team Leader) */}
                    {canManageTasks ? (
                        <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Assignees ({taskAssigneeIds.length})
                            </label>
                            <p className="mb-2 text-[10px] text-zinc-500">
                                Click multiple members to assign them together.
                            </p>
                            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                                {assignableMembers.length === 0 ? (
                                    <p className="text-xs text-zinc-500">
                                        No assignable team members yet.
                                    </p>
                                ) : (
                                    assignableMembers.map((m) => {
                                        const assigned =
                                            taskAssigneeIds.includes(
                                                m.admin_user_id,
                                            );
                                        const hasSubmissionOutput =
                                        (card.submission_links ?? []).length >
                                            0 ||
                                        (card.submission_attachments ?? [])
                                            .length > 0 ||
                                        Boolean(
                                            (
                                                card.submission_notes || ''
                                            ).trim(),
                                        );
                                    const canReturnToTask =
                                        isMember &&
                                        listStage === 'in_progress' &&
                                        assignedToMe &&
                                        doneChecks === 0 &&
                                        !hasSubmissionOutput;
                                    const refCount =
                                        (card.reference_links ?? []).length +
                                        (card.reference_attachments ?? [])
                                            .length;
                                    const requiredDeliverables =
                                        card.required_deliverables ?? [];

                                    return (
                                            <button
                                                key={m.admin_user_id}
                                                type="button"
                                                onClick={() =>
                                                    toggleTaskAssignee(
                                                        m.admin_user_id,
                                                    )
                                                }
                                                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition ${
                                                    assigned
                                                        ? 'border-[#FBBF24]/60 bg-[#FBBF24]/10'
                                                        : 'border-white/5 bg-black/25 hover:border-white/15'
                                                }`}
                                            >
                                                <div className="flex min-w-0 items-center gap-2">
                                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-white">
                                                        {getInitials(m.name)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-semibold text-white">
                                                            {m.name}
                                                        </p>
                                                        <span
                                                            className={`inline-block rounded border px-1.5 text-[9px] font-semibold ${getTitleBadgeClass(m.team_role, workspace?.titles)}`}
                                                        >
                                                            {m.team_role}
                                                        </span>
                                                    </div>
                                                </div>
                                                {assigned ? (
                                                    <span className="text-[10px] font-bold text-[#FBBF24]">
                                                        ✓
                                                    </span>
                                                ) : null}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>
                    ) : null}
                </form>
            </BaseModal>

            {/* Card Detail Modal */}
            <CardDetailModal
                isOpen={Boolean(activeCard)}
                card={activeCard}
                listStage={activeCardListStage}
                workspaceId={workspace.id}
                boardId={board.id}
                apiBase={apiBase}
                members={assignableMembers}
                workspaceTitles={workspace?.titles || []}
                canEdit={canEdit}
                canManageTasks={canManageTasks}
                canReviewTasks={canReviewTasks}
                isMember={isMember}
                currentAdminId={currentAdminId}
                onClose={() => setActiveCard(null)}
                onCardUpdated={handleCardUpdated}
                onCardMoved={upsertCardIntoLists}
                onCardDeleted={handleCardDeleted}
                onOpenSubmitModal={(cardToSubmit) =>
                    setSubmitModalCard(cardToSubmit)
                }
            />

            {/* Submit for Checking Proof Modal */}
            <SubmitTaskModal
                isOpen={Boolean(submitModalCard)}
                card={submitModalCard}
                apiBase={apiBase}
                onClose={() => setSubmitModalCard(null)}
                onSubmitted={(updatedCard) => upsertCardIntoLists(updatedCard)}
            />

            {/* Project Members Modal */}
            <BaseModal
                isOpen={membersOpen}
                onClose={() => setMembersOpen(false)}
                title={`Project Members — ${board.title}`}
                maxWidth="max-w-2xl"
            >
                <div className="space-y-4">
                    {canManageMembers ? (
                        <form
                            onSubmit={handleAddBoardMember}
                            className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4"
                        >
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                <UserPlus className="h-4 w-4" />
                                Add / Override Project Member
                            </div>
                            <div className="grid gap-2 sm:grid-cols-3">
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
                                    <option value="">Select staff...</option>
                                    {staffUsers.map((u) => (
                                        <option key={u.id} value={u.id}>
                                            {u.name}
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
                                    className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white"
                                >
                                    {(visibleJobDescriptions.length > 0
                                        ? visibleJobDescriptions
                                        : ['Member']
                                    ).map((r) => (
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
                                    className="rounded-lg border border-white/15 bg-[#121216] px-3 py-2 text-xs text-white"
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
                                    className="rounded-lg bg-[#FBBF24] px-4 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D]"
                                >
                                    Save Member
                                </button>
                            </div>
                        </form>
                    ) : null}

                    <div className="space-y-2">
                        {assignableMembers.map((m) => (
                            <div
                                key={`${m.source}-${m.admin_user_id}`}
                                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#18181d] px-3.5 py-2.5"
                            >
                                <div className="flex items-center gap-3">
                                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FBBF24]/20 text-xs font-bold text-[#FBBF24]">
                                        {getInitials(m.name)}
                                    </span>
                                    <div>
                                        <p className="text-sm font-semibold text-white">
                                            {m.name}
                                        </p>
                                        <p className="text-xs text-zinc-400">
                                            {m.email}
                                        </p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <span
                                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${getTitleBadgeClass(m.team_role, workspace?.titles)}`}
                                    >
                                        {m.team_role}
                                    </span>
                                    <span
                                        className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${ACCESS_ROLE_STYLES[m.access_role] ?? ''}`}
                                    >
                                        {m.access_role}
                                    </span>
                                    {canManageMembers && m.board_member_id ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                router.delete(
                                                    `${apiBase}/members/${m.board_member_id}`,
                                                    { preserveScroll: true },
                                                )
                                            }
                                            className="rounded-lg border border-white/10 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:text-rose-400"
                                            title="Remove project override"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    ) : null}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </BaseModal>

            {/* Activity Log Modal */}
            <BaseModal
                isOpen={activityOpen}
                onClose={() => setActivityOpen(false)}
                title="Project Activity Feed"
                maxWidth="max-w-lg"
            >
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                    {activities.length === 0 ? (
                        <p className="py-6 text-center text-sm text-zinc-500">
                            No activity recorded yet.
                        </p>
                    ) : (
                        activities.map((act) => (
                            <div
                                key={act.id}
                                className="rounded-xl border border-white/10 bg-[#18181d] px-3.5 py-2.5 text-xs"
                            >
                                <p className="text-zinc-200">
                                    <strong className="text-white">
                                        {act.actor_name}
                                    </strong>{' '}
                                    {formatActivityMessage(act)}
                                </p>
                                <p className="mt-1 text-[10px] text-zinc-500">
                                    {act.created_at}
                                </p>
                            </div>
                        ))
                    )}
                </div>
            </BaseModal>

            {/* Project Settings Modal */}
            <BaseModal
                isOpen={settingsOpen}
                onClose={() => setSettingsOpen(false)}
                title="Project Settings"
                maxWidth="max-w-lg"
                footer={
                    <div className="flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => {
                                setSettingsOpen(false);
                                setDeleteBoardOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                        >
                            <Trash2 className="h-3.5 w-3.5" />
                            Delete Project
                        </button>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => setSettingsOpen(false)}
                                className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-xs font-semibold text-white"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleSaveBoardSettings}
                                disabled={settingsForm.processing}
                                className="rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-black hover:bg-[#FCD34D]"
                            >
                                Save Settings
                            </button>
                        </div>
                    </div>
                }
            >
                <form onSubmit={handleSaveBoardSettings} className="space-y-4">
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Project Name
                        </label>
                        <input
                            type="text"
                            required
                            value={settingsForm.data.title}
                            onChange={(e) =>
                                settingsForm.setData('title', e.target.value)
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Description
                        </label>
                        <textarea
                            rows={2}
                            value={settingsForm.data.description}
                            onChange={(e) =>
                                settingsForm.setData(
                                    'description',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                        />
                    </div>
                    <div>
                        <label className="mb-1 block text-xs font-semibold text-zinc-300">
                            Visibility
                        </label>
                        <select
                            value={settingsForm.data.visibility}
                            onChange={(e) =>
                                settingsForm.setData(
                                    'visibility',
                                    e.target.value,
                                )
                            }
                            className="w-full rounded-lg border border-white/15 bg-[#18181b] px-3 py-2 text-sm text-white"
                        >
                            <option value="workspace">Department</option>
                            <option value="private">Private</option>
                        </select>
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
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        onClick={() =>
                                            settingsForm.setData(
                                                'cover_theme',
                                                key,
                                            )
                                        }
                                        className={`h-10 rounded-xl bg-gradient-to-br ${t.swatch} ${
                                            settingsForm.data.cover_theme ===
                                            key
                                                ? 'ring-2 ring-[#FBBF24] ring-offset-2 ring-offset-[#121215]'
                                                : 'opacity-70 hover:opacity-100'
                                        }`}
                                        title={t.label}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </form>
            </BaseModal>

            {/* Delete Project Confirmation */}
            <DeleteConfirmationModal
                isOpen={deleteBoardOpen}
                onClose={() => setDeleteBoardOpen(false)}
                onConfirm={() => router.delete(apiBase)}
                title="Delete Project"
                message={`Delete "${board.title}" and all of its lists and tasks?`}
            />
        </div>
    );
}
