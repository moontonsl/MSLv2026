import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import CardDetailModal from '@/Components/Admin/Workspace/CardDetailModal';
import {
    ACCESS_ROLE_STYLES,
    BOARD_COVER_THEMES,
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
    Calendar,
    CheckSquare,
    Eye,
    GripVertical,
    Lock,
    MessageSquare,
    Plus,
    Search,
    Settings,
    Square,
    Star,
    Trash2,
    UserPlus,
    Users,
    X,
} from 'lucide-react';
import { useMemo, useState } from 'react';

export default function WorkspaceBoard({
    workspace,
    board,
    members = [],
    lists: initialLists = [],
    activities = [],
    staffUsers = [],
    teamRoles = [],
    accessRoles = [],
    coverThemes = [],
    currentAdminId = null,
    apiBase: initialApiBase = null,
}) {
    const [lists, setLists] = useState(initialLists);
    const [search, setSearch] = useState('');
    const [roleFilter, setRoleFilter] = useState('all');
    const [priorityFilter, setPriorityFilter] = useState('all');

    const [addingList, setAddingList] = useState(false);
    const [newListTitle, setNewListTitle] = useState('');
    const [addingCardListId, setAddingCardListId] = useState(null);
    const [newCardTitle, setNewCardTitle] = useState('');

    // Dedicated Create Task Modal state (used by Super Admin & quick full-task creation)
    const [createTaskOpen, setCreateTaskOpen] = useState(false);
    const [taskListId, setTaskListId] = useState(() => initialLists[0]?.id ?? '');
    const [taskTitle, setTaskTitle] = useState('');
    const [taskDescription, setTaskDescription] = useState('');
    const [taskPriority, setTaskPriority] = useState('medium');
    const [taskDueDate, setTaskDueDate] = useState('');
    const [taskLabels, setTaskLabels] = useState([]);
    const [taskAssigneeIds, setTaskAssigneeIds] = useState([]);
    const [taskChecklists, setTaskChecklists] = useState([]);
    const [taskChecklistInput, setTaskChecklistInput] = useState('');
    const [taskSubmitting, setTaskSubmitting] = useState(false);
    const [taskError, setTaskError] = useState('');

    const [activeCard, setActiveCard] = useState(null);
    const [activityOpen, setActivityOpen] = useState(false);
    const [membersOpen, setMembersOpen] = useState(false);
    const [settingsOpen, setSettingsOpen] = useState(false);
    const [deleteBoardOpen, setDeleteBoardOpen] = useState(false);

    // Drag-and-drop state
    const [dragCard, setDragCard] = useState(null);
    const [dragOverListId, setDragOverListId] = useState(null);
    const [dragListId, setDragListId] = useState(null);

    const { auth } = usePage().props;
    const isSuperAdmin = Boolean(board.is_super_admin ?? auth?.is_super_admin);
    const canEdit = isSuperAdmin ? false : Boolean(board.can_edit);
    const canCreateTask = isSuperAdmin
        ? true
        : Boolean(board.can_create_task ?? board.can_edit);
    const canManageTasks = isSuperAdmin
        ? true
        : Boolean(board.can_manage_tasks ?? canCreateTask);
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

    // Filtered cards check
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

    const handleAddList = async (e) => {
        e.preventDefault();
        if (!canEdit || !newListTitle.trim()) return;
        const { data } = await axios.post(`${apiBase}/lists`, {
            title: newListTitle.trim(),
        });
        setLists((prev) => [...prev, data.list]);
        setNewListTitle('');
        setAddingList(false);
    };

    const handleDeleteList = async (listId) => {
        if (!canEdit) return;
        if (!window.confirm('Delete this list and all cards inside it?'))
            return;
        await axios.delete(`${apiBase}/lists/${listId}`);
        setLists((prev) => prev.filter((l) => l.id !== listId));
    };

    const handleAddCard = async (e, listId) => {
        e.preventDefault();
        if (!canCreateTask || !newCardTitle.trim()) return;
        const { data } = await axios.post(`${apiBase}/lists/${listId}/cards`, {
            title: newCardTitle.trim(),
        });
        setLists((prev) =>
            prev.map((l) =>
                l.id === listId ? { ...l, cards: [...l.cards, data.card] } : l,
            ),
        );
        setNewCardTitle('');
        setAddingCardListId(null);
    };

    const openCreateTaskModal = (preferredListId = null) => {
        const targetId = preferredListId ?? lists[0]?.id ?? '';
        setTaskListId(targetId);
        setTaskTitle('');
        setTaskDescription('');
        setTaskPriority('medium');
        setTaskDueDate('');
        setTaskLabels([]);
        setTaskAssigneeIds([]);
        setTaskChecklists([]);
        setTaskChecklistInput('');
        setTaskError('');
        setCreateTaskOpen(true);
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
        try {
            const { data } = await axios.post(
                `${apiBase}/lists/${taskListId}/cards`,
                {
                    title: taskTitle.trim(),
                    description: taskDescription.trim() || null,
                    priority: taskPriority,
                    due_date: taskDueDate || null,
                    labels: taskLabels,
                    assignee_ids: taskAssigneeIds,
                    checklists: finalChecklists,
                },
            );
            const numericListId = Number(taskListId);
            setLists((prev) =>
                prev.map((l) =>
                    l.id === numericListId
                        ? { ...l, cards: [...l.cards, data.card] }
                        : l,
                ),
            );
            setCreateTaskOpen(false);
        } catch (err) {
            setTaskError(
                err?.response?.data?.message || 'Failed to create task.',
            );
        } finally {
            setTaskSubmitting(false);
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
    const onCardDragStart = (e, card, sourceListId) => {
        if (!canEdit) return;
        e.stopPropagation();
        setDragCard({ card, sourceListId });
        e.dataTransfer.effectAllowed = 'move';
    };

    const onListDragOver = (e, targetListId) => {
        if (!canEdit) return;
        e.preventDefault();
        if (dragCard && dragOverListId !== targetListId) {
            setDragOverListId(targetListId);
        }
    };

    const onListDrop = async (e, targetListId, targetIndex = null) => {
        if (!canEdit) return;
        e.preventDefault();
        e.stopPropagation();

        // List horizontal reorder
        if (dragListId && dragListId !== targetListId && !dragCard) {
            const nextLists = [...lists];
            const fromIdx = nextLists.findIndex((l) => l.id === dragListId);
            const toIdx = nextLists.findIndex((l) => l.id === targetListId);
            if (fromIdx !== -1 && toIdx !== -1) {
                const [moved] = nextLists.splice(fromIdx, 1);
                nextLists.splice(toIdx, 0, moved);
                setLists(nextLists);
                await axios.post(`${apiBase}/lists/reorder`, {
                    list_ids: nextLists.map((l) => l.id),
                });
            }
            setDragListId(null);
            return;
        }

        // Card move across or within lists
        if (!dragCard) return;
        const { card, sourceListId } = dragCard;

        const targetList = lists.find((l) => l.id === targetListId);
        if (!targetList) {
            setDragCard(null);
            setDragOverListId(null);
            return;
        }

        const insertPosition =
            targetIndex !== null ? targetIndex : targetList.cards.length;

        // Optimistic update
        setLists((prev) =>
            prev.map((l) => {
                if (l.id === sourceListId && l.id === targetListId) {
                    const remaining = l.cards.filter((c) => c.id !== card.id);
                    const bounded = Math.min(insertPosition, remaining.length);
                    remaining.splice(bounded, 0, {
                        ...card,
                        list_id: targetListId,
                    });
                    return { ...l, cards: remaining };
                }
                if (l.id === sourceListId) {
                    return {
                        ...l,
                        cards: l.cards.filter((c) => c.id !== card.id),
                    };
                }
                if (l.id === targetListId) {
                    const nextCards = [...l.cards];
                    const bounded = Math.min(insertPosition, nextCards.length);
                    nextCards.splice(bounded, 0, {
                        ...card,
                        list_id: targetListId,
                    });
                    return { ...l, cards: nextCards };
                }
                return l;
            }),
        );

        setDragCard(null);
        setDragOverListId(null);

        try {
            await axios.post(`${apiBase}/cards/${card.id}/move`, {
                target_list_id: targetListId,
                position: insertPosition,
            });
        } catch {
            router.reload({ only: ['lists'] });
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
                                    New Task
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
                                placeholder="Search cards..."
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

            {/* Full-Viewport Standalone Kanban Canvas */}
            <main className="flex flex-1 items-start gap-4 overflow-x-auto px-4 py-5 sm:px-6">
                    {lists.map((list) => {
                        const visibleCards = list.cards.filter(matchesFilters);
                        const isDropTarget = dragOverListId === list.id;

                        return (
                            <div
                                key={list.id}
                                draggable={canEdit}
                                onDragStart={() => {
                                    if (canEdit && !dragCard)
                                        setDragListId(list.id);
                                }}
                                onDragOver={(e) => onListDragOver(e, list.id)}
                                onDragLeave={() => {
                                    if (dragOverListId === list.id)
                                        setDragOverListId(null);
                                }}
                                onDrop={(e) => onListDrop(e, list.id)}
                                className={`flex w-72 shrink-0 flex-col rounded-2xl border bg-[#121216] p-3 transition ${
                                    isDropTarget
                                        ? 'border-[#FBBF24] ring-1 ring-[#FBBF24]/50'
                                        : 'border-white/10'
                                }`}
                            >
                                {/* List Header */}
                                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                                    <div className="flex min-w-0 items-center gap-1.5">
                                        {canEdit ? (
                                            <GripVertical className="h-4 w-4 shrink-0 cursor-grab text-zinc-600" />
                                        ) : null}
                                        <h3 className="truncate text-sm font-bold text-white">
                                            {list.title}
                                        </h3>
                                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                                            {visibleCards.length}
                                        </span>
                                    </div>
                                    {canEdit ? (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                handleDeleteList(list.id)
                                            }
                                            className="rounded-lg p-1 text-zinc-500 transition hover:bg-white/5 hover:text-rose-400"
                                            title="Delete list"
                                        >
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </button>
                                    ) : null}
                                </div>

                                {/* Cards */}
                                <div className="space-y-2.5">
                                    {visibleCards.map((card, cardIdx) => {
                                        const priorityInfo =
                                            PRIORITY_STYLES[card.priority] ??
                                            PRIORITY_STYLES.medium;
                                        const totalChecks = (
                                            card.checklists ?? []
                                        ).length;
                                        const doneChecks = (
                                            card.checklists ?? []
                                        ).filter((c) => c.is_completed).length;
                                        const isOverdue =
                                            card.due_date &&
                                            new Date(card.due_date) <
                                                new Date();

                                        return (
                                            <div
                                                key={card.id}
                                                draggable={canEdit}
                                                onDragStart={(e) =>
                                                    onCardDragStart(
                                                        e,
                                                        card,
                                                        list.id,
                                                    )
                                                }
                                                onDragEnd={() => {
                                                    setDragCard(null);
                                                    setDragOverListId(null);
                                                }}
                                                onDrop={(e) =>
                                                    onListDrop(
                                                        e,
                                                        list.id,
                                                        cardIdx,
                                                    )
                                                }
                                                onClick={() =>
                                                    setActiveCard(card)
                                                }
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
                                                                    card
                                                                        .comments
                                                                        .length
                                                                }
                                                            </span>
                                                        ) : null}
                                                    </div>

                                                    {/* Assignees */}
                                                    {(card.assignee_ids ?? [])
                                                        .length > 0 ? (
                                                        <div className="flex -space-x-1.5">
                                                            {card.assignee_ids
                                                                .slice(0, 3)
                                                                .map((id) => {
                                                                    const m =
                                                                        memberById[
                                                                            id
                                                                        ];
                                                                    if (!m)
                                                                        return null;
                                                                    return (
                                                                        <span
                                                                            key={
                                                                                id
                                                                            }
                                                                            title={`${m.name} (${m.team_role})`}
                                                                            className="flex h-6 w-6 items-center justify-center rounded-full border border-[#1a1a20] bg-[#FBBF24]/20 text-[9px] font-bold text-[#FBBF24]"
                                                                        >
                                                                            {getInitials(
                                                                                m.name,
                                                                            )}
                                                                        </span>
                                                                    );
                                                                })}
                                                        </div>
                                                    ) : null}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                {/* Add Task Footer */}
                                {canEdit ? (
                                    <div className="mt-3">
                                        {addingCardListId === list.id ? (
                                            <form
                                                onSubmit={(e) =>
                                                    handleAddCard(e, list.id)
                                                }
                                                className="space-y-2"
                                            >
                                                <textarea
                                                    autoFocus
                                                    rows={2}
                                                    value={newCardTitle}
                                                    onChange={(e) =>
                                                        setNewCardTitle(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Enter task title..."
                                                    className="w-full rounded-xl border border-[#FBBF24]/60 bg-[#1a1a20] p-2.5 text-xs text-white placeholder:text-zinc-500 outline-none"
                                                />
                                                <div className="flex items-center gap-1.5">
                                                    <button
                                                        type="submit"
                                                        className="rounded-lg bg-[#FBBF24] px-3 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D]"
                                                    >
                                                        Add Task
                                                    </button>
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            setAddingCardListId(
                                                                null,
                                                            );
                                                            setNewCardTitle('');
                                                        }}
                                                        className="rounded-lg p-1.5 text-zinc-400 hover:text-white"
                                                    >
                                                        <X className="h-4 w-4" />
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setAddingCardListId(
                                                        list.id,
                                                    );
                                                    setNewCardTitle('');
                                                }}
                                                className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-white/5 hover:text-white"
                                            >
                                                <Plus className="h-4 w-4" />
                                                Add a task
                                            </button>
                                        )}
                                    </div>
                                ) : canCreateTask ? (
                                    <div className="mt-3">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                openCreateTaskModal(list.id)
                                            }
                                            className="flex w-full items-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-semibold text-zinc-400 transition hover:bg-[#FBBF24]/10 hover:text-[#FBBF24]"
                                        >
                                            <Plus className="h-4 w-4" />
                                            Create task here
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        );
                    })}

                    {/* Add Another List Column */}
                    {canEdit ? (
                        <div className="w-72 shrink-0">
                            {addingList ? (
                                <form
                                    onSubmit={handleAddList}
                                    className="space-y-2 rounded-2xl border border-[#FBBF24]/40 bg-[#121216] p-3"
                                >
                                    <input
                                        autoFocus
                                        type="text"
                                        value={newListTitle}
                                        onChange={(e) =>
                                            setNewListTitle(e.target.value)
                                        }
                                        placeholder="Enter list title..."
                                        className="w-full rounded-lg border border-white/15 bg-[#18181d] px-3 py-2 text-sm text-white outline-none focus:border-[#FBBF24]"
                                    />
                                    <div className="flex items-center gap-1.5">
                                        <button
                                            type="submit"
                                            className="rounded-lg bg-[#FBBF24] px-3.5 py-1.5 text-xs font-bold text-black hover:bg-[#FCD34D]"
                                        >
                                            Add List
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => {
                                                setAddingList(false);
                                                setNewListTitle('');
                                            }}
                                            className="rounded-lg p-1.5 text-zinc-400 hover:text-white"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                </form>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => setAddingList(true)}
                                    className="flex w-full items-center gap-2 rounded-2xl border border-dashed border-white/15 bg-white/[0.03] px-4 py-3 text-sm font-semibold text-zinc-300 transition hover:border-[#FBBF24]/50 hover:bg-[#FBBF24]/5 hover:text-[#FBBF24]"
                                >
                                    <Plus className="h-4 w-4" />
                                    Add another list
                                </button>
                            )}
                        </div>
                    ) : null}
            </main>

            {/* Create Task Modal (Super Admin & Editors) */}
            <BaseModal
                isOpen={createTaskOpen}
                onClose={() => setCreateTaskOpen(false)}
                title={`Create Task — ${board.title}`}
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
                            {taskSubmitting ? 'Creating...' : 'Create Task'}
                        </button>
                    </div>
                }
            >
                <form
                    onSubmit={handleCreateTaskSubmit}
                    className="grid gap-5 lg:grid-cols-3"
                >
                    <div className="space-y-4 lg:col-span-2">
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

                        <div className="grid gap-3 sm:grid-cols-3">
                            <div>
                                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                    List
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

                    {/* Assignees (Department Team Leader & Members Only — Never Super Admin) */}
                    <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                        <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                            Assignees
                        </label>
                        <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
                            {assignableMembers.length === 0 ? (
                                <p className="text-xs text-zinc-500">
                                    No assignable team members yet. Assign a
                                    Team Leader and department members first.
                                </p>
                            ) : (
                                assignableMembers.map((m) => {
                                    const assigned = taskAssigneeIds.includes(
                                        m.admin_user_id,
                                    );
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
                </form>
            </BaseModal>

            {/* Card Detail Modal */}
            <CardDetailModal
                isOpen={Boolean(activeCard)}
                card={activeCard}
                workspaceId={workspace.id}
                boardId={board.id}
                apiBase={apiBase}
                members={assignableMembers}
                workspaceTitles={workspace?.titles || []}
                canEdit={canEdit}
                canManageTasks={canManageTasks}
                currentAdminId={currentAdminId}
                onClose={() => setActiveCard(null)}
                onCardUpdated={handleCardUpdated}
                onCardDeleted={handleCardDeleted}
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
                                    {(visibleJobDescriptions.length > 0 ? visibleJobDescriptions : ['Member']).map((r) => (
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
                message={`Delete "${board.title}" and all of its lists and cards?`}
            />
        </div>
    );
}
