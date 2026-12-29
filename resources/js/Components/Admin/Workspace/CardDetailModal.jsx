import BaseModal from '@/Components/Admin/BaseModal';
import {
    getInitials,
    getTitleBadgeClass,
    LABEL_COLOR_CLASSES,
    LABEL_PRESETS,
    PRIORITY_STYLES,
} from '@/Components/Admin/Workspace/workspaceThemes';
import axios from 'axios';
import {
    AlertTriangle,
    Calendar,
    CheckCircle2,
    CheckSquare,
    Hand,
    MessageSquare,
    Plus,
    RotateCcw,
    Save,
    Send,
    Square,
    Tag,
    Trash2,
    Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';

export default function CardDetailModal({
    isOpen,
    card,
    listStage = 'task',
    workspaceId,
    boardId,
    apiBase = null,
    members = [],
    workspaceTitles = [],
    canEdit = false,
    canManageTasks = null,
    canReviewTasks = false,
    isMember = false,
    currentAdminId = null,
    onClose,
    onCardUpdated,
    onCardMoved,
    onCardDeleted,
}) {
    const canModifyTask =
        canManageTasks !== null ? Boolean(canManageTasks) : Boolean(canEdit);
    const isAssignedToMe =
        currentAdminId !== null &&
        Array.isArray(card?.assignee_ids) &&
        card.assignee_ids.map(Number).includes(Number(currentAdminId));
    const canToggleCheck = Boolean(canEdit) && (!isMember || isAssignedToMe);
    const canComment = canModifyTask || Boolean(canEdit);

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [priority, setPriority] = useState('medium');
    const [dueDate, setDueDate] = useState('');
    const [labels, setLabels] = useState([]);
    const [assigneeIds, setAssigneeIds] = useState([]);
    const [checklists, setChecklists] = useState([]);
    const [comments, setComments] = useState([]);

    const [newCheckTitle, setNewCheckTitle] = useState('');
    const [newComment, setNewComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const [revisionOpen, setRevisionOpen] = useState(false);
    const [revisionNote, setRevisionNote] = useState('');

    useEffect(() => {
        if (!card) return;
        setTitle(card.title || '');
        setDescription(card.description || '');
        setPriority(card.priority || 'medium');
        setDueDate(card.due_date || '');
        setLabels(Array.isArray(card.labels) ? card.labels : []);
        setAssigneeIds(
            Array.isArray(card.assignee_ids) ? card.assignee_ids : [],
        );
        setChecklists(Array.isArray(card.checklists) ? card.checklists : []);
        setComments(Array.isArray(card.comments) ? card.comments : []);
        setNewCheckTitle('');
        setNewComment('');
        setRevisionOpen(false);
        setRevisionNote('');
    }, [card]);

    if (!card) return null;

    const baseUrl = apiBase
        ? `${apiBase}/cards/${card.id}`
        : `/admin/workspaces/${workspaceId}/boards/${boardId}/cards/${card.id}`;

    const handleSave = async () => {
        if (!canModifyTask || !title.trim()) return;
        setSaving(true);
        try {
            const { data } = await axios.patch(baseUrl, {
                title: title.trim(),
                description,
                priority,
                due_date: dueDate || null,
                labels,
                assignee_ids: assigneeIds,
            });
            onCardUpdated?.(data.card);
        } finally {
            setSaving(false);
        }
    };

    const toggleLabel = (preset) => {
        if (!canModifyTask) return;
        const exists = labels.some((l) => l.name === preset.name);
        setLabels(
            exists
                ? labels.filter((l) => l.name !== preset.name)
                : [...labels, preset],
        );
    };

    const toggleAssignee = (adminUserId) => {
        if (!canModifyTask) return;
        const exists = assigneeIds.includes(adminUserId);
        setAssigneeIds(
            exists
                ? assigneeIds.filter((id) => id !== adminUserId)
                : [...assigneeIds, adminUserId],
        );
    };

    const handleAddChecklist = async (e) => {
        e.preventDefault();
        if (!canModifyTask || !newCheckTitle.trim()) return;
        const { data } = await axios.post(`${baseUrl}/checklists`, {
            title: newCheckTitle.trim(),
        });
        const next = [...checklists, data.item];
        setChecklists(next);
        setNewCheckTitle('');
        onCardUpdated?.({ ...card, checklists: next });
    };

    const handleToggleChecklist = async (item) => {
        if (!canToggleCheck) return;
        const { data } = await axios.patch(`${baseUrl}/checklists/${item.id}`);
        const next = checklists.map((c) => (c.id === item.id ? data.item : c));
        setChecklists(next);
        onCardUpdated?.({ ...card, checklists: next });
    };

    const handleDeleteChecklist = async (itemId) => {
        if (!canModifyTask) return;
        await axios.delete(`${baseUrl}/checklists/${itemId}`);
        const next = checklists.filter((c) => c.id !== itemId);
        setChecklists(next);
        onCardUpdated?.({ ...card, checklists: next });
    };

    const handleAddComment = async (e) => {
        e.preventDefault();
        if (!canComment || !newComment.trim()) return;
        const { data } = await axios.post(`${baseUrl}/comments`, {
            body: newComment.trim(),
        });
        const next = [data.comment, ...comments];
        setComments(next);
        setNewComment('');
        onCardUpdated?.({ ...card, comments: next });
    };

    const handleDeleteComment = async (commentId) => {
        if (!canComment) return;
        await axios.delete(`${baseUrl}/comments/${commentId}`);
        const next = comments.filter((c) => c.id !== commentId);
        setComments(next);
        onCardUpdated?.({ ...card, comments: next });
    };

    const handleDeleteCard = async () => {
        if (!canModifyTask) return;
        await axios.delete(baseUrl);
        onCardDeleted?.(card.id);
        onClose();
    };

    const handleGrabTask = async () => {
        if (actionBusy) return;
        setActionBusy(true);
        try {
            const { data } = await axios.post(`${baseUrl}/grab`);
            onCardMoved?.(data.card);
            onClose();
        } finally {
            setActionBusy(false);
        }
    };

    const handleSubmitForReview = async () => {
        if (actionBusy) return;
        setActionBusy(true);
        try {
            const { data } = await axios.post(`${baseUrl}/submit-review`);
            onCardMoved?.(data.card);
            onClose();
        } finally {
            setActionBusy(false);
        }
    };

    const handleReviewDecision = async (decision) => {
        if (actionBusy) return;
        setActionBusy(true);
        try {
            const { data } = await axios.post(`${baseUrl}/review`, {
                decision,
                revision_note: decision === 'revision' ? revisionNote.trim() : null,
            });
            onCardMoved?.(data.card);
            onClose();
        } finally {
            setActionBusy(false);
        }
    };

    const assignableMembers = members.filter(
        (m) =>
            !m.is_super_admin &&
            !['super admin', 'super_admin', 'core admin', 'core_admin'].includes(
                String(m.team_role || '').toLowerCase(),
            ),
    );

    const completedChecks = checklists.filter((c) => c.is_completed).length;
    const checkProgress =
        checklists.length > 0
            ? Math.round((completedChecks / checklists.length) * 100)
            : 0;

    const showMemberGrab =
        isMember && (listStage === 'task' || (listStage === 'revision' && isAssignedToMe));
    const showMemberSubmit =
        isMember && listStage === 'in_progress' && isAssignedToMe;
    const showLeaderReview = canReviewTasks && listStage === 'in_review';

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            title={
                canModifyTask
                    ? 'Edit Task Card'
                    : isMember
                      ? 'Task Details'
                      : 'Task Details (View Only)'
            }
            maxWidth="max-w-3xl"
            footer={
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                        {canModifyTask ? (
                            <button
                                type="button"
                                onClick={handleDeleteCard}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20"
                            >
                                <Trash2 className="h-3.5 w-3.5" />
                                Delete Task
                            </button>
                        ) : null}

                        {showMemberGrab ? (
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={handleGrabTask}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                            >
                                <Hand className="h-3.5 w-3.5" />
                                {listStage === 'revision'
                                    ? 'Resume Work (In Progress)'
                                    : 'Grab Task → In Progress'}
                            </button>
                        ) : null}

                        {showMemberSubmit ? (
                            <button
                                type="button"
                                disabled={actionBusy}
                                onClick={handleSubmitForReview}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
                            >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Submit for Checking (In Review)
                            </button>
                        ) : null}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3f3f46]"
                        >
                            Close
                        </button>
                        {canModifyTask ? (
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving || !title.trim()}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 py-2 text-xs font-bold text-black hover:bg-[#FCD34D] disabled:opacity-50"
                            >
                                <Save className="h-3.5 w-3.5" />
                                {saving ? 'Saving...' : 'Save Changes'}
                            </button>
                        ) : null}
                    </div>
                </div>
            }
        >
            <div className="space-y-4">
                {/* Revision Note Alert */}
                {card.revision_note ? (
                    <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <div>
                            <p className="font-bold uppercase tracking-wider text-rose-300">
                                Returned for Revision
                            </p>
                            <p className="mt-0.5 text-rose-100">
                                {card.revision_note}
                            </p>
                        </div>
                    </div>
                ) : null}

                {/* Team Leader Review Action Bar (In Review) */}
                {showLeaderReview ? (
                    <div className="space-y-3 rounded-xl border border-amber-400/35 bg-amber-500/10 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                    Team Leader Review Required
                                </p>
                                <p className="text-[11px] text-zinc-300">
                                    Approve to mark as Done, or return to
                                    Backlog / Revision with notes.
                                </p>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() =>
                                        setRevisionOpen((prev) => !prev)
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Return to Backlog / Revision
                                </button>
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() =>
                                        handleReviewDecision('approve')
                                    }
                                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
                                >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Approve &amp; Mark Done
                                </button>
                            </div>
                        </div>

                        {revisionOpen ? (
                            <div className="flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row">
                                <input
                                    type="text"
                                    value={revisionNote}
                                    onChange={(e) =>
                                        setRevisionNote(e.target.value)
                                    }
                                    placeholder="Optional revision note / what needs to be fixed..."
                                    className="flex-1 rounded-lg border border-rose-400/35 bg-[#121216] px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-rose-400"
                                />
                                <button
                                    type="button"
                                    disabled={actionBusy}
                                    onClick={() =>
                                        handleReviewDecision('revision')
                                    }
                                    className="shrink-0 rounded-lg bg-rose-500 px-4 py-2 text-xs font-bold text-white hover:bg-rose-400 disabled:opacity-50"
                                >
                                    Send Back for Revision
                                </button>
                            </div>
                        ) : null}
                    </div>
                ) : null}

                <div className="grid gap-6 lg:grid-cols-3">
                    {/* Main Column */}
                    <div className="space-y-5 lg:col-span-2">
                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Task Title
                            </label>
                            <input
                                type="text"
                                disabled={!canModifyTask}
                                value={title}
                                onChange={(e) => setTitle(e.target.value)}
                                className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3.5 py-2.5 text-base font-bold text-white outline-none focus:border-[#FBBF24] disabled:opacity-75"
                            />
                        </div>

                        <div>
                            <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Description
                            </label>
                            <textarea
                                rows={4}
                                disabled={!canModifyTask}
                                value={description}
                                onChange={(e) => setDescription(e.target.value)}
                                placeholder="Add details, acceptance criteria, reference links, or notes..."
                                className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3.5 py-2.5 text-sm text-zinc-200 placeholder:text-zinc-500 outline-none focus:border-[#FBBF24] disabled:opacity-75"
                            />
                        </div>

                        {/* Checklist Section */}
                        <div className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4">
                            <div className="flex items-center justify-between">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                    <CheckSquare className="h-4 w-4" />
                                    Checklist ({completedChecks}/
                                    {checklists.length})
                                </span>
                                {checklists.length > 0 ? (
                                    <span className="text-xs font-semibold text-zinc-400">
                                        {checkProgress}%
                                    </span>
                                ) : null}
                            </div>

                            {checklists.length > 0 ? (
                                <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                                    <div
                                        className="h-full rounded-full bg-emerald-400 transition-all"
                                        style={{ width: `${checkProgress}%` }}
                                    />
                                </div>
                            ) : null}

                            <div className="space-y-1.5">
                                {checklists.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex items-center justify-between gap-2 rounded-lg bg-black/25 px-3 py-2"
                                    >
                                        <button
                                            type="button"
                                            disabled={!canToggleCheck}
                                            title={
                                                !canToggleCheck
                                                    ? 'Only assigned team members or Team Leader can check off completed subtasks'
                                                    : undefined
                                            }
                                            onClick={() =>
                                                handleToggleChecklist(item)
                                            }
                                            className="flex flex-1 items-center gap-2 text-left text-sm disabled:cursor-default"
                                        >
                                            {item.is_completed ? (
                                                <CheckSquare className="h-4 w-4 shrink-0 text-emerald-400" />
                                            ) : (
                                                <Square className="h-4 w-4 shrink-0 text-zinc-500" />
                                            )}
                                            <span
                                                className={
                                                    item.is_completed
                                                        ? 'text-zinc-500 line-through'
                                                        : 'text-zinc-200'
                                                }
                                            >
                                                {item.title}
                                            </span>
                                        </button>
                                        {canModifyTask ? (
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleDeleteChecklist(
                                                        item.id,
                                                    )
                                                }
                                                className="text-zinc-500 hover:text-rose-400"
                                            >
                                                <Trash2 className="h-3.5 w-3.5" />
                                            </button>
                                        ) : null}
                                    </div>
                                ))}
                            </div>

                            {canModifyTask ? (
                                <form
                                    onSubmit={handleAddChecklist}
                                    className="flex gap-2"
                                >
                                    <input
                                        type="text"
                                        value={newCheckTitle}
                                        onChange={(e) =>
                                            setNewCheckTitle(e.target.value)
                                        }
                                        placeholder="Add a subtask..."
                                        className="flex-1 rounded-lg border border-white/10 bg-[#121216] px-3 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                    />
                                    <button
                                        type="submit"
                                        className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#FBBF24] hover:text-black"
                                    >
                                        <Plus className="h-3.5 w-3.5" />
                                        Add
                                    </button>
                                </form>
                            ) : null}
                        </div>

                        {/* Comments Section */}
                        <div className="space-y-3 rounded-xl border border-white/10 bg-[#18181d] p-4">
                            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-zinc-300">
                                <MessageSquare className="h-4 w-4 text-[#FBBF24]" />
                                Comments ({comments.length})
                            </div>

                            {canComment ? (
                                <form
                                    onSubmit={handleAddComment}
                                    className="flex gap-2"
                                >
                                    <input
                                        type="text"
                                        value={newComment}
                                        onChange={(e) =>
                                            setNewComment(e.target.value)
                                        }
                                        placeholder="Write an update or question..."
                                        className="flex-1 rounded-lg border border-white/10 bg-[#121216] px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                                    />
                                    <button
                                        type="submit"
                                        className="inline-flex items-center gap-1 rounded-lg bg-[#FBBF24] px-3.5 py-2 text-xs font-bold text-black hover:bg-[#FCD34D]"
                                    >
                                        <Send className="h-3.5 w-3.5" />
                                    </button>
                                </form>
                            ) : null}

                            <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                                {comments.length === 0 ? (
                                    <p className="text-xs text-zinc-500">
                                        No comments yet.
                                    </p>
                                ) : (
                                    comments.map((c) => (
                                        <div
                                            key={c.id}
                                            className="rounded-lg bg-black/30 px-3 py-2 text-xs"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="font-semibold text-white">
                                                    {c.author_name}
                                                </span>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[10px] text-zinc-500">
                                                        {c.created_at}
                                                    </span>
                                                    {canComment &&
                                                    c.admin_user_id ===
                                                        currentAdminId ? (
                                                        <button
                                                            type="button"
                                                            onClick={() =>
                                                                handleDeleteComment(
                                                                    c.id,
                                                                )
                                                            }
                                                            className="text-zinc-500 hover:text-rose-400"
                                                        >
                                                            <Trash2 className="h-3 w-3" />
                                                        </button>
                                                    ) : null}
                                                </div>
                                            </div>
                                            <p className="mt-1 whitespace-pre-wrap text-zinc-300">
                                                {c.body}
                                            </p>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar Metadata Column */}
                    <div className="space-y-4">
                        {/* Priority */}
                        <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                Priority
                            </label>
                            <select
                                disabled={!canModifyTask}
                                value={priority}
                                onChange={(e) => setPriority(e.target.value)}
                                className="w-full rounded-lg border border-white/10 bg-[#121216] px-3 py-2 text-xs font-semibold text-white outline-none focus:border-[#FBBF24] disabled:opacity-70"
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

                        {/* Due Date */}
                        <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                <Calendar className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Due Date
                            </label>
                            <input
                                type="date"
                                disabled={!canModifyTask}
                                value={dueDate}
                                onChange={(e) => setDueDate(e.target.value)}
                                className="w-full rounded-lg border border-white/10 bg-[#121216] px-3 py-2 text-xs text-white outline-none focus:border-[#FBBF24] disabled:opacity-70"
                            />
                        </div>

                        {/* Labels */}
                        <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                <Tag className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Labels
                            </label>
                            <div className="flex flex-wrap gap-1.5">
                                {LABEL_PRESETS.map((preset) => {
                                    const active = labels.some(
                                        (l) => l.name === preset.name,
                                    );
                                    return (
                                        <button
                                            key={preset.name}
                                            type="button"
                                            disabled={!canModifyTask}
                                            onClick={() => toggleLabel(preset)}
                                            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition disabled:cursor-default ${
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

                        {/* Assignees (Multiple selection supported) */}
                        <div className="rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                                <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                Assignees ({assigneeIds.length})
                            </label>
                            {canModifyTask ? (
                                <p className="mb-2 text-[10px] text-zinc-500">
                                    Select multiple members to collaborate on
                                    this task.
                                </p>
                            ) : null}
                            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
                                {assignableMembers.length === 0 ? (
                                    <p className="text-xs text-zinc-500">
                                        No assignable members on this project
                                        yet.
                                    </p>
                                ) : (
                                    assignableMembers.map((m) => {
                                        const assigned = assigneeIds.includes(
                                            m.admin_user_id,
                                        );
                                        return (
                                            <button
                                                key={m.admin_user_id}
                                                type="button"
                                                disabled={!canModifyTask}
                                                onClick={() =>
                                                    toggleAssignee(
                                                        m.admin_user_id,
                                                    )
                                                }
                                                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left transition disabled:cursor-default ${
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
                                                            className={`inline-block rounded border px-1.5 text-[9px] font-semibold ${getTitleBadgeClass(m.team_role, workspaceTitles)}`}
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
                    </div>
                </div>
            </div>
        </BaseModal>
    );
}
