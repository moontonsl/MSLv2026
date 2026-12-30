import BaseModal from '@/Components/Admin/BaseModal';
import {
    DELIVERABLE_OPTIONS,
    getInitials,
    getTitleBadgeClass,
    LABEL_COLOR_CLASSES,
    LABEL_PRESETS,
    PRIORITY_STYLES,
    TITLE_COLOR_DOTS,
} from '@/Components/Admin/Workspace/workspaceThemes';
import {
    Calendar,
    Check,
    CheckSquare,
    Clock,
    FileCheck2,
    FileText,
    Flag,
    Layers,
    Link2,
    Loader2,
    Paperclip,
    Plus,
    Search,
    Square,
    Tag,
    Trash2,
    Upload,
    Users,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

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

function formatFileSize(bytes = 0) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isCreatableColumn(title = '') {
    const t = String(title).toLowerCase();
    if (
        t.includes('done') ||
        t.includes('complete') ||
        t.includes('finish') ||
        t.includes('review') ||
        t.includes('checking') ||
        t.includes('progress') ||
        t.includes('ongoing') ||
        t.includes('doing')
    ) {
        return false;
    }
    return true;
}

export default function CreateTaskModal({
    isOpen,
    onClose,
    boardTitle,
    workspaceTitles = [],
    canManageTasks,
    lists = [],
    assignableMembers = [],
    taskListId,
    setTaskListId,
    taskTitle,
    setTaskTitle,
    taskDescription,
    setTaskDescription,
    taskPriority,
    setTaskPriority,
    taskDueDate,
    setTaskDueDate,
    taskLabels,
    toggleTaskLabel,
    taskAssigneeIds,
    toggleTaskAssignee,
    clearTaskAssignees,
    taskChecklists,
    taskChecklistInput,
    setTaskChecklistInput,
    addDraftChecklistItem,
    removeDraftChecklistItem,
    taskReferenceLinks,
    setTaskReferenceLinks,
    taskRefLabel,
    setTaskRefLabel,
    taskRefUrl,
    setTaskRefUrl,
    addDraftReferenceLink,
    taskReferenceFiles,
    setTaskReferenceFiles,
    taskRequiredDeliverables,
    toggleTaskRequiredDeliverable,
    taskDeliverableHint,
    setTaskDeliverableHint,
    taskSubmitting,
    taskError,
    onSubmit,
}) {
    const [activeTab, setActiveTab] = useState('checklist');
    const [memberSearch, setMemberSearch] = useState('');
    const titleInputRef = useRef(null);

    useEffect(() => {
        if (isOpen) {
            setActiveTab('checklist');
            setMemberSearch('');
            window.requestAnimationFrame(() => {
                titleInputRef.current?.focus();
            });
        }
    }, [isOpen]);

    const filteredMembers = useMemo(() => {
        const q = memberSearch.trim().toLowerCase();
        if (!q) return assignableMembers;
        return assignableMembers.filter(
            (m) =>
                String(m.name || '')
                    .toLowerCase()
                    .includes(q) ||
                String(m.team_role || '')
                    .toLowerCase()
                    .includes(q),
        );
    }, [assignableMembers, memberSearch]);

    const creatableLists = useMemo(() => {
        const filtered = lists.filter((l) => isCreatableColumn(l.title));
        return filtered.length > 0 ? filtered : lists;
    }, [lists]);

    useEffect(() => {
        if (!isOpen || creatableLists.length === 0) return;
        const valid = creatableLists.some(
            (l) => String(l.id) === String(taskListId),
        );
        if (!valid) {
            setTaskListId(creatableLists[0].id);
        }
    }, [isOpen, creatableLists, taskListId, setTaskListId]);

    const referencesCount =
        taskReferenceLinks.length + taskReferenceFiles.length;

    const selectedListTitle = useMemo(() => {
        const found = creatableLists.find(
            (l) => String(l.id) === String(taskListId),
        );
        return found?.title || 'Task';
    }, [creatableLists, taskListId]);

    const summaryChips = useMemo(() => {
        const items = [];
        if (taskChecklists.length > 0) {
            items.push(
                `${taskChecklists.length} ${taskChecklists.length === 1 ? 'subtask' : 'subtasks'}`,
            );
        }
        if (referencesCount > 0) {
            items.push(
                `${referencesCount} ${referencesCount === 1 ? 'reference' : 'references'}`,
            );
        }
        if (canManageTasks && taskRequiredDeliverables.length > 0) {
            items.push(
                `${taskRequiredDeliverables.length} proof req${taskRequiredDeliverables.length === 1 ? '' : 's'}`,
            );
        }
        if (canManageTasks && taskAssigneeIds.length > 0) {
            items.push(
                `${taskAssigneeIds.length} ${taskAssigneeIds.length === 1 ? 'assignee' : 'assignees'}`,
            );
        }
        return items;
    }, [
        taskChecklists.length,
        referencesCount,
        canManageTasks,
        taskRequiredDeliverables.length,
        taskAssigneeIds.length,
    ]);

    const tabs = useMemo(() => {
        const list = [
            {
                id: 'checklist',
                label: 'Checklist',
                icon: CheckSquare,
                count: taskChecklists.length,
                activeClass:
                    'border-[#FBBF24]/45 bg-[#FBBF24]/12 text-[#FBBF24]',
                badgeClass: 'bg-[#FBBF24]/20 text-[#FBBF24]',
            },
            {
                id: 'references',
                label: 'References',
                icon: Paperclip,
                count: referencesCount,
                activeClass: 'border-sky-400/45 bg-sky-500/12 text-sky-300',
                badgeClass: 'bg-sky-500/20 text-sky-300',
            },
        ];

        if (canManageTasks) {
            list.push({
                id: 'proof',
                label: 'Required Proof',
                icon: FileCheck2,
                count: taskRequiredDeliverables.length,
                activeClass:
                    'border-amber-400/45 bg-amber-500/12 text-amber-300',
                badgeClass: 'bg-amber-500/20 text-amber-300',
            });
        }

        return list;
    }, [
        canManageTasks,
        taskChecklists.length,
        referencesCount,
        taskRequiredDeliverables.length,
    ]);

    const canSubmit = Boolean(
        !taskSubmitting && taskTitle.trim() && taskListId,
    );

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            hideHeader
            showCloseButton={false}
            scrollable={false}
            ariaLabel={
                canManageTasks
                    ? `Create Task — ${boardTitle}`
                    : `Propose Task — ${boardTitle}`
            }
            maxWidth="max-w-4xl"
            panelClassName="!rounded-2xl !border-white/10 !bg-[#0E0E12] shadow-[0_32px_100px_rgba(0,0,0,0.85)]"
            bodyClassName="!p-0 flex flex-col min-h-0 overflow-hidden"
        >
            {/* Subtle Gold Top Highlight Line */}
            <div className="h-[2px] w-full shrink-0 bg-gradient-to-r from-transparent via-[#FBBF24]/70 to-transparent" />

            {/* Modal Header */}
            <div className="flex shrink-0 items-center justify-between gap-4 border-b border-white/[0.08] bg-[#111116] px-5 py-4 sm:px-6">
                <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#FBBF24]/30 bg-[#FBBF24]/10 text-[#FBBF24]">
                            <Plus className="h-4 w-4" strokeWidth={2.5} />
                        </span>
                        <h2 className="font-heading text-base font-bold tracking-tight text-white sm:text-lg">
                            {canManageTasks ? 'Create Task' : 'Propose Task'}
                        </h2>
                        <span className="inline-flex items-center rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[11px] font-semibold text-zinc-300">
                            {boardTitle}
                        </span>
                        {!canManageTasks ? (
                            <span className="inline-flex items-center gap-1 rounded-md border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                                <Clock className="h-3 w-3" />
                                For Approval
                            </span>
                        ) : null}
                    </div>
                    <p className="mt-1 text-xs text-zinc-400">
                        {canManageTasks
                            ? 'Outline the scope, attach references, and assign teammates.'
                            : 'Submit a task proposal for Team Leader or Super Admin approval.'}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onClose}
                    aria-label="Close create task modal"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-zinc-400 transition hover:border-white/20 hover:bg-white/[0.08] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                >
                    <X className="h-4 w-4" />
                </button>
            </div>

            {/* Scrollable Two-Pane Body */}
            <form
                id="create-task-modal-form"
                onSubmit={onSubmit}
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
            >
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    <div className="grid min-h-full lg:grid-cols-[minmax(0,1fr)_300px]">
                        {/* LEFT PANE: Primary Content + Tabbed Builders */}
                        <div className="space-y-5 p-5 sm:p-6">
                            {!canManageTasks ? (
                                <div className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-amber-500/[0.08] px-3.5 py-2.5 text-xs leading-relaxed text-amber-200">
                                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                                    <span>
                                        Member-created tasks require{' '}
                                        <strong className="text-amber-100">
                                            Team Leader
                                        </strong>{' '}
                                        or{' '}
                                        <strong className="text-amber-100">
                                            Super Admin
                                        </strong>{' '}
                                        approval before appearing in the{' '}
                                        <strong className="text-amber-100">
                                            Task
                                        </strong>{' '}
                                        column.
                                    </span>
                                </div>
                            ) : null}

                            {taskError ? (
                                <div
                                    role="alert"
                                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-200"
                                >
                                    {taskError}
                                </div>
                            ) : null}

                            {/* Task Title */}
                            <div>
                                <label
                                    htmlFor="create-task-title"
                                    className="mb-1.5 flex items-center gap-1 text-xs font-semibold uppercase tracking-wider text-zinc-300"
                                >
                                    <span>Task Title</span>
                                    <span
                                        className="text-rose-400"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </label>
                                <input
                                    ref={titleInputRef}
                                    id="create-task-title"
                                    type="text"
                                    required
                                    value={taskTitle}
                                    onChange={(e) =>
                                        setTaskTitle(e.target.value)
                                    }
                                    placeholder="e.g. Build Homepage Hero Banner"
                                    className="h-11 w-full rounded-xl border border-white/[0.12] bg-[#16161C] px-3.5 text-[15px] font-semibold text-white placeholder:font-normal placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            </div>

                            {/* Description */}
                            <div>
                                <div className="mb-1.5 flex items-center justify-between">
                                    <label
                                        htmlFor="create-task-desc"
                                        className="text-xs font-semibold uppercase tracking-wider text-zinc-300"
                                    >
                                        Description
                                    </label>
                                    <span className="text-[11px] text-zinc-500">
                                        Optional
                                    </span>
                                </div>
                                <textarea
                                    id="create-task-desc"
                                    rows={3}
                                    value={taskDescription}
                                    onChange={(e) =>
                                        setTaskDescription(e.target.value)
                                    }
                                    placeholder="Add context, acceptance criteria, or notes for the assignee..."
                                    className="w-full resize-none rounded-xl border border-white/[0.12] bg-[#16161C] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            </div>

                            {/* Unified Segmented Panel: Checklist / References / Required Proof */}
                            <div className="overflow-hidden rounded-xl border border-white/[0.09] bg-[#131319]">
                                {/* Tab Bar */}
                                <div
                                    role="tablist"
                                    aria-label="Task builder sections"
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
                                                onClick={() =>
                                                    setActiveTab(tab.id)
                                                }
                                                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
                                                    isActive
                                                        ? tab.activeClass
                                                        : 'border-transparent text-zinc-400 hover:bg-white/[0.05] hover:text-zinc-200'
                                                }`}
                                            >
                                                <Icon className="h-3.5 w-3.5 shrink-0" />
                                                <span>{tab.label}</span>
                                                {tab.count > 0 ? (
                                                    <span
                                                        className={`ml-0.5 inline-flex min-w-[18px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${tab.badgeClass}`}
                                                    >
                                                        {tab.count}
                                                    </span>
                                                ) : null}
                                            </button>
                                        );
                                    })}
                                </div>

                                {/* Tab Content Body (consistent min-height prevents CLS jump) */}
                                <div className="min-h-[188px] p-4">
                                    {/* TAB 1: CHECKLIST */}
                                    {activeTab === 'checklist' ? (
                                        <div className="space-y-3">
                                            <div className="flex gap-2">
                                                <label
                                                    htmlFor="create-task-checklist"
                                                    className="sr-only"
                                                >
                                                    Add a subtask
                                                </label>
                                                <input
                                                    id="create-task-checklist"
                                                    type="text"
                                                    value={taskChecklistInput}
                                                    onChange={(e) =>
                                                        setTaskChecklistInput(
                                                            e.target.value,
                                                        )
                                                    }
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            addDraftChecklistItem();
                                                        }
                                                    }}
                                                    placeholder="Add a subtask and press Enter..."
                                                    className="h-9 flex-1 rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                                />
                                                <button
                                                    type="button"
                                                    onClick={
                                                        addDraftChecklistItem
                                                    }
                                                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-white/10 bg-white/[0.07] px-3.5 text-xs font-semibold text-white transition hover:border-[#FBBF24]/40 hover:bg-[#FBBF24] hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24]"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                    Add
                                                </button>
                                            </div>

                                            {taskChecklists.length > 0 ? (
                                                <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                                                    {taskChecklists.map(
                                                        (item, idx) => (
                                                            <div
                                                                key={`${item}-${idx}`}
                                                                className="group flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-2 text-xs text-zinc-100 transition hover:border-white/[0.12]"
                                                            >
                                                                <span className="flex min-w-0 items-center gap-2.5">
                                                                    <Square className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                                                                    <span className="truncate">
                                                                        {item}
                                                                    </span>
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Remove subtask ${item}`}
                                                                    onClick={() =>
                                                                        removeDraftChecklistItem(
                                                                            idx,
                                                                        )
                                                                    }
                                                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-white/[0.08] bg-black/20 px-4 py-6 text-center">
                                                    <CheckSquare className="mb-1.5 h-5 w-5 text-zinc-500" />
                                                    <p className="text-xs font-medium text-zinc-300">
                                                        No subtasks yet
                                                    </p>
                                                    <p className="mt-0.5 text-[11px] text-zinc-500">
                                                        Break work into clear,
                                                        checkable milestones for
                                                        easier tracking.
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    ) : null}

                                    {/* TAB 2: REFERENCES (LINKS & ATTACHMENTS) */}
                                    {activeTab === 'references' ? (
                                        <div className="space-y-3">
                                            {/* Link Builder */}
                                            <div className="grid gap-2 sm:grid-cols-[160px_minmax(0,1fr)_auto]">
                                                <div>
                                                    <label
                                                        htmlFor="create-task-ref-label"
                                                        className="sr-only"
                                                    >
                                                        Reference label
                                                    </label>
                                                    <input
                                                        id="create-task-ref-label"
                                                        type="text"
                                                        value={taskRefLabel}
                                                        onChange={(e) =>
                                                            setTaskRefLabel(
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Label (e.g. Figma)"
                                                        className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
                                                    />
                                                </div>
                                                <div>
                                                    <label
                                                        htmlFor="create-task-ref-url"
                                                        className="sr-only"
                                                    >
                                                        Reference URL
                                                    </label>
                                                    <input
                                                        id="create-task-ref-url"
                                                        type="text"
                                                        value={taskRefUrl}
                                                        onChange={(e) =>
                                                            setTaskRefUrl(
                                                                e.target.value,
                                                            )
                                                        }
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.preventDefault();
                                                                addDraftReferenceLink();
                                                            }
                                                        }}
                                                        placeholder="https://figma.com/file/..."
                                                        className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/25"
                                                    />
                                                </div>
                                                <button
                                                    type="button"
                                                    onClick={
                                                        addDraftReferenceLink
                                                    }
                                                    className="inline-flex h-9 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.07] px-3.5 text-xs font-semibold text-white transition hover:border-sky-400/50 hover:bg-sky-400 hover:text-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                    Add
                                                </button>
                                            </div>

                                            {/* File Upload Trigger */}
                                            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-lg border border-dashed border-sky-400/30 bg-sky-500/[0.05] px-3.5 py-2.5 text-xs transition hover:border-sky-400/60 hover:bg-sky-500/[0.1]">
                                                <span className="flex items-center gap-2 text-sky-200">
                                                    <Upload className="h-4 w-4 shrink-0 text-sky-400" />
                                                    <span className="font-medium">
                                                        Upload reference files
                                                    </span>
                                                    <span className="hidden text-[11px] text-zinc-400 sm:inline">
                                                        (images, PDFs, briefs,
                                                        assets)
                                                    </span>
                                                </span>
                                                <span className="rounded-md border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-200">
                                                    Browse
                                                </span>
                                                <input
                                                    type="file"
                                                    multiple
                                                    onChange={(e) => {
                                                        const picked =
                                                            Array.from(
                                                                e.target
                                                                    .files ||
                                                                    [],
                                                            );
                                                        if (picked.length > 0) {
                                                            setTaskReferenceFiles(
                                                                (prev) => [
                                                                    ...prev,
                                                                    ...picked,
                                                                ],
                                                            );
                                                        }
                                                        e.target.value = '';
                                                    }}
                                                    className="hidden"
                                                />
                                            </label>

                                            {/* Attached Links & Files */}
                                            {referencesCount > 0 ? (
                                                <div className="max-h-32 space-y-1.5 overflow-y-auto pr-1">
                                                    {taskReferenceLinks.map(
                                                        (lnk, idx) => (
                                                            <div
                                                                key={`draft-ref-${idx}`}
                                                                className="flex items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-white/[0.02] px-3 py-1.5 text-xs"
                                                            >
                                                                <span className="flex min-w-0 items-center gap-2 text-sky-300">
                                                                    <Link2 className="h-3.5 w-3.5 shrink-0" />
                                                                    <span className="truncate font-semibold">
                                                                        {
                                                                            lnk.label
                                                                        }
                                                                    </span>
                                                                    <span className="truncate text-[11px] text-zinc-400">
                                                                        {
                                                                            lnk.url
                                                                        }
                                                                    </span>
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Remove link ${lnk.label}`}
                                                                    onClick={() =>
                                                                        setTaskReferenceLinks(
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
                                                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        ),
                                                    )}
                                                    {taskReferenceFiles.map(
                                                        (file, idx) => (
                                                            <div
                                                                key={`draft-file-${idx}`}
                                                                className="flex items-center justify-between gap-2 rounded-lg border border-sky-500/20 bg-sky-500/[0.06] px-3 py-1.5 text-xs text-zinc-100"
                                                            >
                                                                <span className="flex min-w-0 items-center gap-2">
                                                                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                                                                    <span className="truncate font-medium">
                                                                        {
                                                                            file.name
                                                                        }
                                                                    </span>
                                                                    {file.size ? (
                                                                        <span className="shrink-0 text-[11px] text-zinc-400">
                                                                            {formatFileSize(
                                                                                file.size,
                                                                            )}
                                                                        </span>
                                                                    ) : null}
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Remove file ${file.name}`}
                                                                    onClick={() =>
                                                                        setTaskReferenceFiles(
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
                                                                    className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-zinc-500 transition hover:bg-rose-500/15 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400"
                                                                >
                                                                    <Trash2 className="h-3.5 w-3.5" />
                                                                </button>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            ) : null}
                                        </div>
                                    ) : null}

                                    {/* TAB 3: REQUIRED PROOF TO SUBMIT */}
                                    {activeTab === 'proof' && canManageTasks ? (
                                        <div className="space-y-3">
                                            <p className="text-xs text-zinc-400">
                                                Choose what the assignee must
                                                attach when clicking{' '}
                                                <span className="font-semibold text-zinc-200">
                                                    Submit for Checking
                                                </span>{' '}
                                                (leave unchecked for simple
                                                tasks).
                                            </p>

                                            <div className="grid gap-2 sm:grid-cols-3">
                                                {DELIVERABLE_OPTIONS.map(
                                                    (opt) => {
                                                        const active =
                                                            taskRequiredDeliverables.includes(
                                                                opt.id,
                                                            );
                                                        const OptIcon =
                                                            DELIVERABLE_ICONS[
                                                                opt.id
                                                            ] || FileCheck2;
                                                        return (
                                                            <button
                                                                key={opt.id}
                                                                type="button"
                                                                aria-pressed={
                                                                    active
                                                                }
                                                                onClick={() =>
                                                                    toggleTaskRequiredDeliverable(
                                                                        opt.id,
                                                                    )
                                                                }
                                                                className={`flex flex-col items-start rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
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
                                                                                : 'border-zinc-600 bg-transparent'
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
                                                                <span
                                                                    className={`mt-2 text-xs font-semibold leading-snug ${
                                                                        active
                                                                            ? 'text-white'
                                                                            : 'text-zinc-200'
                                                                    }`}
                                                                >
                                                                    {opt.label}
                                                                </span>
                                                                <span className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-zinc-400">
                                                                    {opt.hint}
                                                                </span>
                                                            </button>
                                                        );
                                                    },
                                                )}
                                            </div>

                                            <div>
                                                <label
                                                    htmlFor="create-task-deliverable-hint"
                                                    className="mb-1 block text-[11px] font-medium text-zinc-400"
                                                >
                                                    Deliverable Instructions
                                                    (Optional)
                                                </label>
                                                <input
                                                    id="create-task-deliverable-hint"
                                                    type="text"
                                                    value={taskDeliverableHint}
                                                    onChange={(e) =>
                                                        setTaskDeliverableHint(
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="e.g. Share the Figma frame link, staging URL, or final poster PNG"
                                                    className="h-9 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] px-3 text-xs text-white placeholder:text-zinc-500 transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                                />
                                            </div>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                        </div>

                        {/* RIGHT PANE: Properties & Assignees Sidebar */}
                        <aside className="space-y-4 border-t border-white/[0.08] bg-[#131318] p-5 lg:border-l lg:border-t-0">
                            {/* Column */}
                            {canManageTasks ? (
                                <div>
                                    <label
                                        htmlFor="create-task-column"
                                        className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                                    >
                                        <Layers className="h-3.5 w-3.5 text-zinc-400" />
                                        Column
                                    </label>
                                    <select
                                        id="create-task-column"
                                        value={taskListId}
                                        onChange={(e) =>
                                            setTaskListId(e.target.value)
                                        }
                                        className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#0D0D12] px-3 text-xs font-medium text-white [color-scheme:dark] transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                    >
                                        {creatableLists.map((l) => (
                                            <option key={l.id} value={l.id}>
                                                {l.title}
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            ) : null}

                            {/* Priority Pills */}
                            <div>
                                <span className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                    <Flag className="h-3.5 w-3.5 text-zinc-400" />
                                    Priority
                                </span>
                                <div className="grid grid-cols-2 gap-1.5">
                                    {Object.entries(PRIORITY_STYLES).map(
                                        ([key, info]) => {
                                            const active = taskPriority === key;
                                            return (
                                                <button
                                                    key={key}
                                                    type="button"
                                                    aria-pressed={active}
                                                    onClick={() =>
                                                        setTaskPriority(key)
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
                            </div>

                            {/* Due Date */}
                            <div>
                                <div className="mb-1.5 flex items-center justify-between">
                                    <label
                                        htmlFor="create-task-due-date"
                                        className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400"
                                    >
                                        <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                                        Due Date
                                    </label>
                                    {taskDueDate ? (
                                        <button
                                            type="button"
                                            onClick={() => setTaskDueDate('')}
                                            className="text-[11px] font-medium text-zinc-400 transition hover:text-rose-400"
                                        >
                                            Clear
                                        </button>
                                    ) : null}
                                </div>
                                <input
                                    id="create-task-due-date"
                                    type="date"
                                    value={taskDueDate}
                                    onChange={(e) =>
                                        setTaskDueDate(e.target.value)
                                    }
                                    className="h-9 w-full rounded-lg border border-white/[0.12] bg-[#0D0D12] px-3 text-xs font-medium text-white [color-scheme:dark] transition focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                />
                            </div>

                            {/* Assignees */}
                            {canManageTasks ? (
                                <div className="border-t border-white/[0.07] pt-4">
                                    <div className="mb-2 flex items-center justify-between gap-2">
                                        <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                            <Users className="h-3.5 w-3.5 text-[#FBBF24]" />
                                            Assignees
                                            <span className="inline-flex min-w-[18px] items-center justify-center rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                                                {taskAssigneeIds.length}
                                            </span>
                                        </span>
                                        {taskAssigneeIds.length > 0 &&
                                        typeof clearTaskAssignees ===
                                            'function' ? (
                                            <button
                                                type="button"
                                                onClick={clearTaskAssignees}
                                                className="text-[11px] font-medium text-zinc-400 transition hover:text-rose-400"
                                            >
                                                Clear
                                            </button>
                                        ) : null}
                                    </div>

                                    {assignableMembers.length > 5 ? (
                                        <div className="relative mb-2">
                                            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                                            <input
                                                type="text"
                                                value={memberSearch}
                                                onChange={(e) =>
                                                    setMemberSearch(
                                                        e.target.value,
                                                    )
                                                }
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                    }
                                                }}
                                                placeholder="Filter members..."
                                                aria-label="Filter assignable members"
                                                className="h-8 w-full rounded-lg border border-white/[0.1] bg-[#0D0D12] pl-8 pr-2.5 text-xs text-white placeholder:text-zinc-500 focus:border-[#FBBF24] focus:outline-none focus:ring-2 focus:ring-[#FBBF24]/25"
                                            />
                                        </div>
                                    ) : null}

                                    <div className="max-h-44 space-y-1.5 overflow-y-auto pr-0.5">
                                        {filteredMembers.length === 0 ? (
                                            <p className="rounded-lg border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-400">
                                                {assignableMembers.length === 0
                                                    ? 'No assignable team members yet.'
                                                    : 'No members match that search.'}
                                            </p>
                                        ) : (
                                            filteredMembers.map((m) => {
                                                const assigned =
                                                    taskAssigneeIds.includes(
                                                        m.admin_user_id,
                                                    );
                                                return (
                                                    <button
                                                        key={m.admin_user_id}
                                                        type="button"
                                                        aria-pressed={assigned}
                                                        onClick={() =>
                                                            toggleTaskAssignee(
                                                                m.admin_user_id,
                                                            )
                                                        }
                                                        className={`flex w-full items-center justify-between gap-2.5 rounded-xl border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] ${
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
                                                                {getInitials(
                                                                    m.name,
                                                                )}
                                                            </span>
                                                            <div className="min-w-0">
                                                                <p className="truncate text-xs font-semibold text-white">
                                                                    {m.name}
                                                                </p>
                                                                <span
                                                                    className={`mt-0.5 inline-block rounded border px-1.5 py-px text-[10px] font-semibold leading-tight ${getTitleBadgeClass(m.team_role, workspaceTitles)}`}
                                                                >
                                                                    {
                                                                        m.team_role
                                                                    }
                                                                </span>
                                                            </div>
                                                        </div>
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
                                                                    strokeWidth={
                                                                        3
                                                                    }
                                                                />
                                                            ) : null}
                                                        </span>
                                                    </button>
                                                );
                                            })
                                        )}
                                    </div>
                                </div>
                            ) : null}

                            {/* Labels */}
                            <div className="border-t border-white/[0.07] pt-4">
                                <span className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                                    <Tag className="h-3.5 w-3.5 text-zinc-400" />
                                    Labels
                                </span>
                                <div className="flex flex-wrap gap-1.5">
                                    {LABEL_PRESETS.map((preset) => {
                                        const active = taskLabels.some(
                                            (l) => l.name === preset.name,
                                        );
                                        return (
                                            <button
                                                key={preset.name}
                                                type="button"
                                                aria-pressed={active}
                                                onClick={() =>
                                                    toggleTaskLabel(preset)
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
                            </div>
                        </aside>
                    </div>
                </div>

                {/* Anchored Footer */}
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-white/[0.08] bg-[#0B0B0F] px-5 py-3.5 sm:px-6">
                    <div className="hidden min-w-0 items-center gap-2 text-xs text-zinc-400 sm:flex">
                        {summaryChips.length > 0 ? (
                            <span className="truncate">
                                {summaryChips.join(' · ')}
                            </span>
                        ) : (
                            <span>
                                {canManageTasks
                                    ? `Will be added to ${selectedListTitle}`
                                    : 'Will be queued for approval'}
                            </span>
                        )}
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={taskSubmitting}
                            className="inline-flex h-9 items-center justify-center rounded-lg border border-white/[0.1] bg-white/[0.04] px-4 text-xs font-semibold text-zinc-200 transition hover:bg-white/[0.1] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] disabled:opacity-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={!canSubmit}
                            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#FBBF24] px-4 text-xs font-bold text-black shadow-[0_4px_16px_rgba(251,191,36,0.25)] transition hover:bg-[#FCD34D] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FBBF24] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0B0B0F] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
                        >
                            {taskSubmitting ? (
                                <>
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    <span>Submitting...</span>
                                </>
                            ) : (
                                <>
                                    <Plus
                                        className="h-3.5 w-3.5"
                                        strokeWidth={2.5}
                                    />
                                    <span>
                                        {canManageTasks
                                            ? 'Create Task'
                                            : 'Submit for Approval'}
                                    </span>
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </form>
        </BaseModal>
    );
}
