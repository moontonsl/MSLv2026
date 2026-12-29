import axios from 'axios';
import { CheckCircle2, Loader2, RefreshCw, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';

export default function SyncMlbbModal({
    isOpen,
    initialRoleId = '',
    initialZoneId = '',
    onClose,
    onSynced,
}) {
    const cleanInitialRole =
        initialRoleId && initialRoleId !== 'N/A' ? String(initialRoleId) : '';
    const cleanInitialZone =
        initialZoneId && initialZoneId !== 'N/A' ? String(initialZoneId) : '';

    const [roleId, setRoleId] = useState(cleanInitialRole);
    const [zoneId, setZoneId] = useState(cleanInitialZone);
    const [code, setCode] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [sending, setSending] = useState(false);
    const [syncing, setSyncing] = useState(false);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');

    useEffect(() => {
        if (isOpen) {
            setRoleId(cleanInitialRole);
            setZoneId(cleanInitialZone);
            setCode('');
            setError('');
            setInfo('');
            setCodeSent(false);
        }
    }, [isOpen, cleanInitialRole, cleanInitialZone]);

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const timer = window.setInterval(() => {
            setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [cooldown]);

    if (!isOpen) return null;

    const handleSendCode = async () => {
        if (!roleId.trim() || !zoneId.trim()) {
            setError('Please enter both your MLBB User ID and Server ID.');
            return;
        }

        setError('');
        setInfo('');
        setSending(true);

        try {
            const { data } = await axios.post('/studentportal/mlbb/send-vc', {
                role_id: roleId.trim(),
                zone_id: zoneId.trim(),
            });
            setCodeSent(true);
            setCooldown(60);
            setInfo(
                data?.message ||
                    'Verification code sent to your in-game MLBB mailbox.',
            );
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Unable to send verification code. Please check your MLBB ID and Server ID.',
            );
        } finally {
            setSending(false);
        }
    };

    const handleSync = async (e) => {
        e.preventDefault();
        if (!roleId.trim() || !zoneId.trim() || !code.trim()) {
            setError(
                'Please enter your MLBB ID, Server ID, and the verification code from your in-game mail.',
            );
            return;
        }

        setError('');
        setInfo('');
        setSyncing(true);

        try {
            const { data } = await axios.post('/studentportal/mlbb/sync', {
                role_id: roleId.trim(),
                zone_id: zoneId.trim(),
                ml_vc: code.trim(),
            });

            toast.success(data?.message || 'MLBB profile synced!');
            onSynced?.(data?.profile ?? null);
            onClose();
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Invalid verification code or unable to sync MLBB profile.',
            );
        } finally {
            setSyncing(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={(e) => {
                if (e.target === e.currentTarget && !syncing) onClose();
            }}
        >
            <div className="relative w-full max-w-md rounded-2xl border border-[#FBBF24]/40 bg-[#111111] p-6 text-white shadow-2xl">
                <button
                    type="button"
                    onClick={onClose}
                    disabled={syncing}
                    className="absolute right-4 top-4 rounded-lg p-1.5 text-zinc-400 transition hover:bg-white/10 hover:text-white disabled:opacity-50"
                    aria-label="Close"
                >
                    <X className="h-5 w-5" />
                </button>

                <div className="mb-5 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]">
                        <ShieldCheck className="h-6 w-6" />
                    </div>
                    <h2 className="font-['League_Spartan'] text-2xl font-bold text-white">
                        Sync MLBB Avatar &amp; Profile
                    </h2>
                    <p className="mt-1 text-xs leading-relaxed text-zinc-400">
                        Verify via your in-game MLBB mailbox to pull your latest
                        avatar, IGN, level, and rank directly from Mobile
                        Legends.
                    </p>
                </div>

                <form onSubmit={handleSync} className="space-y-4">
                    <div className="grid grid-cols-5 gap-2.5">
                        <div className="col-span-3 space-y-1">
                            <label className="block text-xs font-semibold text-[#FBBF24]">
                                MLBB User ID
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={roleId}
                                onChange={(e) => setRoleId(e.target.value)}
                                placeholder="e.g. 123456789"
                                className="w-full rounded-lg border border-white/15 bg-[#1a1a1d] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                        </div>
                        <div className="col-span-2 space-y-1">
                            <label className="block text-xs font-semibold text-[#FBBF24]">
                                Server ID
                            </label>
                            <input
                                type="text"
                                inputMode="numeric"
                                value={zoneId}
                                onChange={(e) => setZoneId(e.target.value)}
                                placeholder="e.g. 1234"
                                className="w-full rounded-lg border border-white/15 bg-[#1a1a1d] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                        </div>
                    </div>

                    <div className="space-y-1">
                        <div className="flex items-center justify-between">
                            <label className="block text-xs font-semibold text-[#FBBF24]">
                                In-Game Verification Code
                            </label>
                            <button
                                type="button"
                                onClick={handleSendCode}
                                disabled={sending || cooldown > 0}
                                className="text-xs font-semibold text-[#FBBF24] transition hover:text-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {sending
                                    ? 'Sending...'
                                    : cooldown > 0
                                      ? `Resend in ${cooldown}s`
                                      : codeSent
                                        ? 'Resend Code'
                                        : 'Send Code'}
                            </button>
                        </div>

                        <div className="flex gap-2">
                            <input
                                type="text"
                                value={code}
                                onChange={(e) => setCode(e.target.value)}
                                placeholder="Enter code from MLBB mail"
                                className="w-full rounded-lg border border-white/15 bg-[#1a1a1d] px-3 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none focus:border-[#FBBF24]"
                            />
                            {!codeSent ? (
                                <button
                                    type="button"
                                    onClick={handleSendCode}
                                    disabled={sending || cooldown > 0}
                                    className="shrink-0 rounded-lg border border-[#FBBF24] bg-[#FBBF24]/15 px-3.5 text-xs font-bold text-[#FBBF24] transition hover:bg-[#FBBF24]/25 disabled:opacity-50"
                                >
                                    {sending ? (
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                    ) : (
                                        'Send'
                                    )}
                                </button>
                            ) : null}
                        </div>
                    </div>

                    {info ? (
                        <div className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                            <span>{info}</span>
                        </div>
                    ) : null}

                    {error ? (
                        <div className="rounded-lg border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-300">
                            {error}
                        </div>
                    ) : null}

                    <div className="flex flex-col gap-2 pt-2">
                        <button
                            type="submit"
                            disabled={syncing || !code.trim()}
                            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#FBBF24] px-4 text-sm font-bold text-black transition hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-50"
                        >
                            {syncing ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Syncing MLBB Profile...
                                </>
                            ) : (
                                <>
                                    <RefreshCw className="h-4 w-4" />
                                    Sync Avatar &amp; Profile
                                </>
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={onClose}
                            disabled={syncing}
                            className="min-h-[42px] w-full rounded-lg bg-[#242428] px-4 text-sm font-semibold text-white transition hover:bg-[#2f2f35] disabled:opacity-50"
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
