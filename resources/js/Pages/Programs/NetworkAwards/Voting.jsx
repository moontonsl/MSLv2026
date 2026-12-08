import AwardsShell from '@/Components/NetworkAwards/AwardsShell';
import NomineeCard from '@/Components/NetworkAwards/NomineeCard';
import VerifyMlbbModal from '@/Components/NetworkAwards/VerifyMlbbModal';
import VoteConfirmModal from '@/Components/NetworkAwards/VoteConfirmModal';
import VoteSubmittedModal from '@/Components/NetworkAwards/VoteSubmittedModal';
import { getNetworkAwardsCategory } from '@/data/networkAwardsData';
import MainLayout from '@/Layouts/MainLayout';
import { Head, router } from '@inertiajs/react';
import axios from 'axios';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

/**
 * MSL Network Awards — per-category voting (Figma mobile + desktop).
 *
 * @param {{
 *   category?: string;
 *   verifiedMlbb?: object | null;
 *   nominees?: Array<object>;
 *   existingVote?: { nominee_id?: string; nominee_name?: string } | null;
 * }} props
 */
export default function Voting({
    category: categoryId = 'organization-of-the-year',
    verifiedMlbb: initialVerifiedMlbb = null,
    nominees: dbNominees = [],
    existingVote: initialExistingVote = null,
}) {
    const category = useMemo(
        () => getNetworkAwardsCategory(categoryId),
        [categoryId],
    );

    const activeNominees = useMemo(
        () =>
            Array.isArray(dbNominees) && dbNominees.length > 0
                ? dbNominees
                : category.nominees,
        [dbNominees, category.nominees],
    );

    const [verifiedMlbb, setVerifiedMlbb] = useState(initialVerifiedMlbb);
    const [existingVote, setExistingVote] = useState(initialExistingVote);
    const [selectedId, setSelectedId] = useState(
        () =>
            initialExistingVote?.nominee_id ??
            activeNominees[0]?.id ??
            null,
    );
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [verifyOpen, setVerifyOpen] = useState(false);
    const [submittedOpen, setSubmittedOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');

    useEffect(() => {
        setSelectedId(
            initialExistingVote?.nominee_id ??
                activeNominees[0]?.id ??
                null,
        );
        setExistingVote(initialExistingVote);
        setConfirmOpen(false);
        setSubmittedOpen(false);
        setErrorMessage('');
    }, [category, activeNominees, initialExistingVote]);

    const selectedNominee = useMemo(
        () => activeNominees.find((item) => item.id === selectedId) ?? null,
        [activeNominees, selectedId],
    );

    const total = activeNominees.length;
    const hasAlreadyVoted = Boolean(existingVote);

    const handleSubmit = () => {
        if (!selectedNominee || hasAlreadyVoted) return;
        setErrorMessage('');
        if (!verifiedMlbb?.ml_id) {
            setVerifyOpen(true);
            return;
        }
        setConfirmOpen(true);
    };

    const handleConfirmVote = async () => {
        if (!selectedNominee || submitting) return;
        setSubmitting(true);
        setErrorMessage('');

        try {
            await axios.post('/api/awards/vote', {
                category: category.id,
                nominee_id: selectedNominee.db_id ?? null,
                nominee_key: String(selectedNominee.id),
                nominee_name: selectedNominee.name,
            });

            setConfirmOpen(false);
            setExistingVote({
                nominee_id: String(selectedNominee.id),
                nominee_name: selectedNominee.name,
            });
            setSubmittedOpen(true);
        } catch (err) {
            const status = err?.response?.status;
            const data = err?.response?.data;

            setConfirmOpen(false);

            if (status === 401 && data?.needs_verification) {
                setVerifyOpen(true);
                return;
            }

            setErrorMessage(
                data?.message ||
                    'Unable to record your vote right now. Please try again.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleVerified = (profile) => {
        setVerifiedMlbb(profile);
        setVerifyOpen(false);
        if (selectedNominee && !hasAlreadyVoted) {
            setConfirmOpen(true);
        }
    };

    const handleVoteAnother = () => {
        setSubmittedOpen(false);
        router.visit('/MNA');
    };

    const handleDone = () => {
        setSubmittedOpen(false);
        router.visit('/MNA');
    };

    return (
        <MainLayout fullWidth>
            <Head title={`MSL Network Awards — ${category.title}`} />

            <AwardsShell showBack backHref="/MNA">
                <h1 className="mt-6 text-center text-xl font-semibold text-white sm:mt-8 sm:text-2xl lg:text-3xl">
                    {category.title}
                </h1>

                {verifiedMlbb?.ml_id ? (
                    <div className="mt-4 flex justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
                            <ShieldCheck className="h-4 w-4 text-emerald-400" />
                            <span>
                                Verified MLBB:{' '}
                                <strong className="text-white">
                                    {verifiedMlbb.ml_ign}
                                </strong>{' '}
                                ({verifiedMlbb.ml_id})
                            </span>
                        </div>
                    </div>
                ) : null}

                {hasAlreadyVoted ? (
                    <div className="mx-auto mt-6 flex max-w-xl items-center justify-center gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-center text-sm text-emerald-200">
                        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" />
                        <span>
                            You have already voted for{' '}
                            <strong className="text-white">
                                {existingVote.nominee_name}
                            </strong>{' '}
                            in this category.
                        </span>
                    </div>
                ) : null}

                {errorMessage ? (
                    <div className="mx-auto mt-6 flex max-w-xl items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{errorMessage}</span>
                    </div>
                ) : null}

                <div className="mt-8 grid grid-cols-2 justify-items-center gap-3 sm:mt-10 sm:gap-4 md:gap-5 lg:flex lg:flex-wrap lg:justify-center lg:gap-6">
                    {activeNominees.map((nominee, index) => {
                        const selected = selectedId === nominee.id;
                        const dimmed = Boolean(selectedId) && !selected;
                        const isLastOdd =
                            index === total - 1 && total % 2 === 1;

                        return (
                            <NomineeCard
                                key={nominee.id}
                                nominee={nominee}
                                type={category.type}
                                selected={selected}
                                dimmed={dimmed}
                                className={
                                    isLastOdd
                                        ? 'col-span-2 max-w-[calc(50%-0.375rem)] sm:max-w-[calc(50%-0.5rem)] lg:col-span-1 lg:max-w-[260px]'
                                        : 'max-w-none lg:max-w-[260px]'
                                }
                                onSelect={() => {
                                    if (!hasAlreadyVoted) {
                                        setSelectedId(nominee.id);
                                        if (errorMessage) setErrorMessage('');
                                    }
                                }}
                            />
                        );
                    })}
                </div>

                <div className="mt-10 flex justify-center sm:mt-12">
                    <button
                        type="button"
                        onClick={handleSubmit}
                        disabled={!selectedNominee || hasAlreadyVoted || submitting}
                        className="inline-flex min-h-[48px] w-full max-w-md items-center justify-center gap-2 rounded-lg bg-[#FBBF24] px-10 text-base font-bold text-black transition-colors hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-[280px]"
                    >
                        {submitting ? (
                            <>
                                <Loader2 className="h-4 w-4 animate-spin" />
                                Submitting Vote...
                            </>
                        ) : hasAlreadyVoted ? (
                            'Vote Recorded'
                        ) : (
                            'Submit'
                        )}
                    </button>
                </div>
            </AwardsShell>

            <VerifyMlbbModal
                isOpen={verifyOpen}
                onVerified={handleVerified}
                onCancel={() => setVerifyOpen(false)}
            />

            <VoteConfirmModal
                isOpen={confirmOpen}
                onConfirm={handleConfirmVote}
                onCancel={() => setConfirmOpen(false)}
            />

            <VoteSubmittedModal
                isOpen={submittedOpen}
                onYes={handleVoteAnother}
                onNo={handleDone}
            />
        </MainLayout>
    );
}
