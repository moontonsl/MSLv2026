<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\MLBBService;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class RegisteredUserController extends Controller
{
    /**
     * Redirect legacy /Register URL to Login (which opens the College/SHS registration chooser).
     */
    public function create(): RedirectResponse
    {
        return redirect()->route('login');
    }

    /**
     * Normalize Philippine mobile numbers (supports 09..., 9..., and +639...).
     */
    private function normalizePhone(?string $raw): string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw) ?? '';
        if (strlen($digits) === 12 && str_starts_with($digits, '639')) {
            return '0' . substr($digits, 2);
        }
        if (strlen($digits) === 10 && str_starts_with($digits, '9')) {
            return '0' . $digits;
        }
        return $digits;
    }

    /**
     * Normalize Facebook profile URL by auto-prepending https:// when scheme is omitted.
     */
    private function normalizeFacebookLink(?string $raw): string
    {
        $trimmed = trim((string) $raw);
        if ($trimmed !== '' && !preg_match('/^https?:\/\//i', $trimmed)) {
            return 'https://' . ltrim($trimmed, '/');
        }
        return $trimmed;
    }

    /**
     * Normalize region code so manual entries align with institutions & Regional Admins.
     */
    private function normalizeRegion(?string $raw): string
    {
        $trimmed = trim((string) $raw);
        if (strcasecmp($trimmed, 'Region XIII') === 0 || strcasecmp($trimmed, 'Region XIII (Caraga)') === 0) {
            return 'CARAGA';
        }
        return $trimmed;
    }

    /**
     * Strictly parse a birthday string in Y-m-d or m/d/Y format (rejecting rollover dates like 02/31/2004).
     */
    private function parseStrictBirthday(?string $raw): ?Carbon
    {
        $value = trim((string) $raw);
        if ($value === '') {
            return null;
        }

        foreach (['Y-m-d', 'm/d/Y'] as $format) {
            try {
                $parsed = Carbon::createFromFormat('!' . $format, $value);
                if ($parsed && $parsed->format($format) === $value) {
                    return $parsed;
                }
            } catch (\Throwable $e) {
                // try next format
            }
        }

        return null;
    }

    /**
     * Handle incoming multi-step student registration (College / SHS).
     */
    public function registerStudent(Request $request)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', ''))),
            'gender' => strtolower(trim((string) $request->input('gender', ''))),
            'contactNo' => $this->normalizePhone($request->input('contactNo')),
            'facebookLink' => $this->normalizeFacebookLink($request->input('facebookLink')),
            'region' => $this->normalizeRegion($request->input('region')),
            'userId' => trim((string) $request->input('userId', '')),
            'serverId' => trim((string) $request->input('serverId', '')),
            'username' => trim((string) $request->input('username', '')),
            'captcha' => trim((string) $request->input('captcha', '')),
            'referralCode' => trim((string) $request->input('referralCode', '')) ?: null,
        ]);

        $request->validate([
            // Step 1: Personal Details
            'firstName' => ['required', 'string', 'max:255'],
            'lastName' => ['required', 'string', 'max:255'],
            'suffix' => ['nullable', 'string', 'max:50'],
            'gender' => ['required', 'string', 'in:male,female,other'],
            'birthday' => ['required', 'string'],
            'age' => ['required', 'integer', 'min:13', 'max:120'],
            'contactNo' => ['required', 'string', 'regex:/^09\d{9}$/'],
            'facebookLink' => ['required', 'url', 'max:255', 'regex:/^https?:\/\/(www\.|m\.)?(facebook\.com|fb\.com)\/\S+/i'],
            'referralCode' => ['nullable', 'string', 'max:100'],

            // Step 2: Education Details
            'yearLevel' => ['required', 'string', 'max:255'],
            'university' => ['required', 'string', 'max:255'],
            'island' => ['required', 'string', 'max:255'],
            'region' => ['required', 'string', 'max:255'],
            'studentId' => ['required', 'string', 'max:255'],
            'course' => ['required', 'string', 'max:255'],
            'proofOfEnrollment' => ['required', 'file', 'mimes:jpeg,jpg,png,pdf', 'max:5120'],

            // Step 3: MLBB Details
            'userId' => ['required', 'string', 'max:50'],
            'serverId' => ['required', 'string', 'max:50'],
            'ign' => ['required', 'string', 'max:255'],
            'rank' => ['required', 'string', 'max:100'],
            'inGameRole' => ['required', 'string', 'max:100'],
            'squadName' => ['nullable', 'string', 'max:255'],
            'squadAbbreviation' => ['nullable', 'string', 'max:50'],
            'avatar' => ['nullable', 'string', 'max:2048'],
            'level' => ['nullable', 'integer'],
            'rankLevel' => ['nullable', 'integer'],

            // Step 4: Account Credentials
            'username' => ['required', 'string', 'min:5', 'max:12', 'regex:/^[A-Za-z0-9]+$/', 'unique:users,username'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:6', 'max:16'],
            'captcha' => ['required', 'string'],
            'division' => ['required', 'string', 'in:college,shs'],
            'termsAccepted' => ['required', 'accepted'],
        ]);

        // Strict Birthday validation (prevent rollover / 1970-01-01 / underage)
        $parsedBirthday = $this->parseStrictBirthday($request->birthday);
        if (!$parsedBirthday || $parsedBirthday->isFuture()) {
            throw ValidationException::withMessages([
                'birthday' => 'Please enter a valid birth date.',
            ]);
        }

        $computedAge = $parsedBirthday->age;
        if ($computedAge < 13 || $computedAge > 120) {
            throw ValidationException::withMessages([
                'birthday' => 'You must be at least 13 years old to register.',
            ]);
        }

        // Case-insensitive duplicate guards (covers legacy accounts with mixed case)
        if (User::whereRaw('LOWER(email) = ?', [$request->email])->exists()) {
            throw ValidationException::withMessages([
                'email' => 'This email address is already registered.',
            ]);
        }

        if (User::whereRaw('LOWER(username) = ?', [strtolower($request->username)])->exists()) {
            throw ValidationException::withMessages([
                'username' => 'This username is already taken.',
            ]);
        }

        // MLBB Duplicate Check
        if (User::where('ml_id', $request->userId)->exists()) {
            throw ValidationException::withMessages([
                'userId' => 'This MLBB Account ID is already registered to another user.',
            ]);
        }

        // Email Verification Check
        $verificationEnabled = filter_var(
            config('auth.email_verification_enabled', env('MAIL_VERIFICATION_ENABLED', env('ENABLE_EMAIL_VERIFICATION', true))),
            FILTER_VALIDATE_BOOLEAN
        );

        $verifiedEmail = strtolower((string) session('email_verification_verified_email', ''));
        $isEmailVerified = (bool) session('email_verification_verified', false);
        $sessionEmailCode = (string) session('email_verification_code', '');
        $sessionEmailAddress = strtolower((string) session('email_verification_email', ''));
        $isBypass = (bool) session('mlbb_bypass', false) || !$verificationEnabled;

        if (!$isBypass) {
            $localShortcut = app()->environment('local') && in_array($request->captcha, ['000011', '123456'], true);
            $emailMatched = ($isEmailVerified && $verifiedEmail === $request->email)
                || ($sessionEmailCode !== '' && hash_equals($sessionEmailCode, (string) $request->captcha) && $sessionEmailAddress === $request->email && (!session('email_verification_expires_at') || now()->lessThanOrEqualTo(session('email_verification_expires_at'))))
                || $localShortcut;

            if (!$emailMatched) {
                throw ValidationException::withMessages([
                    'captcha' => 'Please verify your email address with the code sent.',
                ]);
            }
        }

        // MLBB Session Profile Check
        $mlbbProfile = session('verified_mlbb_profile', []);
        if (!$isBypass && (empty($mlbbProfile) || (string) ($mlbbProfile['ml_id'] ?? '') !== $request->userId)) {
            throw ValidationException::withMessages([
                'userId' => 'Please verify your MLBB account via OTP first.',
            ]);
        }

        $proofPath = null;
        try {
            return DB::transaction(function () use ($request, $mlbbProfile, $parsedBirthday, $computedAge, &$proofPath) {
                // Upload Proof of Enrollment
                if ($request->hasFile('proofOfEnrollment')) {
                    $file = $request->file('proofOfEnrollment');
                    $destinationPath = public_path('uploads/proofs');
                    File::ensureDirectoryExists($destinationPath);
                    $filename = Str::uuid() . '.' . strtolower($file->getClientOriginalExtension());
                    $file->move($destinationPath, $filename);
                    $proofPath = '/uploads/proofs/' . $filename;
                }

                $mlbbService = app(MLBBService::class);
                $rawAvatar = $request->avatar ?: ($mlbbProfile['ml_avatar'] ?? null);
                $avatar = $mlbbService->cacheAvatarLocally($rawAvatar, (string) $request->userId);

                $rawLevel = $request->input('level');
                if ($rawLevel === null || $rawLevel === '') {
                    $rawLevel = $mlbbProfile['ml_level'] ?? null;
                }
                $level = is_numeric($rawLevel) ? (int) $rawLevel : null;

                $rawRankLevel = $request->input('rankLevel');
                if ($rawRankLevel === null || $rawRankLevel === '') {
                    $rawRankLevel = $mlbbProfile['ml_rank_level'] ?? null;
                }
                $rankLevel = is_numeric($rawRankLevel) ? (int) $rawRankLevel : null;

                $rankName = trim((string) $request->rank);
                if ($rankName === '' && $rankLevel !== null) {
                    $rankName = $mlbbService->resolveRankName($rankLevel);
                }

                $user = User::create([
                    'name' => trim($request->firstName . ' ' . $request->lastName),
                    'first_name' => $request->firstName,
                    'surname' => $request->lastName,
                    'suffix' => ($request->suffix && $request->suffix !== 'N/A') ? $request->suffix : null,
                    'birthday' => $parsedBirthday->format('Y-m-d'),
                    'age' => $computedAge,
                    'gender' => $request->gender,
                    'contact_number' => $request->contactNo,
                    'facebook_link' => $request->facebookLink,
                    'referral_code' => $request->referralCode,
                    'year_level' => $request->yearLevel,
                    'university' => $request->university,
                    'island' => $request->island,
                    'region' => $request->region,
                    'studentId' => $request->studentId,
                    'course' => $request->course,
                    'proofOfEnrollment' => $proofPath,
                    'ml_id' => $request->userId,
                    'ml_server' => $request->serverId,
                    'ml_ign' => $request->ign,
                    'ml_avatar' => $avatar,
                    'ml_level' => $level,
                    'ml_rank' => $rankName,
                    'ml_rank_level' => $rankLevel,
                    'is_mlbb_verified' => true,
                    'squadName' => $request->squadName,
                    'squadAbbreviation' => $request->squadAbbreviation,
                    'inGameRole' => $request->inGameRole,
                    'username' => $request->username,
                    'email' => $request->email,
                    'password' => Hash::make($request->password),
                    'user_type' => 'Student',
                    'division' => strtolower($request->division),
                    'status' => 'pending',
                ]);

                // Clear temporary session tokens
                session()->forget([
                    'verified_mlbb_profile',
                    'email_verification_code',
                    'email_verification_email',
                    'email_verification_expires_at',
                    'email_verification_verified',
                    'email_verification_verified_email',
                ]);

                return response()->json([
                    'success' => true,
                    'message' => 'Account created successfully.',
                    'user_id' => $user->id,
                ]);
            });
        } catch (\Throwable $e) {
            if ($proofPath && File::exists(public_path(ltrim($proofPath, '/')))) {
                File::delete(public_path(ltrim($proofPath, '/')));
            }
            throw $e;
        }
    }

    /**
     * Resubmit a rejected student profile for admin review.
     */
    public function reapply(Request $request): RedirectResponse
    {
        $user = Auth::user();

        if (!$user || $user->status !== 'rejected') {
            abort(403, 'Only rejected student accounts may reapply.');
        }

        $request->merge([
            'gender' => strtolower(trim((string) $request->input('gender', ''))),
            'contactNo' => $this->normalizePhone($request->input('contactNo')),
            'facebookLink' => $this->normalizeFacebookLink($request->input('facebookLink')),
            'region' => $this->normalizeRegion($request->input('region')),
        ]);

        $request->validate([
            'firstName' => 'required|string|max:255',
            'lastName' => 'required|string|max:255',
            'suffix' => 'nullable|string|max:50',
            'gender' => 'required|string|in:male,female,other',
            'birthday' => 'required|string',
            'age' => 'required|integer|min:13|max:120',
            'contactNo' => ['required', 'string', 'regex:/^09\d{9}$/'],
            'facebookLink' => ['required', 'url', 'max:255'],
            'yearLevel' => 'required|string|max:255',
            'university' => 'required|string|max:255',
            'island' => 'required|string|max:255',
            'region' => 'required|string|max:255',
            'studentId' => 'required|string|max:255',
            'course' => 'required|string|max:255',
            'proofOfEnrollment' => 'nullable|file|mimes:jpeg,jpg,png,pdf|max:5120',
        ]);

        $parsedBirthday = $this->parseStrictBirthday($request->birthday);
        if (!$parsedBirthday || $parsedBirthday->isFuture() || $parsedBirthday->age < 13) {
            throw ValidationException::withMessages([
                'birthday' => 'Please enter a valid birth date (must be at least 13 years old).',
            ]);
        }

        $checklist = $user->rejection_checklist ?? [];
        if (($checklist['invalid_document'] ?? false) && !$request->hasFile('proofOfEnrollment')) {
            throw ValidationException::withMessages([
                'proofOfEnrollment' => 'Please upload a corrected proof of enrollment document.',
            ]);
        }

        $oldProofPath = $user->proofOfEnrollment;
        $newProofPath = null;

        try {
            if ($request->hasFile('proofOfEnrollment')) {
                $file = $request->file('proofOfEnrollment');
                $destinationPath = public_path('uploads/proofs');
                File::ensureDirectoryExists($destinationPath);
                $filename = Str::uuid() . '.' . strtolower($file->getClientOriginalExtension());
                $file->move($destinationPath, $filename);
                $newProofPath = '/uploads/proofs/' . $filename;
                $user->proofOfEnrollment = $newProofPath;
            }

            $user->name = trim($request->firstName . ' ' . $request->lastName);
            $user->first_name = $request->firstName;
            $user->surname = $request->lastName;
            $user->suffix = ($request->suffix && $request->suffix !== 'N/A') ? $request->suffix : null;
            $user->gender = $request->gender;
            $user->birthday = $parsedBirthday->format('Y-m-d');
            $user->age = $parsedBirthday->age;
            $user->contact_number = $request->contactNo;
            $user->facebook_link = $request->facebookLink;
            $user->year_level = $request->yearLevel;
            $user->university = $request->university;
            $user->island = $request->island;
            $user->region = $request->region;
            $user->studentId = $request->studentId;
            $user->course = $request->course;
            $user->user_type = 'Student';
            $user->status = 'pending-review';
            $user->rejection_reason = null;
            $user->rejection_checklist = null;
            $user->renewal_requested_at ??= now();
            $user->renewal_submitted_at = now();
            $user->save();

            if ($newProofPath && $oldProofPath && $oldProofPath !== $newProofPath) {
                $oldAbsolutePath = public_path(ltrim($oldProofPath, '/'));
                if (File::exists($oldAbsolutePath)) {
                    File::delete($oldAbsolutePath);
                }
            }
        } catch (\Throwable $exception) {
            if ($newProofPath) {
                $newAbsolutePath = public_path(ltrim($newProofPath, '/'));
                if (File::exists($newAbsolutePath)) {
                    File::delete($newAbsolutePath);
                }
            }

            throw $exception;
        }

        return redirect()->route('student.portal')->with('status', 'Your application was resubmitted for review.');
    }
}
