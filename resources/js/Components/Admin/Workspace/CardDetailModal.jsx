import BaseModal from '@/Components/Admin/BaseModal';
import DeleteConfirmationModal from '@/Components/Admin/DeleteConfirmationModal';
import {
    DELIVERABLE_OPTIONS,
    getInitials,
    getTitleBadgeClass,
    LABEL_COLOR_CLASSES,
    LABEL_PRESETS,
    PRIORITY_STYLES,
    TITLE_COLOR_DOTS,
} from '@/Components/Admin/Workspace/workspaceThemes';
import axios from 'axios';
import {
    AlertTriangle,
    Calendar,
    Check,
    CheckCircle2,
    CheckSquare,
    ExternalLink,
    Eye,
    FileCheck2,
    FileText,
    Flag,
    Hand,
    Link2,
    Loader2,
    MessageSquare,
    Paperclip,
    Plus,
    RotateCcw,
    Save,
    Search,
    Send,
    Square,
    Tag,
    Trash2,
    Undo2,
    Upload,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';

const STAGE_STYLES = {
    task: {
        label: 'Task',
        dot: 'bg-[#FBBF24]',
        topBar: 'from-transparent via-[#FBBF24]/70 to-transparent',
        pill: 'border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]',
    },
    revision: {
        label: 'Backlog / Revision',
        dot: 'bg-rose-400',
        topBar: 'from-transparent via-rose-400/70 to-transparent',
        pill: 'border-rose-400/30 bg-rose-500/10 text-rose-300',
    },
    in_progress: {
        label: 'In Progress',
        dot: 'bg-sky-400',
        topBar: 'from-transparent via-sky-400/70 to-transparent',
        pill: 'border-sky-400/30 bg-sky-500/10 text-sky-300',
    },
    in_review: {
        label: 'In Review',
        dot: 'bg-violet-400',
        topBar: 'from-transparent via-violet-400/70 to-transparent',
        pill: 'border-violet-400/30 bg-violet-500/10 text-violet-300',
    },
    done: {
        label: 'Done',
        dot: 'bg-emerald-400',
        topBar: 'from-transparent via-emerald-400/70 to-transparent',
        pill: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
    },
};

const PRIORITY_DOT_CLASSES = {
    low: 'bg-zinc-400',
    medium: 'bg-sky-400',
    high: 'bg-amber-400',
    urgent: 'bg-rose-500',
};

const PRIORITY_ACTIVE_CLASSES = {
    low: 'border-zinc-400/60 bg-zinc-500/15 text-zinc-100',
    medium: 'border-sky-400/60 bg-sky-500/15 text-sky-200',
    high: 'border-amber-400/60 bg-amber-500/15 text-amber-200',
    urgent: 'border-rose-400/60 bg-rose-500/15 text-rose-200',
};

const DELIVERABLE_ICONS = {
    link: Link2,
    attachment: Paperclip,
    notes: FileText,
};

function isImageAttachment(att) {
    return (
        String(att?.mime || '').startsWith('image/') ||
        /\.(png|jpe?g|gif|webp|svg)$/i.test(String(att?.name || att?.url || ''))
    );
}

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
    onOpenSubmitModal,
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

    const [referenceLinks, setReferenceLinks] = useState([]);
    const [referenceAttachments, setReferenceAttachments] = useState([]);
    const [newRefLabel, setNewRefLabel] = useState('');
    const [newRefUrl, setNewRefUrl] = useState('');
    const [uploadingRef, setUploadingRef] = useState(false);

    const [requiredDeliverables, setRequiredDeliverables] = useState([]);
    const [deliverableInstructions, setDeliverableInstructions] = useState('');

    const [newCheckTitle, setNewCheckTitle] = useState('');
    const [newComment, setNewComment] = useState('');
    const [saving, setSaving] = useState(false);
    const [actionBusy, setActionBusy] = useState(false);
    const [actionError, setActionError] = useState('');
    const [revisionOpen, setRevisionOpen] = useState(false);
    const [revisionNote, setRevisionNote] = useState('');
    const [pendingDelete, setPendingDelete] = useState(null);
    const [activeTab, setActiveTab] = useState('checklist');
    const [memberSearch, setMemberSearch] = useState('');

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
        setReferenceLinks(
            Array.isArray(card.reference_links) ? card.reference_links : [],
        );
        setReferenceAttachments(
            Array.isArray(card.reference_attachments)
                ? card.reference_attachments
                : [],
        );
        setRequiredDeliverables(
            Array.isArray(card.required_deliverables)
                ? card.required_deliverables
                : [],
        );
        setDeliverableInstructions(card.deliverable_instructions || '');
        setNewRefLabel('');
        setNewRefUrl('');
        setNewCheckTitle('');
        setNewComment('');
        setActionError('');
        setRevisionOpen(false);
        setRevisionNote('');
        setPendingDelete(null);
        setActiveTab('checklist');
        setMemberSearch('');
    }, [card]);

    const assignableMembers = useMemo(
        () =>
            members.filter(
                (m) =>
                    !m.is_super_admin &&
                    ![
                        'super admin',
                        'super_admin',
                        'core admin',
                        'core_admin',
                    ].includes(String(m.team_role || '').toLowerCase()),
            ),
        [members],
    );

    const filteredMembers = useMemo(() => {
        const baseList = canModifyTask
            ? assignableMembers
            : assignableMembers.filter((m) =>
                  assigneeIds.includes(m.admin_user_id),
              );
        const q = memberSearch.trim().toLowerCase();
        if (!q) return baseList;
        return baseList.filter(
            (m) =>
                String(m.name || '')
                    .toLowerCase()
                    .includes(q) ||
                String(m.team_role || '')
                    .toLowerCase()
                    .includes(q),
        );
    }, [assignableMembers, assigneeIds, canModifyTask, memberSearch]);

    if (!card) return null;

    const baseUrl = apiBase
        ? `${apiBase}/cards/${card.id}`
        : `/admin/workspaces/${workspaceId}/boards/${boardId}/cards/${card.id}`;

    const handleSave = async () => {
        if (!canModifyTask || !title.trim()) return;
        setSaving(true);
        setActionError('');

        let nextRefLinks = [...referenceLinks];
        if (newRefUrl.trim()) {
            const raw = newRefUrl.trim();
            const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
            const label =
                newRefLabel.trim() ||
                url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
            nextRefLinks.push({ label, url });
            setReferenceLinks(nextRefLinks);
            setNewRefLabel('');
            setNewRefUrl('');
        }

        try {
            const { data } = await axios.patch(baseUrl, {
                title: title.trim(),
                description,
                priority,
                due_date: dueDate || null,
                labels,
                assignee_ids: assigneeIds,
                reference_links: nextRefLinks,
                reference_attachments: referenceAttachments,
                required_deliverables: requiredDeliverables,
                deliverable_instructions:
                    deliverableInstructions.trim() || null,
            });
            onCardUpdated?.(data.card);
            toast.success('Task updated successfully.');
        } catch (err) {
            const msg =
                err?.response?.data?.message || 'Failed to update task.';
            setActionError(msg);
            toast.error(msg);
        } finally {
            setSaving(false);
        }
    };

    const handleAddReferenceLink = () => {
        if (!canModifyTask || !newRefUrl.trim()) return;
        const raw = newRefUrl.trim();
        const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
        const label =
            newRefLabel.trim() ||
            url.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
        setReferenceLinks((prev) => [...prev, { label, url }]);
        setNewRefLabel('');
        setNewRefUrl('');
    };

    const handleUploadReferenceFiles = async (e) => {
        const files = Array.from(e.target.files || []);
        e.target.value = '';
        if (!canModifyTask || files.length === 0) return;

        setUploadingRef(true);
        setActionError('');
        try {
            const fd = new FormData();
            files.forEach((f) => fd.append('reference_files[]', f));
            const { data } = await axios.post(
                `${baseUrl}/reference-files`,
                fd,
                { headers: { 'Content-Type': 'multipart/form-data' } },
            );
            setReferenceAttachments(data.card.reference_attachments || []);
            onCardUpdated?.(data.card);
            toast.success('Reference file uploaded.');
        } catch (err) {
            const msg =
                err?.response?.data?.message ||
                'Failed to upload reference file.';
            setActionError(msg);
            toast.error(msg);
        } finally {
            setUploadingRef(false);
        }
    };

    const toggleDeliverable = (id) => {
        if (!canModifyTask) return;
        setRequiredDeliverables((prev) =>
            prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
        );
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
        toast.success('Task deleted.');
        onClose();
    };

    const handleConfirmDelete = async () => {
        if (!pendingDelete) return;
        const target = pendingDelete;
        setPendingDelete(null);
        if (target.type === 'card') {
            await handleDeleteCard();
        } else if (target.type === 'checklist') {
            await handleDeleteChecklist(target.id);
        } else if (target.type === 'comment') {
            await handleDeleteComment(target.id);
        }
    };

    const handleGrabTask = async () => {
        if (actionBusy) return;
        setActionBusy(true);
        setActionError('');
        try {
            const { data } = await axios.post(`${baseUrl}/grab`);
            onCardMoved?.(data.card);
            toast.success('Task moved to In Progress.');
            onClose();
        } catch (err) {
            setActionError(
                err?.response?.data?.message || 'Failed to grab task.',
            );
        } finally {
            setActionBusy(false);
        }
    };

    const handleReleaseTask = async () => {
        if (actionBusy) return;
        setActionBusy(true);
        setActionError('');
        try {
            const { data } = await axios.post(`${baseUrl}/release`);
            onCardMoved?.(data.card);
            toast.success('Task returned to Task board.');
            onClose();
        } catch (err) {
            setActionError(
                err?.response?.data?.message ||
                    'Cannot return this task to the Task board.',
            );
        } finally {
            setActionBusy(false);
        }
    };

    const handleReviewDecision = async (decision) => {
        if (actionBusy) return;
        setActionBusy(true);
        setActionError('');
        try {
            const { data } = await axios.post(`${baseUrl}/review`, {
                decision,
                revision_note:
                    decision === 'revision' ? revisionNote.trim() : null,
            });
            onCardMoved?.(data.card);
            toast.success(
                decision === 'approve'
                    ? 'Task approved and marked Done.'
                    : 'Task returned to Backlog / Revision.',
            );
            onClose();
        } finally {
            setActionBusy(false);
        }
    };

    const stageStyle = STAGE_STYLES[listStage] ?? STAGE_STYLES.task;
    const completedChecks = checklists.filter((c) => c.is_completed).length;
    const checkProgress =
        checklists.length > 0
            ? Math.round((completedChecks / checklists.length) * 100)
            : 0;
    const referencesCount = referenceLinks.length + referenceAttachments.length;

    const submissionLinks = Array.isArray(card.submission_links)
        ? card.submission_links
        : [];
    const submissionAttachments = Array.isArray(card.submission_attachments)
        ? card.submission_attachments
        : [];
    const hasSubmissionOutput =
        submissionLinks.length > 0 ||
        submissionAttachments.length > 0 ||
        Boolean((card.submission_notes || '').trim());

    const hasStartedProgress = completedChecks > 0 || hasSubmissionOutput;

    const showMemberGrab =
        isMember &&
        (listStage === 'task' || (listStage === 'revision' && isAssignedToMe));
    const showMemberSubmit =
        isMember && listStage === 'in_progress' && isAssignedToMe;
    const showMemberRelease =
        isMember &&
        listStage === 'in_progress' &&
        isAssignedToMe &&
        !hasStartedProgress;
    const showLeaderReview = canReviewTasks && listStage === 'in_review';
    const showProofTab =
        canModifyTask ||
        requiredDeliverables.length > 0 ||
        Boolean(deliverableInstructions);

    const tabs = [
        {
            id: 'checklist',
            label: 'Checklist',
            icon: CheckSquare,
            badge:
                checklists.length > 0
                    ? `${completedChecks}/${checklists.length}`
                    : null,
            activeClass: 'border-[#FBBF24]/45 bg-[#FBBF24]/12 text-[#FBBF24]',
            badgeClass:
                checklists.length > 0 && completedChecks === checklists.length
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-[#FBBF24]/20 text-[#FBBF24]',
        },
        ...(canModifyTask || referencesCount > 0
            ? [
                  {
                      id: 'references',
                      label: 'References',
                      icon: Paperclip,
                      badge: referencesCount > 0 ? `${referencesCount}` : null,
                      activeClass:
                          'border-sky-400/45 bg-sky-500/12 text-sky-300',
                      badgeClass: 'bg-sky-500/20 text-sky-300',
                  },
              ]
            : []),
        ...(showProofTab
            ? [
                  {
                      id: 'proof',
                      label: 'Required Proof',
                      icon: FileCheck2,
                      badge:
                          requiredDeliverables.length > 0
                              ? `${requiredDeliverables.length}`
                              : null,
                      activeClass:
                          'border-amber-400/45 bg-amber-500/12 text-amber-300',
                      badgeClass: 'bg-amber-500/20 text-amber-300',
                  },
              ]
            : []),
        {
            id: 'comments',
            label: 'Comments',
            icon: MessageSquare,
            badge: comments.length > 0 ? `${comments.length}` : null,
            activeClass: 'border-violet-400/45 bg-violet-500/12 text-violet-200',
            badgeClass: 'bg-violet-500/20 text-violet-200',
        },
    ];

    const currentPriorityInfo =
        PRIORITY_STYLES[priority] ?? PRIORITY_STYLES.medium;

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            hideHeader
            showCloseButton={false}
            scrollable={false}
            ariaLabel={canModifyTask ? 'Edit Task Card' : 'Task Details'}
            maxWidth="max-w-4xl"
            panelClassName="!rounded-2xl !border-white/10 !bg-[#0E0E12] shadow-[0_32px_100px_rgba(0,0,0,0.85)]"
            bodyClassName="!p-0 flex flex-col min-h-0 overflow-hidden"
        >
            {/* Stage-Tinted Top Accent Line */}
            <div
                className={`h-[2px] w-full shrink-0 bg-gradient-to-r ${stageStyle.topBar}`}
            />

            {/* Pinned Header */}
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#111116] px-5 py-4 sm:px-6">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span
                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${stageStyle.pill}`}
                        >
                            <span
                                className={`h-1.5 w-1.5 rounded-full ${stageStyle.dot}`}
                            />
                            {stageStyle.label}
                        </span>
                        <h2 className="font-heading text-base font-bold tracking-tight text-white sm:text-lg">
                            {canModifyTask ? 'Edit Task' : 'Task Details'}
                        </h2>
                        {!canModifyTask && !isMember ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-semibold text-zinc-400">
                                <Eye className="h-3 w-3" />
                                View Only
                            </span>
                        ) : null}
                    </div>
                    {card.creator_name ? (
                        <p className="mt-1 text-xs text-zinc-400">
                            Created by{' '}
                            <span className="font-medium text-zinc-200">
                                {card.creator_name}
                            </span>
                        </p>
                    ) : null}
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close task details"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {/* Scrollable Two-Pane Body */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_300px]">
                    {/* LEFT PANE: Content, Workflow Banners, & Segmented Tabs */}
                    <div className="space-y-5 p-5 sm:p-6">
                        {actionError ? (
                            <div
                                role="alert"
                                className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200"
                            >
                                {actionError}
                            </div>
                        ) : null}

                        {/* Revision Note Alert */}
                        {card.revision_note ? (
                            <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/35 bg-rose-500/[0.08] px-4 py-3 text-xs text-rose-200">
                                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                                <div className="min-w-0">
                                    <p className="font-bold uppercase tracking-wider text-rose-300">
                                        Returned for Revision
                                    </p>
                                    <p className="mt-0.5 leading-relaxed text-rose-100">
                                        {card.revision_note}
                                    </p>
                                </div>
                            </div>
                        ) : null}

                        {/* Team Leader Review Action Bar (In Review) */}
                        {showLeaderReview ? (
                            <div className="space-y-3 rounded-xl border border-amber-400/35 bg-amber-500/[0.08] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-xs font-bold uppercase tracking-wider text-[#FBBF24]">
                                            Team Leader Review Required
                                        </p>
                                        <p className="mt-0.5 text-[11px] text-zinc-300">
                                            Inspect the submitted output, then
                                            approve or return for revision.
                                        </p>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            type="button"
                                            disabled={actionBusy}
                                            onClick={() =>
                                                setRevisionOpen((prev) => !prev)
                                            }
                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 text-xs font-bold text-rose-200 transition hover:bg-rose-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400 disabled:opacity-50"
                                        >
                                            <RotateCcw className="h-3.5 w-3.5" />
                                            Revision
                                        </button>
                                        <button
                                            type="button"
                                            disabled={actionBusy}
                                            onClick={() =>
                                                handleReviewDecision('approve')
                                            }
                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-bold text-black transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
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
                                            className="h-9 flex-1 rounded-lg border border-rose-400/35 bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 focus:border-rose-400 focus:outline-none focus:ring-2 focus:ring-rose-400/25"
                                        />
                                        <button
                                            type="button"
                                            disabled={actionBusy}
                                            onClick={() =>
                                                handleReviewDecision('revision')
                                            }
                                            className="h-9 shrink-0 rounded-lg bg-rose-500 px-4 text-xs font-bold text-white transition hover:bg-rose-400 disabled:opacity-50"
                                        >
                                            Send Back
                                        </button>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}

                        {/* Submitted Output & Proof Showcase */}
                        {hasSubmissionOutput ? (
                            <div className="space-y-3 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                                        <FileCheck2 className="h-4 w-4" />
                                        Submitted Output &amp; Proof
                                    </span>
                                    {card.submitter_name ||
                                    card.submitted_at ? (
                                        <span className="text-[11px] text-zinc-400">
                                            {card.submitter_name
                                                ? `By ${card.submitter_name}`
                                                : ''}
                                            {card.submitted_at
                                                ? ` · ${card.submitted_at}`
                                                : ''}
                                        </span>
                                    ) : null}
                                </div>

                                {submissionLinks.length > 0 ? (
                                    <div className="space-y-1.5">
                                        {submissionLinks.map((lnk, idx) => (
                                            <a
                                                key={`sub-lnk-${idx}`}
                                                href={lnk.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/25 bg-black/35 px-3 py-2 text-xs text-sky-300 transition hover:border-sky-400/60"
                                            >
                                                <span className="flex min-w-0 items-center gap-2">
                                                    <Link2 className="h-3.5 w-3.5 shrink-0" />
                                                    <span className="truncate font-semibold">
                                                        {lnk.label}
                                                    </span>
                                                    <span className="truncate text-[11px] text-zinc-400">
                                                        {lnk.url}
                                                    </span>
                                                </span>
                                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                            </a>
                                        ))}
                                    </div>
                                ) : null}

                                {submissionAttachments.length > 0 ? (
                                    <div className="grid gap-2 sm:grid-cols-2">
                                        {submissionAttachments.map(
                                            (att, idx) => (
                                                <a
                                                    key={`sub-att-${idx}`}
                                                    href={att.url}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-black/35 p-2 text-xs text-zinc-200 transition hover:border-emerald-400/50"
                                                >
                                                    {isImageAttachment(att) ? (
                                                        <img
                                                            src={att.url}
                                                            alt={att.name}
                                                            className="h-10 w-10 shrink-0 rounded-md object-cover"
                                                        />
                                                    ) : (
                                                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-white/10 text-emerald-300">
                                                            <FileText className="h-5 w-5" />
                                                        </span>
                                                    )}
                                                    <div className="min-w-0 flex-1">
                                                        <p className="truncate font-semibold text-white">
                                                            {att.name}
                                                        </p>
                                                        <p className="text-[11px] text-emerald-300">
                                                            Open / Download
                                                        </p>
                                                    </div>
                                                </a>
                                            ),
                                        )}
                                    </div>
                                ) : null}

                                {card.submission_notes ? (
                                    <div className="rounded-lg border border-white/[0.06] bg-black/30 px-3 py-2.5 text-xs text-zinc-200">
                                        <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                            Output Notes
                                        </p>
                                        <p className="whitespace-pre-wrap leading-relaxed">
                                            {card.submission_notes}
                                        </p>
                                    </div>
                                ) : null}
                            </div>
                        ) : null}

                        {/* Task Title */}
                        <div>
                            <label
                                htmlFor="detail-task-title"
                                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                            >
                                Task Title
                            </label>
                            {canModifyTask ? (
                                <input
                                    id="detail-task-title"
                                    type="text"
                                    value={title}
                                    onChange={(e) => setTitle(e.target.value)}
                                    className="h-11 w-full rounded-xl border border-white/[0.12] bg-[#16161C] px-3.5 text-[15px] font-semibold text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            ) : (
                                <h3 className="text-lg font-bold leading-snug text-white">
                                    {title}
                                </h3>
                            )}
                        </div>

                        {/* Description */}
                        <div>
                            <label
                                htmlFor="detail-task-desc"
                                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-zinc-400"
                            >
                                Description
                            </label>
                            {canModifyTask ? (
                                <textarea
                                    id="detail-task-desc"
                                    rows={3}
                                    value={description}
                                    onChange={(e) =>
                                        setDescription(e.target.value)
                                    }
                                    placeholder="Add details, acceptance criteria, or notes..."
                                    className="w-full resize-none rounded-xl border border-white/[0.12] bg-[#16161C] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            ) : description?.trim() ? (
                                <div className="rounded-xl border border-white/[0.08] bg-[#14141B] px-4 py-3 text-sm leading-relaxed text-zinc-200 whitespace-pre-wrap">
                                    {description}
                                </div>
                            ) : (
                                <p className="text-xs italic text-zinc-500">
                                    No description provided.
                                </p>
                            )}
                        </div>

                        {/* Unified Segmented Panel */}
                        <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#131319]">
                            <div
                                role="tablist"
                                aria-label="Task detail sections"
                                className="flex flex-wrap items-center gap-1.5 border-b border-white/[0.07] bg-[#101015] p-2"
                            >
                                {tabs.map((tab) => {
                                    const Icon = tab.icon;
                                    const isActive = activeTab === tab.id;
                                    return (
                                        <button
                                            key={tab.id}
                                            type="button"
                                            role="tab"
                                            aria-selected={isActive}
                                            onClick={() => setActiveTab(tab.id)}
                                            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                isActive
                                                    ? tab.activeClass
                                                    : 'border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                                            }`}
                                        >
                                            <Icon className="h-3.5 w-3.5 shrink-0" />
                                            <span>{tab.label}</span>
                                            {tab.badge ? (
                                                <span
                                                    className={`ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${tab.badgeClass}`}
                                                >
                                                    {tab.badge}
                                                </span>
                                            ) : null}
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="min-h-[200px] p-4">
                                {/* TAB 1: CHECKLIST */}
                                {activeTab === 'checklist' ? (
                                    <div className="space-y-3">
                                        {checklists.length > 0 ? (
                                            <div className="flex items-center gap-3">
                                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                                                    <div
                                                        className={`h-full rounded-full transition-all duration-300 ${
                                                            completedChecks ===
                                                            checklists.length
                                                                ? 'bg-emerald-400'
                                                                : 'bg-[#FBBF24]'
                                                        }`}
                                                        style={{
                                                            width: `${checkProgress}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="shrink-0 text-xs font-bold text-zinc-300">
                                                    {checkProgress}%
                                                </span>
                                            </div>
                                        ) : null}

                                        {checklists.length > 0 ? (
                                            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                                                {checklists.map((item) => (
                                                    <div
                                                        key={item.id}
                                                        className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 transition hover:border-white/[0.12]"
                                                    >
                                                        <button
                                                            type="button"
                                                            disabled={
                                                                !canToggleCheck
                                                            }
                                                            title={
                                                                !canToggleCheck
                                                                    ? 'Only assigned team members or Team Leader can check off completed subtasks'
                                                                    : undefined
                                                            }
                                                            onClick={() =>
                                                                handleToggleChecklist(
                                                                    item,
                                                                )
                                                            }
                                                            className="flex flex-1 items-center gap-2.5 text-left text-xs font-medium disabled:cursor-default"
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
                                                                        : 'text-zinc-100'
                                                                }
                                                            >
                                                                {item.title}
                                                            </span>
                                                        </button>
                                                        {canModifyTask ? (
                                                            <button
                                                                type="button"
                                                                aria-label={`Delete subtask ${item.title}`}
                                                                onClick={() =>
                                                                    setPendingDelete(
                                                                        {
                                                                            type: 'checklist',
                                                                            id: item.id,
                                                                            message: `Delete checklist item "${item.title}"?`,
                                                                        },
                                                                    )
                                                                }
                                                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                                            >
                                                                <Trash2 className="h-3.5 w-3.5" />
                                                            </button>
                                                        ) : null}
                                                    </div>
                                                ))}
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-black/20 px-4 py-6 text-center">
                                                <CheckSquare className="mb-1.5 h-5 w-5 text-zinc-500" />
                                                <p className="text-xs font-medium text-zinc-300">
                                                    No checklist items yet
                                                </p>
                                            </div>
                                        )}

                                        {canModifyTask ? (
                                            <form
                                                onSubmit={handleAddChecklist}
                                                className="flex gap-2 pt-1"
                                            >
                                                <label
                                                    htmlFor="detail-new-checklist"
                                                    className="sr-only"
                                                >
                                                    Add a subtask
                                                </label>
                                                <input
                                                    id="detail-new-checklist"
                                                    type="text"
                                                    value={newCheckTitle}
                                                    onChange={(e) =>
                                                        setNewCheckTitle(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Add a subtask and press Enter..."
                                                    className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                                />
                                                <button
                                                    type="submit"
                                                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.07] px-3.5 text-xs font-semibold text-white transition hover:border-[#FBBF24]/40 hover:bg-[#FBBF24] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                    Add
                                                </button>
                                            </form>
                                        ) : null}
                                    </div>
                                ) : null}

                                {/* TAB 2: REFERENCES */}
                                {activeTab === 'references' ? (
                                    <div className="space-y-3">
                                        {canModifyTask ? (
                                            <>
                                                <div className="grid gap-2 sm:grid-cols-[150px_minmax(0,1fr)_auto]">
                                                    <input
                                                        type="text"
                                                        value={newRefLabel}
                                                        onChange={(e) =>
                                                            setNewRefLabel(
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Label (e.g. Figma)"
                                                        aria-label="Reference label"
                                                        className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
                                                    />
                                                    <input
                                                        type="text"
                                                        value={newRefUrl}
                                                        onChange={(e) =>
                                                            setNewRefUrl(
                                                                e.target.value,
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault();
                                                                handleAddReferenceLink();
                                                            }
                                                        }}
                                                        placeholder="https://figma.com/file/..."
                                                        aria-label="Reference URL"
                                                        className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={
                                                            handleAddReferenceLink
                                                        }
                                                        className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.07] px-3.5 text-xs font-semibold text-white transition hover:border-sky-400/50 hover:bg-sky-400 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                                                    >
                                                        <Plus className="h-3.5 w-3.5" />
                                                        Add
                                                    </button>
                                                </div>

                                                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-sky-400/30 bg-sky-500/[0.05] px-3.5 py-2.5 text-xs transition hover:border-sky-400/60 hover:bg-sky-500/[0.1]">
                                                    <span className="flex items-center gap-2 text-sky-200">
                                                        <Upload className="h-4 w-4 shrink-0 text-sky-400" />
                                                        <span className="font-medium">
                                                            {uploadingRef
                                                                ? 'Uploading files...'
                                                                : 'Upload reference files'}
                                                        </span>
                                                    </span>
                                                    <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                                                        Browse
                                                    </span>
                                                    <input
                                                        type="file"
                                                        multiple
                                                        disabled={uploadingRef}
                                                        onChange={
                                                            handleUploadReferenceFiles
                                                        }
                                                        className="hidden"
                                                    />
                                                </label>
                                            </>
                                        ) : null}

                                        {referencesCount > 0 ? (
                                            <div className="space-y-2">
                                                {referenceLinks.map(
                                                    (lnk, idx) => (
                                                        <div
                                                            key={`ref-lnk-${idx}`}
                                                            className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.07] bg-white/[0.02] px-3 py-2 text-xs"
                                                        >
                                                            <a
                                                                href={lnk.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                className="flex min-w-0 items-center gap-2 text-sky-300 hover:underline"
                                                            >
                                                                <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                                                                <span className="truncate font-semibold">
                                                                    {lnk.label}
                                                                </span>
                                                                <span className="truncate text-[11px] text-zinc-400">
                                                                    {lnk.url}
                                                                </span>
                                                            </a>
                                                            {canModifyTask ? (
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Remove link ${lnk.label}`}
                                                                    onClick={() =>
                                                                        setReferenceLinks(
                                                                            (
                                                                                prev,
                                                                            ) =>
                                                                                prev.filter(
                                                                                    (
                                                                                        _,
                                                                                        i,
                                                                                    ) =>
                                                                                        i !==
                                                                                        idx,
                                                                                ),
                                                                        )
                                                                    }
                                                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            ) : null}
                                                        </div>
                                                    ),
                                                )}

                                                {referenceAttachments.length >
                                                0 ? (
                                                    <div className="grid gap-2 sm:grid-cols-2">
                                                        {referenceAttachments.map(
                                                            (att, idx) => (
                                                                <div
                                                                    key={`ref-att-${idx}`}
                                                                    className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.08] bg-black/30 p-2 text-xs"
                                                                >
                                                                    <a
                                                                        href={
                                                                            att.url
                                                                        }
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className="flex min-w-0 flex-1 items-center gap-2 text-zinc-200 hover:text-sky-300"
                                                                    >
                                                                        {isImageAttachment(
                                                                            att,
                                                                        ) ? (
                                                                            <img
                                                                                src={
                                                                                    att.url
                                                                                }
                                                                                alt={
                                                                                    att.name
                                                                                }
                                                                                className="h-8 w-8 shrink-0 rounded object-cover"
                                                                            />
                                                                        ) : (
                                                                            <FileText className="h-4 w-4 shrink-0 text-sky-300" />
                                                                        )}
                                                                        <span className="truncate font-medium">
                                                                            {
                                                                                att.name
                                                                            }
                                                                        </span>
                                                                    </a>
                                                                    {canModifyTask ? (
                                                                        <button
                                                                            type="button"
                                                                            aria-label={`Remove attachment ${att.name}`}
                                                                            onClick={() =>
                                                                                setReferenceAttachments(
                                                                                    (
                                                                                        prev,
                                                                                    ) =>
                                                                                        prev.filter(
                                                                                            (
                                                                                                _,
                                                                                                i,
                                                                                            ) =>
                                                                                                i !==
                                                                                                idx,
                                                                                        ),
                                                                                )
                                                                            }
                                                                            className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                                                                        >
                                                                            <Trash2 className="h-3.5 w-3.5" />
                                                                        </button>
                                                                    ) : null}
                                                                </div>
                                                            ),
                                                        )}
                                                    </div>
                                                ) : null}
                                            </div>
                                        ) : (
                                            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-black/20 px-4 py-6 text-center">
                                                <Paperclip className="mb-1.5 h-5 w-5 text-zinc-500" />
                                                <p className="text-xs font-medium text-zinc-300">
                                                    No references attached
                                                </p>
                                            </div>
                                        )}
                                    </div>
                                ) : null}

                                {/* TAB 3: REQUIRED PROOF */}
                                {activeTab === 'proof' && showProofTab ? (
                                    <div className="space-y-3">
                                        <p className="text-xs text-zinc-400">
                                            {canModifyTask
                                                ? 'Require assignees to attach specific proof when submitting for review.'
                                                : 'Required deliverables to attach when submitting this task for review.'}
                                        </p>

                                        <div className="grid gap-2 sm:grid-cols-3">
                                            {DELIVERABLE_OPTIONS.map((opt) => {
                                                const active =
                                                    requiredDeliverables.includes(
                                                        opt.id,
                                                    );
                                                if (!canModifyTask && !active) {
                                                    return null;
                                                }
                                                const OptIcon =
                                                    DELIVERABLE_ICONS[opt.id] ||
                                                    FileCheck2;
                                                return (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        disabled={
                                                            !canModifyTask
                                                        }
                                                        aria-pressed={active}
                                                        onClick={() =>
                                                            toggleDeliverable(
                                                                opt.id,
                                                            )
                                                        }
                                                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                            active
                                                                ? 'border-[#FBBF24]/60 bg-[#FBBF24]/12'
                                                                : 'border-white/[0.08] bg-[#0D0D12] hover:border-white/20 hover:bg-white/[0.03]'
                                                        }`}
                                                    >
                                                        <div className="flex w-full items-center justify-between gap-2">
                                                            <OptIcon
                                                                className={`h-4 w-4 ${active ? 'text-[#FBBF24]' : 'text-zinc-400'}`}
                                                            />
                                                            <span
                                                                className={`flex h-4 w-4 items-center justify-center rounded border transition ${
                                                                    active
                                                                        ? 'border-[#FBBF24] bg-[#FBBF24] text-black'
                                                                        : 'border-zinc-600'
                                                                }`}
                                                            >
                                                                {active ? (
                                                                    <Check
                                                                        className="h-3 w-3"
                                                                        strokeWidth={
                                                                            3
                                                                        }
                                                                    />
                                                                ) : null}
                                                            </span>
                                                        </div>
                                                        <span className="mt-2 text-xs font-semibold text-white">
                                                            {opt.label}
                                                        </span>
                                                        <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-400">
                                                            {opt.hint}
                                                        </span>
                                                    </button>
                                                );
                                            })}
                                        </div>

                                        {canModifyTask ? (
                                            <div>
                                                <label
                                                    htmlFor="detail-deliverable-hint"
                                                    className="mb-1 block text-[11px] font-medium text-zinc-400"
                                                >
                                                    Deliverable Instructions
                                                    (Optional)
                                                </label>
                                                <input
                                                    id="detail-deliverable-hint"
                                                    type="text"
                                                    value={
                                                        deliverableInstructions
                                                    }
                                                    onChange={(e) =>
                                                        setDeliverableInstructions(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="e.g. Paste Figma link or upload final poster PNG"
                                                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                                />
                                            </div>
                                        ) : deliverableInstructions ? (
                                            <div className="rounded-lg border border-amber-400/20 bg-amber-500/[0.06] px-3 py-2 text-xs text-amber-100">
                                                <span className="font-semibold text-amber-300">
                                                    Note:{' '}
                                                </span>
                                                {deliverableInstructions}
                                            </div>
                                        ) : null}
                                    </div>
                                ) : null}

                                {/* TAB 4: COMMENTS */}
                                {activeTab === 'comments' ? (
                                    <div className="space-y-3">
                                        {canComment ? (
                                            <form
                                                onSubmit={handleAddComment}
                                                className="flex gap-2"
                                            >
                                                <label
                                                    htmlFor="detail-new-comment"
                                                    className="sr-only"
                                                >
                                                    Write a comment
                                                </label>
                                                <input
                                                    id="detail-new-comment"
                                                    type="text"
                                                    value={newComment}
                                                    onChange={(e) =>
                                                        setNewComment(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Write an update or question..."
                                                    className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                                />
                                                <button
                                                    type="submit"
                                                    aria-label="Send comment"
                                                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#FBBF24] px-3.5 text-xs font-bold text-black transition hover:bg-[#FCD34D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                                                >
                                                    <Send className="h-3.5 w-3.5" />
                                                    Send
                                                </button>
                                            </form>
                                        ) : null}

                                        <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
                                            {comments.length === 0 ? (
                                                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-black/20 px-4 py-6 text-center">
                                                    <MessageSquare className="mb-1.5 h-5 w-5 text-zinc-500" />
                                                    <p className="text-xs font-medium text-zinc-300">
                                                        No comments yet
                                                    </p>
                                                </div>
                                            ) : (
                                                comments.map((c) => (
                                                    <div
                                                        key={c.id}
                                                        className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2.5 text-xs"
                                                    >
                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="flex items-center gap-2">
                                                                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/10 text-[10px] font-bold text-[#FBBF24]">
                                                                    {getInitials(
                                                                        c.author_name,
                                                                    )}
                                                                </span>
                                                                <span className="font-semibold text-white">
                                                                    {
                                                                        c.author_name
                                                                    }
                                                                </span>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                <span className="text-[10px] text-zinc-400">
                                                                    {
                                                                        c.created_at
                                                                    }
                                                                </span>
                                                                {canComment &&
                                                                c.admin_user_id ===
                                                                    currentAdminId ? (
                                                                    <button
                                                                        type="button"
                                                                        aria-label="Delete comment"
                                                                        onClick={() =>
                                                                            setPendingDelete(
                                                                                {
                                                                                    type: 'comment',
                                                                                    id: c.id,
                                                                                    message:
                                                                                        'Delete this comment?',
                                                                                },
                                                                            )
                                                                        }
                                                                        className="inline-flex h-5 w-5 items-center justify-center rounded text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400"
                                                                    >
                                                                        <Trash2 className="h-3 w-3" />
                                                                    </button>
                                                                ) : null}
                                                            </div>
                                                        </div>
                                                        <p className="mt-1.5 whitespace-pre-wrap pl-8 leading-relaxed text-zinc-200">
                                                            {c.body}
                                                        </p>
                                                    </div>
                                                ))
                                            )}
                                        </div>
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    </div>

                    {/* RIGHT PANE: Properties Sidebar */}
                    <aside className="space-y-4 border-t border-white/[0.08] bg-[#131318] p-5 lg:border-l lg:border-t-0">
                        {/* Priority */}
                        <div>
                            <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                <Flag className="h-3.5 w-3.5 text-zinc-400" />
                                Priority
                            </span>
                            {canModifyTask ? (
                                <div className="grid grid-cols-2 gap-1.5">
                                    {Object.entries(PRIORITY_STYLES).map(
                                        ([key, info]) => {
                                            const active = priority === key;
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() =>
                                                        setPriority(key)
                                                    }
                                                    className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                        active
                                                            ? PRIORITY_ACTIVE_CLASSES[
                                                                  key
                                                              ]
                                                            : 'border-white/[0.08] bg-[#0D0D12] text-zinc-400 hover:border-white/20 hover:text-zinc-200'
                                                    }`}
                                                >
                                                    <span
                                                        className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT_CLASSES[key] || 'bg-zinc-400'}`}
                                                    />
                                                    {info.label}
                                                </button>
                                            );
                                        },
                                    )}
                                </div>
                            ) : (
                                <span
                                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${PRIORITY_ACTIVE_CLASSES[priority] ?? PRIORITY_ACTIVE_CLASSES.medium}`}
                                >
                                    <span
                                        className={`h-1.5 w-1.5 rounded-full ${PRIORITY_DOT_CLASSES[priority] ?? 'bg-sky-400'}`}
                                    />
                                    {currentPriorityInfo.label}
                                </span>
                            )}
                        </div>

                        {/* Due Date */}
                        <div>
                            <div className="mb-1.5 flex items-center justify-between">
                                <label
                                    htmlFor="detail-due-date"
                                    className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                                >
                                    <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                                    Due Date
                                </label>
                                {canModifyTask && dueDate ? (
                                    <button
                                        type="button"
                                        onClick={() => setDueDate('')}
                                        className="text-[11px] font-medium text-zinc-400 transition hover:text-rose-400"
                                    >
                                        Clear
                                    </button>
                                ) : null}
                            </div>
                            {canModifyTask ? (
                                <input
                                    id="detail-due-date"
                                    type="date"
                                    value={dueDate}
                                    onChange={(e) => setDueDate(e.target.value)}
                                    className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#0D0D12] px-3 text-xs font-medium text-white [color-scheme:dark] transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            ) : (
                                <p className="rounded-lg border border-white/[0.08] bg-[#0D0D12] px-3 py-2 text-xs font-medium text-zinc-200">
                                    {dueDate || 'No due date set'}
                                </p>
                            )}
                        </div>

                        {/* Assignees */}
                        <div className="border-t border-white/[0.07] pt-4">
                            <div className="mb-2 flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                    <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                    Assignees
                                    <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                                        {assigneeIds.length}
                                    </span>
                                </span>
                                {canModifyTask && assigneeIds.length > 0 ? (
                                    <button
                                        type="button"
                                        onClick={() => setAssigneeIds([])}
                                        className="text-[11px] font-medium text-zinc-400 transition hover:text-rose-400"
                                    >
                                        Clear
                                    </button>
                                ) : null}
                            </div>

                            {canModifyTask && assignableMembers.length > 5 ? (
                                <div className="relative mb-2">
                                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                                    <input
                                        type="text"
                                        value={memberSearch}
                                        onChange={(e) =>
                                            setMemberSearch(e.target.value)
                                        }
                                        placeholder="Filter members..."
                                        aria-label="Filter members"
                                        className="h-8 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                    />
                                </div>
                            ) : null}

                            <div className="max-h-48 space-y-1.5 overflow-y-auto pr-0.5">
                                {filteredMembers.length === 0 ? (
                                    <p className="rounded-lg border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-400">
                                        {canModifyTask
                                            ? 'No assignable members found.'
                                            : 'Unassigned'}
                                    </p>
                                ) : (
                                    filteredMembers.map((m) => {
                                        const assigned = assigneeIds.includes(
                                            m.admin_user_id,
                                        );
                                        return (
                                            <button
                                                key={m.admin_user_id}
                                                type="button"
                                                disabled={!canModifyTask}
                                                aria-pressed={assigned}
                                                onClick={() =>
                                                    toggleAssignee(
                                                        m.admin_user_id,
                                                    )
                                                }
                                                className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                    assigned
                                                        ? 'border-[#FBBF24]/55 bg-[#FBBF24]/12'
                                                        : 'border-white/[0.06] bg-[#0D0D12] hover:border-white/[0.16] hover:bg-white/[0.03]'
                                                }`}
                                            >
                                                <div className="flex min-w-0 items-center gap-2.5">
                                                    <span
                                                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                                            assigned
                                                                ? 'bg-[#FBBF24] text-black'
                                                                : 'bg-white/10 text-zinc-200'
                                                        }`}
                                                    >
                                                        {getInitials(m.name)}
                                                    </span>
                                                    <div className="min-w-0">
                                                        <p className="truncate text-xs font-semibold text-white">
                                                            {m.name}
                                                        </p>
                                                        <span
                                                            className={`mt-0.5 inline-block rounded border px-1.5 py-px text-[10px] font-semibold leading-tight ${getTitleBadgeClass(m.team_role, workspaceTitles)}`}
                                                        >
                                                            {m.team_role}
                                                        </span>
                                                    </div>
                                                </div>
                                                {canModifyTask ? (
                                                    <span
                                                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition ${
                                                            assigned
                                                                ? 'border-[#FBBF24] bg-[#FBBF24] text-black'
                                                                : 'border-zinc-600'
                                                        }`}
                                                    >
                                                        {assigned ? (
                                                            <Check
                                                                className="h-2.5 w-2.5"
                                                                strokeWidth={3}
                                                            />
                                                        ) : null}
                                                    </span>
                                                ) : null}
                                            </button>
                                        );
                                    })
                                )}
                            </div>
                        </div>

                        {/* Labels */}
                        <div className="border-t border-white/[0.07] pt-4">
                            <span className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                <Tag className="h-3.5 w-3.5 text-zinc-400" />
                                Labels
                            </span>
                            {canModifyTask ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {LABEL_PRESETS.map((preset) => {
                                        const active = labels.some(
                                            (l) => l.name === preset.name,
                                        );
                                        return (
                                            <button
                                                key={preset.name}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() =>
                                                    toggleLabel(preset)
                                                }
                                                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                    active
                                                        ? LABEL_COLOR_CLASSES[
                                                              preset.color
                                                          ]
                                                        : 'border-white/[0.1] bg-[#0D0D12] text-zinc-400 hover:border-white/25 hover:text-zinc-200'
                                                }`}
                                            >
                                                <span
                                                    className={`h-1.5 w-1.5 rounded-full ${TITLE_COLOR_DOTS[preset.color] || 'bg-zinc-400'}`}
                                                />
                                                {preset.name}
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : labels.length > 0 ? (
                                <div className="flex flex-wrap gap-1.5">
                                    {labels.map((lbl) => (
                                        <span
                                            key={lbl.name}
                                            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${LABEL_COLOR_CLASSES[lbl.color] ?? 'border-white/15 bg-white/10 text-zinc-200'}`}
                                        >
                                            <span
                                                className={`h-1.5 w-1.5 rounded-full ${TITLE_COLOR_DOTS[lbl.color] || 'bg-zinc-400'}`}
                                            />
                                            {lbl.name}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-xs text-zinc-500">
                                    No labels
                                </p>
                            )}
                        </div>
                    </aside>
                </div>
            </div>

            {/* Pinned Footer */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-white/[0.08] bg-[#0B0B0F] px-5 py-3.5 sm:px-6">
                <div className="flex flex-wrap items-center gap-2">
                    {canModifyTask ? (
                        <button
                            type="button"
                            onClick={() =>
                                setPendingDelete({
                                    type: 'card',
                                    message: `Delete task "${card.title}"? This action cannot be undone.`,
                                })
                            }
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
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
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 text-xs font-bold text-black shadow-[0_4px_16px_rgba(251,191,36,0.22)] transition hover:bg-[#FCD34D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] disabled:opacity-50"
                        >
                            <Hand className="h-3.5 w-3.5" />
                            {listStage === 'revision'
                                ? 'Resume Work (In Progress)'
                                : 'Grab Task → In Progress'}
                        </button>
                    ) : null}

                    {showMemberRelease ? (
                        <button
                            type="button"
                            disabled={actionBusy}
                            onClick={handleReleaseTask}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-500/40 bg-zinc-700/30 px-3.5 text-xs font-semibold text-zinc-200 transition hover:bg-zinc-700/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 disabled:opacity-50"
                        >
                            <Undo2 className="h-3.5 w-3.5" />
                            Return to Task
                        </button>
                    ) : null}

                    {showMemberSubmit ? (
                        <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => {
                                onClose();
                                onOpenSubmitModal?.(card);
                            }}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-4 text-xs font-bold text-black transition hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 disabled:opacity-50"
                        >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Submit for Checking
                        </button>
                    ) : null}
                </div>

                <div className="ml-auto flex items-center gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="inline-flex h-9 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                    >
                        Close
                    </button>
                    {canModifyTask ? (
                        <button
                            type="button"
                            onClick={handleSave}
                            disabled={saving || !title.trim()}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 text-xs font-bold text-black shadow-[0_4px_16px_rgba(251,191,36,0.22)] transition hover:bg-[#FCD34D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>Saving...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="h-3.5 w-3.5" />
                                    <span>Save Changes</span>
                                </>
                            )}
                        </button>
                    ) : null}
                </div>
            </div>

            <DeleteConfirmationModal
                isOpen={Boolean(pendingDelete)}
                message={
                    pendingDelete?.message ||
                    'Are you sure you want to delete this item?'
                }
                onCancel={() => setPendingDelete(null)}
                onConfirm={handleConfirmDelete}
            />
        </BaseModal>
    );
}
