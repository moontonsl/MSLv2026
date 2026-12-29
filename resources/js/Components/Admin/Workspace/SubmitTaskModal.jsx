import BaseModal from '@/Components/Admin/BaseModal';
import axios from 'axios';
import {
    CheckCircle2,
    ExternalLink,
    FileText,
    Link2,
    Paperclip,
    Plus,
    Trash2,
    Upload,
} from 'lucide-react';
import { useEffect, useState } from 'react';

function formatBytes(bytes = 0) {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SubmitTaskModal({
    isOpen,
    card,
    apiBase,
    onClose,
    onSubmitted,
}) {
    const [links, setLinks] = useState([]);
    const [linkLabel, setLinkLabel] = useState('');
    const [linkUrl, setLinkUrl] = useState('');

    const [existingAttachments, setExistingAttachments] = useState([]);
    const [newFiles, setNewFiles] = useState([]);
    const [notes, setNotes] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!card || !isOpen) return;
        setLinks(Array.isArray(card.submission_links) ? card.submission_links : []);
        setLinkLabel('');
        setLinkUrl('');
        setExistingAttachments(
            Array.isArray(card.submission_attachments)
                ? card.submission_attachments
                : [],
        );
        setNewFiles([]);
        setNotes(card.submission_notes || '');
        setError('');
    }, [card, isOpen]);

    if (!card) return null;

    const required = Array.isArray(card.required_deliverables)
        ? card.required_deliverables
        : [];
    const needsLink = required.includes('link');
    const needsAttachment = required.includes('attachment');
    const needsNotes = required.includes('notes');

    const handleAddLink = () => {
        const rawUrl = linkUrl.trim();
        if (!rawUrl) return;
        const normalizedUrl = /^https?:\/\//i.test(rawUrl)
            ? rawUrl
            : `https://${rawUrl}`;
        const label = linkLabel.trim() || normalizedUrl.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
        setLinks((prev) => [...prev, { label, url: normalizedUrl }]);
        setLinkLabel('');
        setLinkUrl('');
        setError('');
    };

    const handleFileChange = (e) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length > 0) {
            setNewFiles((prev) => [...prev, ...picked]);
            setError('');
        }
        e.target.value = '';
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (submitting) return;
        setError('');

        // Auto-include typed link even if user didn't click "+ Add"
        let finalLinks = [...links];
        if (linkUrl.trim()) {
            const rawUrl = linkUrl.trim();
            const normalizedUrl = /^https?:\/\//i.test(rawUrl)
                ? rawUrl
                : `https://${rawUrl}`;
            const label =
                linkLabel.trim() ||
                normalizedUrl.replace(/^https?:\/\/(www\.)?/i, '').split('/')[0];
            finalLinks.push({ label, url: normalizedUrl });
        }

        if (needsLink && finalLinks.length === 0) {
            setError('Please provide at least one proof link (URL) before submitting.');
            return;
        }
        if (needsAttachment && existingAttachments.length + newFiles.length === 0) {
            setError('Please upload at least one proof attachment before submitting.');
            return;
        }
        if (needsNotes && !notes.trim()) {
            setError('Please enter your output summary / notes before submitting.');
            return;
        }

        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('submission_links', JSON.stringify(finalLinks));
            formData.append(
                'existing_submission_attachments',
                JSON.stringify(existingAttachments),
            );
            formData.append('submission_notes', notes.trim());
            newFiles.forEach((file) => {
                formData.append('submission_files[]', file);
            });

            const { data } = await axios.post(
                `${apiBase}/cards/${card.id}/submit-review`,
                formData,
                { headers: { 'Content-Type': 'multipart/form-data' } },
            );

            onSubmitted?.(data.card);
            onClose();
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Failed to submit task for checking. Please check your inputs.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onClose}
            title={`Submit for Checking — ${card.title}`}
            maxWidth="max-w-xl"
            footer={
                <div className="flex justify-end gap-2">
                    <button
                        type="button"
                        onClick={onClose}
                        className="rounded-lg border border-white/10 bg-[#27272a] px-4 py-2 text-xs font-semibold text-white hover:bg-[#3f3f46]"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-black hover:bg-emerald-400 disabled:opacity-50"
                    >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {submitting
                            ? 'Submitting...'
                            : 'Submit to In Review'}
                    </button>
                </div>
            }
        >
            <form onSubmit={handleSubmit} className="space-y-4">
                {/* Deliverable Requirements Banner */}
                {required.length > 0 || card.deliverable_instructions ? (
                    <div className="space-y-2 rounded-xl border border-amber-400/30 bg-amber-500/10 p-3.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] font-bold uppercase tracking-wider text-[#FBBF24]">
                                Required Proof:
                            </span>
                            {needsLink ? (
                                <span className="rounded-full border border-sky-400/40 bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                                    Link / URL
                                </span>
                            ) : null}
                            {needsAttachment ? (
                                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                                    Attachment / File
                                </span>
                            ) : null}
                            {needsNotes ? (
                                <span className="rounded-full border border-violet-400/40 bg-violet-500/15 px-2 py-0.5 text-[10px] font-bold text-violet-200">
                                    Output Notes
                                </span>
                            ) : null}
                        </div>
                        {card.deliverable_instructions ? (
                            <p className="text-xs text-amber-100">
                                {card.deliverable_instructions}
                            </p>
                        ) : null}
                    </div>
                ) : (
                    <p className="text-xs text-zinc-400">
                        You can optionally attach a link, proof file, or summary
                        note before sending this task to your Team Leader for
                        review.
                    </p>
                )}

                {error ? (
                    <div className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                        {error}
                    </div>
                ) : null}

                {/* Proof Links */}
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-300">
                            <Link2 className="h-3.5 w-3.5" />
                            Output Links / URLs
                        </span>
                        <span
                            className={`text-[10px] font-bold uppercase ${needsLink ? 'text-rose-300' : 'text-zinc-500'}`}
                        >
                            {needsLink ? 'Required' : 'Optional'}
                        </span>
                    </div>

                    {links.length > 0 ? (
                        <div className="space-y-1.5">
                            {links.map((item, idx) => (
                                <div
                                    key={`${item.url}-${idx}`}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-xs"
                                >
                                    <a
                                        href={item.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex min-w-0 items-center gap-1.5 text-sky-300 hover:underline"
                                    >
                                        <ExternalLink className="h-3 w-3 shrink-0" />
                                        <span className="truncate font-semibold">
                                            {item.label}
                                        </span>
                                        <span className="truncate text-[10px] text-zinc-500">
                                            ({item.url})
                                        </span>
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setLinks((prev) =>
                                                prev.filter((_, i) => i !== idx),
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

                    <div className="grid gap-2 sm:grid-cols-5">
                        <input
                            type="text"
                            value={linkLabel}
                            onChange={(e) => setLinkLabel(e.target.value)}
                            placeholder="Label (e.g. Figma / PR)"
                            className="rounded-lg border border-white/10 bg-[#121216] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-sky-400 sm:col-span-2"
                        />
                        <div className="flex gap-1.5 sm:col-span-3">
                            <input
                                type="text"
                                value={linkUrl}
                                onChange={(e) => setLinkUrl(e.target.value)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                        e.preventDefault();
                                        handleAddLink();
                                    }
                                }}
                                placeholder="https://..."
                                className="w-full rounded-lg border border-white/10 bg-[#121216] px-2.5 py-1.5 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-sky-400"
                            />
                            <button
                                type="button"
                                onClick={handleAddLink}
                                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 hover:text-black"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                Add
                            </button>
                        </div>
                    </div>
                </div>

                {/* Proof Attachments */}
                <div className="space-y-2.5 rounded-xl border border-white/10 bg-[#18181d] p-3.5">
                    <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-300">
                            <Paperclip className="h-3.5 w-3.5" />
                            Proof Attachments
                        </span>
                        <span
                            className={`text-[10px] font-bold uppercase ${needsAttachment ? 'text-rose-300' : 'text-zinc-500'}`}
                        >
                            {needsAttachment ? 'Required' : 'Optional'}
                        </span>
                    </div>

                    {existingAttachments.length > 0 || newFiles.length > 0 ? (
                        <div className="space-y-1.5">
                            {existingAttachments.map((att, idx) => (
                                <div
                                    key={`ex-${att.url}-${idx}`}
                                    className="flex items-center justify-between gap-2 rounded-lg bg-black/30 px-3 py-1.5 text-xs"
                                >
                                    <a
                                        href={att.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="flex min-w-0 items-center gap-2 text-emerald-300 hover:underline"
                                    >
                                        <FileText className="h-3.5 w-3.5 shrink-0" />
                                        <span className="truncate">
                                            {att.name}
                                        </span>
                                        {att.size ? (
                                            <span className="shrink-0 text-[10px] text-zinc-500">
                                                {formatBytes(att.size)}
                                            </span>
                                        ) : null}
                                    </a>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setExistingAttachments((prev) =>
                                                prev.filter((_, i) => i !== idx),
                                            )
                                        }
                                        className="shrink-0 text-zinc-500 hover:text-rose-400"
                                    >
                                        <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                </div>
                            ))}
                            {newFiles.map((file, idx) => (
                                <div
                                    key={`new-${file.name}-${idx}`}
                                    className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 px-3 py-1.5 text-xs text-zinc-200"
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <Upload className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                                        <span className="truncate">
                                            {file.name}
                                        </span>
                                        <span className="shrink-0 text-[10px] text-zinc-500">
                                            {formatBytes(file.size)}
                                        </span>
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setNewFiles((prev) =>
                                                prev.filter((_, i) => i !== idx),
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

                    <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 bg-black/20 px-3 py-3 text-xs font-semibold text-zinc-300 transition hover:border-emerald-400/50 hover:text-emerald-300">
                        <Upload className="h-4 w-4" />
                        <span>
                            Upload screenshots, PDF, docs, sheets, zip, or video
                            (max 20MB)
                        </span>
                        <input
                            type="file"
                            multiple
                            onChange={handleFileChange}
                            className="hidden"
                        />
                    </label>
                </div>

                {/* Output Summary / Notes */}
                <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                        <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                            Output Summary / Notes
                        </label>
                        <span
                            className={`text-[10px] font-bold uppercase ${needsNotes ? 'text-rose-300' : 'text-zinc-500'}`}
                        >
                            {needsNotes ? 'Required' : 'Optional'}
                        </span>
                    </div>
                    <textarea
                        rows={3}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Summarize what you completed, key results, or review notes for your Team Leader..."
                        className="w-full rounded-xl border border-white/15 bg-[#18181d] px-3 py-2 text-xs text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                    />
                </div>
            </form>
        </BaseModal>
    );
}
