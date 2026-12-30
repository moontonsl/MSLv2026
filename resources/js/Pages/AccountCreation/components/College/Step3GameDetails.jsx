import React from 'react';
import axios from 'axios';
import { usePage } from '@inertiajs/react';
import styles from '../../register.module.scss';
import { ChevronDown, Search, X, Gamepad2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { mlbbRanks, mlbbRoles, mlbbVerificationSample } from '../../data/mlbbOptions';

const Step3GameDetails = React.forwardRef(function Step3GameDetails(
    {
        data,
        handleInputChange,
        step3ValidationTrigger,
        onCancelVerification,
    },
    ref
) {
    const rankDropdownRef = React.useRef(null);
    const roleDropdownRef = React.useRef(null);
    const previousValidationTriggerRef = React.useRef(step3ValidationTrigger);

    const [errors, setErrors] = React.useState({});
    const [rankOpen, setRankOpen] = React.useState(false);
    const [roleOpen, setRoleOpen] = React.useState(false);
    const [rankSearch, setRankSearch] = React.useState('');
    const [roleSearch, setRoleSearch] = React.useState('');
    const [showVerificationModal, setShowVerificationModal] = React.useState(!data.userId || !data.ign);
    const { props } = usePage();
    const mlbbBypass = props.mlbb_bypass;

    // Real verification states
    const [verificationStep, setVerificationStep] = React.useState(1); // 1 = input details, 2 = verify code
    const [mlId, setMlId] = React.useState('');
    const [mlServer, setMlServer] = React.useState('');
    const [otp, setOtp] = React.useState('');
    const [verificationLoading, setVerificationLoading] = React.useState(false);
    const [verificationError, setVerificationError] = React.useState('');
    const [cooldown, setCooldown] = React.useState(0);

    React.useEffect(() => {
        if (cooldown > 0) {
            const timer = setTimeout(() => setCooldown(cooldown - 1), 1000);
            return () => clearTimeout(timer);
        }
    }, [cooldown]);

    const requiredFields = ['userId', 'serverId', 'ign', 'rank', 'inGameRole'];

    const setFieldError = (name, error) => {
        setErrors((prev) => ({
            ...prev,
            [name]: error,
        }));
    };

    const clearFieldError = (name) => {
        setFieldError(name, '');
    };

    const getFieldClassName = (name, extraClasses = '') => {
        return [
            styles['input-field-register'],
            'w-full p-3 rounded-lg border transition-all outline-none',
            errors[name]
                ? 'border-red-500 focus:border-red-500 focus:ring-1 focus:ring-red-500'
                : 'border-gray-600 focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400',
            extraClasses,
        ]
            .filter(Boolean)
            .join(' ');
    };

    const getFieldStyle = (name) => {
        if (errors[name]) {
            return {
                borderColor: '#ef4444',
                boxShadow: '0 0 0 1px #ef4444',
            };
        }

        return {};
    };

    const renderFieldError = (name) =>
        errors[name] ? <p className="mt-1 text-sm text-red-400">{errors[name]}</p> : null;

    const validateField = (name, value, label) => {
        if (!value || !value.toString().trim()) {
            setFieldError(name, `${label} is required.`);
            return false;
        }

        clearFieldError(name);
        return true;
    };

    const validateStep3 = () => {
        const results = requiredFields.map((field) => {
            const labels = {
                userId: 'MLBB User ID',
                serverId: 'MLBB Server',
                ign: 'In-Game Name',
                rank: 'Current Rank',
                inGameRole: 'MLBB Role',
            };

            return validateField(field, data[field], labels[field]);
        });

        return results.every(Boolean);
    };

    const filteredRanks = mlbbRanks.filter((rank) => {
        const query = rankSearch.toLowerCase().trim();
        return !query || rank.toLowerCase().includes(query);
    });

    const filteredRoles = mlbbRoles.filter((role) => {
        const query = roleSearch.toLowerCase().trim();
        return !query || role.toLowerCase().includes(query);
    });

    const handleSelect = (name, value, closeDropdown, clearSearch) => {
        handleInputChange({ target: { name, value } });
        clearFieldError(name);
        closeDropdown(false);
        clearSearch('');
    };

    const handleOutsideClick = React.useCallback((event) => {
        if (rankDropdownRef.current && !rankDropdownRef.current.contains(event.target)) {
            setRankOpen(false);
        }

        if (roleDropdownRef.current && !roleDropdownRef.current.contains(event.target)) {
            setRoleOpen(false);
        }
    }, []);

    React.useEffect(() => {
        document.addEventListener('mousedown', handleOutsideClick);
        return () => document.removeEventListener('mousedown', handleOutsideClick);
    }, [handleOutsideClick]);

    React.useEffect(() => {
        if (previousValidationTriggerRef.current === step3ValidationTrigger) {
            return;
        }

        previousValidationTriggerRef.current = step3ValidationTrigger;

        if (!step3ValidationTrigger) {
            return;
        }

        validateStep3();
    }, [step3ValidationTrigger]);

    React.useImperativeHandle(ref, () => ({
        validateStep3,
    }));

    const renderDropdown = (
        label,
        value,
        placeholder,
        open,
        setOpen,
        ref,
        errorName,
        searchValue,
        setSearchValue,
        items,
        onSelect,
        searchPlaceholder
    ) => (
        <div className="relative" ref={ref}>
            <label className={`${styles['label-register']} block mb-1`}>
                {label} <span className={styles.required}>*</span>
            </label>

            <button
                type="button"
                onClick={() => setOpen((prev) => !prev)}
                className={getFieldClassName(errorName, 'flex items-center justify-between text-left')}
                style={getFieldStyle(errorName)}
            >
                <span className={`${value ? 'text-white' : 'text-gray-500'} truncate`}>
                    {value || placeholder}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-gray-400" />
            </button>

            {errors[errorName] && (
                <div className="absolute right-10 top-[45px] flex h-5 w-5 items-center justify-center rounded-full border border-red-500 text-xs font-bold text-red-500 pointer-events-none">
                    !
                </div>
            )}

            {open && (
                <div className="absolute z-30 mt-2 w-full rounded-xl border border-white/10 bg-[#111111] shadow-2xl overflow-hidden">
                    <div className="p-3 border-b border-white/10">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                            <input
                                type="text"
                                value={searchValue}
                                onChange={(e) => setSearchValue(e.target.value)}
                                placeholder={searchPlaceholder}
                                className={getFieldClassName(errorName, 'pl-10')}
                            />
                        </div>
                    </div>
                    <div className="max-h-56 overflow-y-auto">
                        {items.length ? (
                            items.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => onSelect(item)}
                                    className="w-full px-4 py-3 text-left text-sm text-white hover:bg-yellow-500/10 hover:text-yellow-300 transition"
                                >
                                    {item}
                                </button>
                            ))
                        ) : (
                            <div className="px-4 py-3 text-sm text-gray-400">No results found.</div>
                        )}
                    </div>
                </div>
            )}

            {renderFieldError(errorName)}
        </div>
    );

    const handleVerificationContinue = () => {
        const randomBypassId = String(Math.floor(100000000 + Math.random() * 899999999));
        handleInputChange({ target: { name: 'userId', value: randomBypassId } });
        handleInputChange({ target: { name: 'serverId', value: mlbbVerificationSample.serverId } });
        handleInputChange({ target: { name: 'ign', value: mlbbVerificationSample.ign } });
        handleInputChange({ target: { name: 'rank', value: mlbbVerificationSample.rank || 'Mythic' } });
        handleInputChange({ target: { name: 'level', value: 30 } });
        handleInputChange({ target: { name: 'rankLevel', value: 27 } });
        clearFieldError('userId');
        clearFieldError('serverId');
        clearFieldError('ign');
        setShowVerificationModal(false);
    };

    const handleSendCode = async (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const trimmedId = mlId.trim();
        const trimmedServer = mlServer.trim();
        if (!trimmedId || !trimmedServer) {
            setVerificationError('Please enter both User ID and Server ID.');
            return;
        }

        setMlId(trimmedId);
        setMlServer(trimmedServer);
        setVerificationLoading(true);
        setVerificationError('');
        try {
            const response = await axios.post(route('mlbb.send-vc'), {
                role_id: trimmedId,
                zone_id: trimmedServer,
            });
            if (response.data.success) {
                setVerificationStep(2);
                setCooldown(60);
            } else {
                setVerificationError(response.data.message || 'Failed to send verification code.');
            }
        } catch (err) {
            setVerificationError(err.response?.data?.message || 'Error sending verification code.');
        } finally {
            setVerificationLoading(false);
        }
    };

    const handleVerifyCode = async (e) => {
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        const trimmedId = mlId.trim();
        const trimmedServer = mlServer.trim();
        const trimmedOtp = otp.trim();
        if (!trimmedOtp) {
            setVerificationError('Please enter the verification code.');
            return;
        }

        setVerificationLoading(true);
        setVerificationError('');
        try {
            const response = await axios.post(route('mlbb.verify-vc'), {
                role_id: trimmedId,
                zone_id: trimmedServer,
                ml_vc: trimmedOtp,
            });
            if (response.data.success) {
                const profile = response.data.profile;
                handleInputChange({ target: { name: 'userId', value: trimmedId } });
                handleInputChange({ target: { name: 'serverId', value: trimmedServer } });
                handleInputChange({ target: { name: 'ign', value: profile.ign } });
                if (profile.rank) {
                    handleInputChange({ target: { name: 'rank', value: profile.rank } });
                }
                handleInputChange({ target: { name: 'avatar', value: profile.avatar || '' } });
                handleInputChange({ target: { name: 'level', value: profile.level ?? '' } });
                handleInputChange({ target: { name: 'rankLevel', value: profile.rank_level ?? '' } });
                clearFieldError('userId');
                clearFieldError('serverId');
                clearFieldError('ign');
                setShowVerificationModal(false);
            } else {
                setVerificationError(response.data.message || 'Invalid verification code.');
            }
        } catch (err) {
            setVerificationError(err.response?.data?.message || 'Error verifying code.');
        } finally {
            setVerificationLoading(false);
        }
    };

    const handleVerificationCancel = () => {
        setShowVerificationModal(false);
        if (onCancelVerification && (!data.userId || !data.ign)) {
            onCancelVerification();
        }
    };

    return (
        <div className="relative">
            <h1 className={`${styles['title-register']} text-2xl md:text-3xl mb-1`}>
                Account Creation
            </h1>

            <h2 className={`${styles['subtitle-register']} text-[0.5rem] leading-none md:text-sm text-white/60 md:text-white/70 mb-2 md:mb-1 tracking-[0.04em] md:tracking-[0.18em]`}>
                MLBB DETAILS
            </h2>

            {(() => {
                const filled = requiredFields.filter(
                    (field) => data[field] && data[field].toString().trim() !== ''
                ).length;
                const percent = 50 + Math.round((filled / requiredFields.length) * 25);

                return (
                    <div className="mb-3 text-center">
                        <div className="h-2 bg-gray-700 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-yellow-500 transition-all"
                                style={{ width: `${percent}%` }}
                            />
                        </div>
                        <p className="text-xs text-white/60 mt-4 mb-6 text-center">
                            STEP 3 of 4 - {percent}% OF THIS STEP COMPLETE
                        </p>
                    </div>
                );
            })()}

            {showVerificationModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm px-4">
                    <div className="w-full max-w-md bg-[#0b0b0b] border border-white/10 rounded-2xl p-6 relative shadow-2xl">
                        <button
                            type="button"
                            onClick={handleVerificationCancel}
                            className="absolute right-4 top-4 text-white/60 hover:text-white"
                        >
                            <X size={20} />
                        </button>

                        <div className="flex justify-center mb-4">
                            <div className="w-14 h-14 flex items-center justify-center rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-400 text-xl">
                                <Gamepad2 className="h-6 w-6" />
                            </div>
                        </div>

                        <div className="text-center mb-4">
                            <h3 className="text-xl font-semibold text-white">
                                Verify your MLBB Account
                            </h3>
                            <p className="text-sm text-white/60 mt-2">
                                Confirm your Mobile Legends account by sending a verification code to your in-game mailbox.
                            </p>
                        </div>

                        {/* BYPASS ACTIVE BANNER */}
                        {mlbbBypass ? (
                            <div className="mb-5 bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-xs text-amber-400 text-left flex items-start gap-2.5">
                                <AlertTriangle className="h-5 w-5 shrink-0 mt-0.5" />
                                <div>
                                    <span className="font-semibold block mb-0.5">Bypass Mode Active</span>
                                    You can skip the real verification code check. Clicking continue will auto-fill mock user credentials.
                                </div>
                            </div>
                        ) : null}

                        {verificationError && (
                            <div className="mb-4 bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-xs text-red-400 text-center">
                                {verificationError}
                            </div>
                        )}

                        {mlbbBypass ? (
                            /* BYPASS / MOCK ACTION */
                            <div className="flex flex-col gap-3">
                                <button
                                    type="button"
                                    onClick={handleVerificationContinue}
                                    className="w-full py-3 rounded-xl bg-yellow-500 text-black font-semibold hover:bg-yellow-400 transition"
                                >
                                    Continue (Bypass)
                                </button>
                                <button
                                    type="button"
                                    onClick={handleVerificationCancel}
                                    className="w-full py-3 rounded-xl border border-yellow-500 text-yellow-400 font-semibold hover:bg-yellow-500 hover:text-black transition"
                                >
                                    Cancel
                                </button>
                            </div>
                        ) : (
                            /* REAL FLOW / INTERACTIVE API ACTIONS */
                            <div className="space-y-4">
                                {verificationStep === 1 ? (
                                    <>
                                        <div className="space-y-3">
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                                                    MLBB User ID <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={mlId}
                                                    onChange={(e) => setMlId(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            handleSendCode(e);
                                                        }
                                                    }}
                                                    placeholder="e.g. 123456789"
                                                    className="w-full p-3 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-white transition-all text-sm"
                                                    required
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                                                    MLBB Server ID <span className="text-red-500">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={mlServer}
                                                    onChange={(e) => setMlServer(e.target.value)}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            handleSendCode(e);
                                                        }
                                                    }}
                                                    placeholder="e.g. 1234"
                                                    className="w-full p-3 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-white transition-all text-sm"
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={handleSendCode}
                                            disabled={verificationLoading}
                                            className="w-full py-3 mt-2 rounded-xl bg-yellow-500 text-black font-semibold hover:bg-yellow-400 transition disabled:opacity-50"
                                        >
                                            {verificationLoading ? "Sending..." : "Send Verification Code"}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <div className="space-y-3">
                                            <div className="bg-zinc-900 rounded-lg p-3 border border-zinc-800 text-xs text-gray-400 flex items-center justify-between">
                                                <span>Target ID: {mlId} ({mlServer})</span>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setVerificationStep(1);
                                                        setVerificationError('');
                                                    }}
                                                    className="text-yellow-500 hover:underline font-semibold"
                                                >
                                                    Change
                                                </button>
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                                                    Enter Verification Code <span className="text-red-500">*</span>
                                                </label>
                                                <div className="relative">
                                                    <input
                                                        type="text"
                                                        value={otp}
                                                        onChange={(e) => setOtp(e.target.value)}
                                                        onKeyDown={(e) => {
                                                            if (e.key === 'Enter') {
                                                                e.preventDefault();
                                                                e.stopPropagation();
                                                                handleVerifyCode(e);
                                                            }
                                                        }}
                                                        placeholder="Check in-game mail"
                                                        className="w-full p-3 rounded-lg bg-zinc-900 border border-zinc-800 focus:border-yellow-500 focus:ring-1 focus:ring-yellow-500 outline-none text-white transition-all text-sm text-center font-bold tracking-widest"
                                                        required
                                                    />
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-2 mt-2">
                                            <button
                                                type="button"
                                                onClick={handleVerifyCode}
                                                disabled={verificationLoading}
                                                className="w-full py-3 rounded-xl bg-yellow-500 text-black font-semibold hover:bg-yellow-400 transition disabled:opacity-50"
                                            >
                                                {verificationLoading ? "Verifying..." : "Verify Code"}
                                            </button>

                                            <button
                                                type="button"
                                                onClick={handleSendCode}
                                                disabled={verificationLoading || cooldown > 0}
                                                className="w-full py-2 text-xs font-medium text-gray-400 hover:text-white transition disabled:opacity-50"
                                            >
                                                {cooldown > 0 ? `Resend Code in ${cooldown}s` : "Resend Verification Code"}
                                            </button>
                                        </div>
                                    </>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Verification Status Banner */}
            {(!data.userId || !data.ign) ? (
                <div className="mb-4 p-4 rounded-xl border border-yellow-500/30 bg-yellow-500/10 flex flex-col md:flex-row items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <Gamepad2 className="h-6 w-6 text-yellow-400 shrink-0" />
                        <div>
                            <p className="text-sm font-semibold text-white">MLBB Account Verification Required</p>
                            <p className="text-xs text-white/60">Verify your Mobile Legends account to proceed.</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setVerificationStep(1);
                            setShowVerificationModal(true);
                        }}
                        className="px-4 py-2 rounded-lg bg-yellow-500 text-black font-semibold text-xs hover:bg-yellow-400 transition shrink-0"
                    >
                        Verify MLBB Account
                    </button>
                </div>
            ) : (
                <div className="mb-4 p-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                        <span>MLBB Account Verified: <strong className="text-white ml-1">{data.ign}</strong> ({data.userId})</span>
                    </div>
                    <button
                        type="button"
                        onClick={() => {
                            setVerificationStep(1);
                            setShowVerificationModal(true);
                        }}
                        className="text-xs text-yellow-400 hover:underline font-semibold"
                    >
                        Change Account
                    </button>
                </div>
            )}

            <div className="flex flex-row justify-between mb-4 gap-3 md:gap-4">
                <div className="w-[60%] md:w-1/2 min-w-0">
                    <label className={`${styles['label-register']} block mb-1`}>
                        MLBB User ID <span className={styles.required}>*</span>
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            name="userId"
                            value={data.userId}
                            readOnly
                            placeholder="Auto-confirmed"
                            className={getFieldClassName('userId', 'pr-10 bg-gray-800 cursor-not-allowed')}
                            style={getFieldStyle('userId')}
                        />
                        {errors.userId && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-red-500 text-xs font-bold text-red-500 pointer-events-none">
                                !
                            </div>
                        )}
                    </div>
                    {renderFieldError('userId')}
                </div>

                <div className="w-[40%] md:w-1/2 min-w-0">
                    <label className={`${styles['label-register']} block mb-1`}>
                        MLBB Server <span className={styles.required}>*</span>
                    </label>
                    <div className="relative">
                        <input
                            type="text"
                            name="serverId"
                            value={data.serverId}
                            readOnly
                            placeholder="Auto-confirmed"
                            className={getFieldClassName('serverId', 'pr-10 bg-gray-800 cursor-not-allowed')}
                            style={getFieldStyle('serverId')}
                        />
                        {errors.serverId && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-red-500 text-xs font-bold text-red-500 pointer-events-none">
                                !
                            </div>
                        )}
                    </div>
                    {renderFieldError('serverId')}
                </div>
            </div>

            <div className="mb-4">
                <label className={`${styles['label-register']} block mb-1`}>
                    In-Game Name <span className={styles.required}>*</span>
                </label>
                <div className="relative">
                    <input
                        type="text"
                        name="ign"
                        value={data.ign}
                        readOnly
                        placeholder="Auto-confirmed"
                        className={getFieldClassName('ign', 'pr-10 bg-gray-800 cursor-not-allowed')}
                        style={getFieldStyle('ign')}
                    />
                    {errors.ign && (
                        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex h-5 w-5 items-center justify-center rounded-full border border-red-500 text-xs font-bold text-red-500 pointer-events-none">
                            !
                        </div>
                    )}
                </div>
                {renderFieldError('ign')}
            </div>

            <div className="flex flex-col md:flex-row justify-between mb-4 gap-4">
                <div className="w-full relative">
                    {renderDropdown(
                        'Current Rank',
                        data.rank,
                        'Select rank',
                        rankOpen,
                        setRankOpen,
                        rankDropdownRef,
                        'rank',
                        rankSearch,
                        setRankSearch,
                        filteredRanks,
                        (value) => handleSelect('rank', value, setRankOpen, setRankSearch),
                        'Search rank...'
                    )}
                </div>

                <div className="w-full relative">
                    {renderDropdown(
                        'MLBB Role',
                        data.inGameRole,
                        'Select role',
                        roleOpen,
                        setRoleOpen,
                        roleDropdownRef,
                        'inGameRole',
                        roleSearch,
                        setRoleSearch,
                        filteredRoles,
                        (value) => handleSelect('inGameRole', value, setRoleOpen, setRoleSearch),
                        'Search role...'
                    )}
                </div>
            </div>

            <div className="flex flex-col md:flex-row justify-between mb-4 gap-4">
                <div className="w-full">
                    <label className={`${styles['label-register']} block mb-1`}>
                        MLBB Squad Name
                    </label>
                    <input
                        type="text"
                        name="squadName"
                        value={data.squadName}
                        onChange={handleInputChange}
                        placeholder="e.g. Katipunan"
                        className={getFieldClassName('squadName')}
                        style={getFieldStyle('squadName')}
                    />
                </div>

                <div className="w-full">
                    <label className={`${styles['label-register']} block mb-1`}>
                        MLBB Squad Name Abbreviation
                    </label>
                    <input
                        type="text"
                        name="squadAbbreviation"
                        value={data.squadAbbreviation}
                        onChange={handleInputChange}
                        placeholder="e.g. KKK"
                        className={getFieldClassName('squadAbbreviation')}
                        style={getFieldStyle('squadAbbreviation')}
                    />
                </div>
            </div>
        </div>
    );
});

export default Step3GameDetails;
