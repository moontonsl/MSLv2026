import AwardsFaq from '@/Components/NetworkAwards/AwardsFaq';
import AwardsShell from '@/Components/NetworkAwards/AwardsShell';
import NominationTrackCard from '@/Components/NetworkAwards/NominationTrackCard';
import VerifyMlbbModal from '@/Components/NetworkAwards/VerifyMlbbModal';
import {
    NETWORK_AWARDS_ABOUT,
    NETWORK_AWARDS_FAQS,
    VOTING_TRACKS,
} from '@/data/networkAwardsData';
import MainLayout from '@/Layouts/MainLayout';
import { Head, router } from '@inertiajs/react';
import { CheckCircle2, ShieldCheck } from 'lucide-react';
import { useState } from 'react';

const TRACK_CATEGORY_MAP = {
    individual: 'student-talent-of-the-year',
    organization: 'organization-of-the-year',
};

/**
 * MSL Network Awards voting landing — same layout as nomination, Voting copy.
 * Individual → /MNA/v/Student, Organization → /MNA/v/Org.
 */
export default function VotingLanding({
    verifiedMlbb: initialVerifiedMlbb = null,
    votedCategories = [],
}) {
    const [verifiedMlbb, setVerifiedMlbb] = useState(initialVerifiedMlbb);
    const [verifyOpen, setVerifyOpen] = useState(false);
    const [pendingHref, setPendingHref] = useState(null);

    const handleTrackClick = (href) => {
        if (verifiedMlbb?.ml_id) {
            router.visit(href);
            return;
        }
        setPendingHref(href);
        setVerifyOpen(true);
    };

    const handleVerified = (profile) => {
        setVerifiedMlbb(profile);
        setVerifyOpen(false);
        if (pendingHref) {
            router.visit(pendingHref);
        }
        setPendingHref(null);
    };

    return (
        <MainLayout fullWidth>
            <Head title="MSL Network Awards Voting" />

            <AwardsShell>
                <nav
                    aria-label="Network Awards voting sections"
                    className="mt-6 hidden flex-wrap items-center justify-center gap-x-8 gap-y-2 text-sm text-[#D1D5DB] lg:flex"
                >
                    <a
                        href="#about"
                        className="transition-colors hover:text-[#FBBF24]"
                    >
                        About MSL Network Awards
                    </a>
                    <a
                        href="#voting"
                        className="transition-colors hover:text-[#FBBF24]"
                    >
                        Voting
                    </a>
                    <a
                        href="#faqs"
                        className="transition-colors hover:text-[#FBBF24]"
                    >
                        FAQs
                    </a>
                </nav>

                {verifiedMlbb?.ml_id ? (
                    <div className="mt-5 flex justify-center">
                        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-medium text-emerald-300">
                            <ShieldCheck className="h-4 w-4 text-emerald-400" />
                            <span>
                                Verified MLBB:{' '}
                                <strong className="text-white">
                                    {verifiedMlbb.ml_ign}
                                </strong>{' '}
                                ({verifiedMlbb.ml_id}
                                {verifiedMlbb.ml_server
                                    ? ` · ${verifiedMlbb.ml_server}`
                                    : ''}
                                )
                            </span>
                        </div>
                    </div>
                ) : null}

                <section
                    id="about"
                    className="mx-auto mt-8 max-w-3xl scroll-mt-28 text-center sm:mt-12 lg:mt-16"
                >
                    <h1 className="text-xl font-semibold text-white sm:text-2xl lg:text-3xl">
                        About MSL Network Awards
                    </h1>
                    <p className="mt-4 text-sm leading-relaxed text-white sm:mt-5 sm:text-base sm:leading-7">
                        {NETWORK_AWARDS_ABOUT}
                    </p>
                </section>

                <section
                    id="voting"
                    className="mt-10 scroll-mt-28 sm:mt-14 lg:mt-20"
                >
                    <h2 className="text-center text-xl font-semibold text-white sm:text-2xl lg:text-3xl">
                        MSL Network Awards Voting
                    </h2>

                    <div className="mt-6 grid grid-cols-2 gap-3 sm:mt-10 sm:gap-6 lg:mx-auto lg:flex lg:max-w-3xl lg:justify-center lg:gap-8">
                        {VOTING_TRACKS.map((track, index) => {
                            const hasVoted = votedCategories.includes(
                                TRACK_CATEGORY_MAP[track.id],
                            );

                            return (
                                <div
                                    key={track.id}
                                    className="relative w-full motion-safe:animate-[awardsFadeUp_0.55s_ease-out_both]"
                                    style={{
                                        animationDelay: `${120 + index * 90}ms`,
                                    }}
                                >
                                    {hasVoted ? (
                                        <span className="pointer-events-none absolute right-3 top-3 z-10 inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-950/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-300 shadow">
                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                            Voted
                                        </span>
                                    ) : null}
                                    <NominationTrackCard
                                        label={track.label}
                                        image={track.image}
                                        onClick={() =>
                                            handleTrackClick(track.href)
                                        }
                                    />
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section
                    id="faqs"
                    className="mt-12 scroll-mt-28 sm:mt-16 lg:mt-24"
                >
                    <h2 className="mb-6 text-center text-xl font-semibold text-white sm:mb-10 sm:text-2xl lg:text-3xl">
                        Frequently Asked Questions
                    </h2>
                    <AwardsFaq items={NETWORK_AWARDS_FAQS} />
                </section>
            </AwardsShell>

            <VerifyMlbbModal
                isOpen={verifyOpen}
                onVerified={handleVerified}
                onCancel={() => {
                    setVerifyOpen(false);
                    setPendingHref(null);
                }}
            />

            <style>{`
                @keyframes awardsFadeUp {
                    from {
                        opacity: 0;
                        transform: translateY(16px);
                    }
                    to {
                        opacity: 1;
                        transform: translateY(0);
                    }
                }
            `}</style>
        </MainLayout>
    );
}
