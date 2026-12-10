import BaseModal from '@/Components/Admin/BaseModal';
import axios from 'axios';
import { CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

const INPUT_CLASS =
    'w-full rounded-lg border border-[#FBBF24]/70 bg-[#181818] px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 outline-none transition focus:border-[#FBBF24] focus:ring-1 focus:ring-[#FBBF24]';

/**
 * MLBB Account Verification Modal for MSL Network Awards (Nominations & Voting).
 * Step 1: Figma notice modal (Continue / Cancel)
 * Step 2: Inline MLBB ID + Server ID + In-Game Verification Code
 *
 * @param {{
 *   isOpen: boolean;
 *   onContinue?: (profile?: object) => void;
 *   onVerified?: (profile: object) => void;
 *   onCancel: () => void;
 * }} props
 */
export default function VerifyMlbbModal({
    isOpen,
    onContinue,
    onVerified,
    onCancel,
}) {
    const [step, setStep] = useState('notice');
    const [roleId, setRoleId] = useState('');
    const [zoneId, setZoneId] = useState('');
    const [code, setCode] = useState('');
    const [codeSent, setCodeSent] = useState(false);
    const [cooldown, setCooldown] = useState(0);
    const [sending, setSending] = useState(false);
    const [verifying, setVerifying] = useState(false);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');

    useEffect(() => {
        if (!isOpen) {
            setStep('notice');
            setError('');
            setInfo('');
            setSending(false);
            setVerifying(false);
        }
    }, [isOpen]);

    useEffect(() => {
        if (cooldown <= 0) return undefined;
        const timer = window.setInterval(() => {
            setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => window.clearInterval(timer);
    }, [cooldown]);

    const handleSendCode = async () => {
        if (!roleId.trim() || !zoneId.trim()) {
            setError('Please enter both your MLBB User ID and Server ID.');
            return;
        }

        setError('');
        setInfo('');
        setSending(true);

        try {
            const { data } = await axios.post('/api/awards/mlbb/send-vc', {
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

    const handleVerify = async (event) => {
        event?.preventDefault();
        if (!roleId.trim() || !zoneId.trim() || !code.trim()) {
            setError(
                'Please enter your MLBB ID, Server ID, and the verification code from your in-game mail.',
            );
            return;
        }

        setError('');
        setInfo('');
        setVerifying(true);

        try {
            const { data } = await axios.post('/api/awards/mlbb/verify-vc', {
                role_id: roleId.trim(),
                zone_id: zoneId.trim(),
                ml_vc: code.trim(),
            });

            const profile = data?.profile ?? {
                ml_id: roleId.trim(),
                ml_server: zoneId.trim(),
                ml_ign: `Player_${roleId.trim()}`,
            };

            onVerified?.(profile);
            onContinue?.(profile);
        } catch (err) {
            setError(
                err?.response?.data?.message ||
                    'Invalid verification code. Please try again.',
            );
        } finally {
            setVerifying(false);
        }
    };

    if (step === 'notice') {
        return (
            <BaseModal
                isOpen={isOpen}
                onClose={onCancel}
                hideHeader
                showCloseButton={false}
                scrollable={false}
                maxWidth="max-w-md"
                panelClassName="border border-[#8A6800]"
                footer={
                    <div className="flex flex-col gap-3">
                        <button
                            type="button"
                            onClick={() => setStep('form')}
                            className="min-h-[48px] w-full rounded-lg bg-[#FBBF24] px-4 text-sm font-bold text-black transition-colors hover:bg-[#FCD34D]"
                        >
                            Continue
                        </button>
                        <button
                            type="button"
                            onClick={onCancel}
                            className="min-h-[48px] w-full rounded-lg bg-[#2a2a2a] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#333333]"
                        >
                            Cancel
                        </button>
                    </div>
                }
            >
                <div className="space-y-4 px-2 pb-2 pt-4 text-center">
                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                        Verify your MLBB Account
                    </h2>
                    <p className="text-sm leading-relaxed text-[#D1D5DB] sm:text-base">
                        You will be redirected to log in and verify your Mobile
                        Legends account. This step confirms your MLBB profile
                        before submitting your entry.
                    </p>
                </div>
            </BaseModal>
        );
    }

    return (
        <BaseModal
            isOpen={isOpen}
            onClose={onCancel}
            hideHeader
            showCloseButton={false}
            scrollable={false}
            maxWidth="max-w-md"
            panelClassName="border border-[#8A6800]"
            footer={
                <div className="flex flex-col gap-2.5">
                    <button
                        type="button"
                        onClick={handleVerify}
                        disabled={verifying || !code.trim()}
                        className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-[#FBBF24] px-4 text-sm font-bold text-black transition-colors hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {verifying ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Verifying...
                            </>
                        ) : (
                            'Verify & Continue'
                        )}
                    </button>
                    <button
                        type="button"
                        onClick={onCancel}
                        disabled={verifying}
                        className="min-h-[44px] w-full rounded-lg bg-[#2a2a2a] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#333333] disabled:opacity-50"
                    >
                        Cancel
                    </button>
                </div>
            }
        >
            <form onSubmit={handleVerify} className="space-y-4 px-1 pb-1 pt-2">
                <div className="text-center">
                    <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-full border border-[#FBBF24]/40 bg-[#FBBF24]/10 text-[#FBBF24]">
                        <ShieldCheck className="h-5 w-5" />
                    </div>
                    <h2 className="text-xl font-bold text-white sm:text-2xl">
                        Verify your MLBB Account
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#D1D5DB] sm:text-sm">
                        Enter your Mobile Legends ID and Server ID to receive a
                        one-time verification code in your in-game mailbox.
                    </p>
                </div>

                <div className="grid grid-cols-5 gap-2.5">
                    <div className="col-span-3 space-y-1">
                        <label className="block text-xs font-semibold text-[#FBBF24]">
                            MLBB User ID
                        </label>
                        <input
                            type="text"
                            inputMode="numeric"
                            placeholder="e.g. 165865941"
                            value={roleId}
                            onChange={(e) => setRoleId(e.target.value)}
                            className={INPUT_CLASS}
                        />
                    </div>
                    <div className="col-span-2 space-y-1">
                        <label className="block text-xs font-semibold text-[#FBBF24]">
                            Server ID
                        </label>
                        <input
                            type="text"
                            inputMode="numeric"
                            placeholder="e.g. 3232"
                            value={zoneId}
                            onChange={(e) => setZoneId(e.target.value)}
                            className={INPUT_CLASS}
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
                            placeholder="Enter verification code"
                            value={code}
                            onChange={(e) => setCode(e.target.value)}
                            className={INPUT_CLASS}
                        />
                        {!codeSent && (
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
                        )}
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
            </form>
        </BaseModal>
    );
}
