import AwardsShell from '@/Components/NetworkAwards/AwardsShell';
import VerifyMlbbModal from '@/Components/NetworkAwards/VerifyMlbbModal';
import VoteSubmittedModal from '@/Components/NetworkAwards/VoteSubmittedModal';
import { getNominationForm } from '@/data/networkAwardsData';
import MainLayout from '@/Layouts/MainLayout';
import { Head, router, usePage } from '@inertiajs/react';
import axios from 'axios';
import { AlertCircle, ChevronDown, Loader2, ShieldCheck } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';

const FIELD_CLASS =
    'w-full rounded-lg border border-[#FBBF24] bg-transparent px-4 py-3 text-sm text-[#FBBF24] placeholder:text-[#FBBF24]/55 outline-none transition focus:border-[#FCD34D] focus:ring-1 focus:ring-[#FBBF24]';

/**
 * Nomination form (Figma mobile: stacked, no category title; desktop: title + 2-col).
 *
 * @param {{
 *   category?: string;
 *   verifiedMlbb?: object | null;
 *   organizationOptions?: string[];
 * }} props
 */
export default function Nominate({
    category: categoryId = 'student-talent-of-the-year',
    verifiedMlbb: initialVerifiedMlbb = null,
    organizationOptions = [],
}) {
    const { auth } = usePage().props;
    const form = useMemo(() => getNominationForm(categoryId), [categoryId]);

    const resolvedFields = useMemo(() => {
        if (!Array.isArray(organizationOptions) || organizationOptions.length === 0) {
            return form.fields;
        }
        return form.fields.map((field) => {
            if (field.type === 'select' && field.name === 'organizationName') {
                const merged = Array.from(
                    new Set([...organizationOptions, ...(field.options ?? [])]),
                );
                return { ...field, options: merged };
            }
            return field;
        });
    }, [form.fields, organizationOptions]);

    const defaultFullname = auth?.user?.name ?? '';

    const [verifiedMlbb, setVerifiedMlbb] = useState(initialVerifiedMlbb);
    const [values, setValues] = useState(() =>
        Object.fromEntries(
            resolvedFields.map((field) => [
                field.name,
                field.name === 'fullname' ? defaultFullname : '',
            ]),
        ),
    );
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState('');
    const [verifyOpen, setVerifyOpen] = useState(false);
    const [pendingSubmit, setPendingSubmit] = useState(false);
    const [submittedOpen, setSubmittedOpen] = useState(false);

    useEffect(() => {
        setValues(
            Object.fromEntries(
                resolvedFields.map((field) => [
                    field.name,
                    field.name === 'fullname' ? defaultFullname : '',
                ]),
            ),
        );
        setErrorMessage('');
        setSubmittedOpen(false);
    }, [form, defaultFullname]);

    const backHref =
        form.track === 'organization'
            ? '/Awards/Organization'
            : '/Awards/Individual';

    const setField = (name, value) => {
        setValues((prev) => ({ ...prev, [name]: value }));
        if (errorMessage) setErrorMessage('');
    };

    const submitNomination = async () => {
        const nominatorName = (values.fullname ?? '').trim();
        const nomineeName = (
            values.organizationName ??
            values.nomineeName ??
            ''
        ).trim();
        const reason = (values.reason ?? '').trim();

        if (!nominatorName || !nomineeName || !reason) {
            setErrorMessage('Please fill out all required fields before submitting.');
            return;
        }

        if (reason.length < 5) {
            setErrorMessage('Please provide a brief reason (at least 5 characters).');
            return;
        }

        setSubmitting(true);
        setErrorMessage('');

        try {
            await axios.post('/api/awards/nominate', {
                award_id: form.id,
                award_type: form.track,
                nominator_name: nominatorName,
                nominee_name: nomineeName,
                reason,
            });

            setSubmittedOpen(true);
        } catch (err) {
            const status = err?.response?.status;
            const data = err?.response?.data;

            if (status === 401 && data?.needs_verification) {
                setPendingSubmit(true);
                setVerifyOpen(true);
                return;
            }

            const firstValidationError = data?.errors
                ? Object.values(data.errors).flat()[0]
                : null;

            setErrorMessage(
                firstValidationError ||
                    data?.message ||
                    'An error occurred while submitting your nomination. Please try again.',
            );
        } finally {
            setSubmitting(false);
        }
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (!verifiedMlbb?.ml_id) {
            setPendingSubmit(true);
            setVerifyOpen(true);
            return;
        }
        await submitNomination();
    };

    const handleVerified = async (profile) => {
        setVerifiedMlbb(profile);
        setVerifyOpen(false);
        if (pendingSubmit) {
            setPendingSubmit(false);
            await submitNomination();
        }
    };

    const handleNominateAgain = () => {
        setSubmittedOpen(false);
        router.visit('/Awards#nominations');
    };

    const handleDone = () => {
        setSubmittedOpen(false);
        router.visit('/Awards');
    };

    return (
        <MainLayout fullWidth>
            <Head title={`MSL Network Awards — ${form.title}`} />

            <AwardsShell showBack backHref={backHref}>
                {/* Desktop Form_-_*_Awards only */}
                <h1 className="mt-8 hidden text-center text-2xl font-semibold text-white sm:text-3xl lg:block">
                    {form.title}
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

                <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-2 lg:gap-12">
                    <div className="space-y-4 sm:space-y-5">
                        <h2 className="text-xl font-semibold text-white sm:text-2xl">
                            {form.headline}
                        </h2>
                        <p className="text-sm leading-relaxed text-white sm:text-base">
                            {form.description}
                        </p>
                        <div>
                            <h3 className="text-base font-semibold text-white">
                                Detailed Criteria and Mechanics:
                            </h3>
                            <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-white sm:text-base">
                                {form.criteria.map((item) => (
                                    <li key={item}>{item}</li>
                                ))}
                            </ul>
                        </div>
                    </div>

                    <form
                        onSubmit={handleSubmit}
                        className="rounded-xl border border-[#FBBF24]/80 bg-[#121212] p-4 sm:p-6"
                    >
                        {errorMessage ? (
                            <div className="mb-5 flex items-start gap-2.5 rounded-lg border border-red-500/40 bg-red-500/10 px-3.5 py-3 text-sm text-red-300">
                                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                                <span>{errorMessage}</span>
                            </div>
                        ) : null}

                        <div className="space-y-5">
                            {resolvedFields.map((field) => (
                                <div key={field.name} className="space-y-2">
                                    <label
                                        htmlFor={`nominate-${field.name}`}
                                        className="block text-sm font-semibold text-[#FBBF24]"
                                    >
                                        {field.label}
                                    </label>

                                    {field.type === 'textarea' ? (
                                        <textarea
                                            id={`nominate-${field.name}`}
                                            name={field.name}
                                            rows={5}
                                            required
                                            placeholder={field.placeholder}
                                            value={values[field.name] ?? ''}
                                            onChange={(event) =>
                                                setField(
                                                    field.name,
                                                    event.target.value,
                                                )
                                            }
                                            className={`${FIELD_CLASS} resize-y`}
                                        />
                                    ) : null}

                                    {field.type === 'select' ? (
                                        <div className="relative">
                                            <select
                                                id={`nominate-${field.name}`}
                                                name={field.name}
                                                required
                                                value={values[field.name] ?? ''}
                                                onChange={(event) =>
                                                    setField(
                                                        field.name,
                                                        event.target.value,
                                                    )
                                                }
                                                className={`${FIELD_CLASS} appearance-none pr-10`}
                                            >
                                                <option value="" disabled>
                                                    {field.placeholder}
                                                </option>
                                                {(field.options ?? []).map(
                                                    (option) => (
                                                        <option
                                                            key={option}
                                                            value={option}
                                                            className="bg-[#121212] text-white"
                                                        >
                                                            {option}
                                                        </option>
                                                    ),
                                                )}
                                            </select>
                                            <ChevronDown
                                                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#FBBF24]"
                                                aria-hidden="true"
                                            />
                                        </div>
                                    ) : null}

                                    {field.type === 'text' ? (
                                        <input
                                            id={`nominate-${field.name}`}
                                            name={field.name}
                                            type="text"
                                            required
                                            placeholder={field.placeholder}
                                            value={values[field.name] ?? ''}
                                            onChange={(event) =>
                                                setField(
                                                    field.name,
                                                    event.target.value,
                                                )
                                            }
                                            className={FIELD_CLASS}
                                        />
                                    ) : null}
                                </div>
                            ))}
                        </div>

                        <button
                            type="submit"
                            disabled={submitting}
                            className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-[#FBBF24] px-6 text-base font-bold text-black transition-colors hover:bg-[#FCD34D] disabled:cursor-not-allowed disabled:opacity-60"
                        >
                            {submitting ? (
                                <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Submitting...
                                </>
                            ) : (
                                'Submit'
                            )}
                        </button>
                    </form>
                </div>
            </AwardsShell>

            <VerifyMlbbModal
                isOpen={verifyOpen}
                onVerified={handleVerified}
                onCancel={() => {
                    setVerifyOpen(false);
                    setPendingSubmit(false);
                }}
            />

            <VoteSubmittedModal
                isOpen={submittedOpen}
                onYes={handleNominateAgain}
                onNo={handleDone}
            />
        </MainLayout>
    );
}
