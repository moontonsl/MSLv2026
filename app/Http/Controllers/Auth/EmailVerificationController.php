<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Mail\RegistrationVerificationMail;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Log;
use Exception;

class EmailVerificationController extends Controller
{
    /**
     * Send a verification code to the given email address.
     */
    public function sendCode(Request $request)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', ''))),
        ]);

        $request->validate([
            'email' => 'required|string|lowercase|email|max:255',
        ]);

        $verificationEnabled = filter_var(
            config('auth.email_verification_enabled', env('MAIL_VERIFICATION_ENABLED', env('ENABLE_EMAIL_VERIFICATION', true))),
            FILTER_VALIDATE_BOOLEAN
        );

        $email = $request->email;

        // Strict unique constraint (case-insensitive): check if the email is already registered
        if (User::whereRaw('LOWER(email) = ?', [$email])->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'This email address is already registered.',
            ], 422);
        }

        if (!$verificationEnabled || session('mlbb_bypass', false)) {
            session([
                'email_verification_code' => '123456',
                'email_verification_email' => $email,
                'email_verification_expires_at' => now()->addMinutes(60),
                'email_verification_verified' => true,
                'email_verification_verified_email' => $email,
            ]);
            return response()->json([
                'success' => true,
                'bypassed' => true,
                'mock_code' => '123456',
                'message' => 'Email verification is currently OFF. (Bypass code 123456 auto-applied).',
            ]);
        }

        // Hourly limit: max 5 requests per email within 1 hour
        $hourlyKey = 'send-email-vc-hourly:' . $email;
        if (RateLimiter::tooManyAttempts($hourlyKey, 5)) {
            $seconds = RateLimiter::availableIn($hourlyKey);
            $minutes = ceil($seconds / 60);
            return response()->json([
                'success' => false,
                'message' => "Too many verification requests. Please try again in {$minutes} minutes.",
            ], 429);
        }

        // Throttling: 60-second limit per IP/email
        $key = 'send-email-vc:' . $request->ip() . ':' . $email;
        if (RateLimiter::tooManyAttempts($key, 1)) {
            $seconds = RateLimiter::availableIn($key);
            return response()->json([
                'success' => false,
                'message' => "Please wait {$seconds} seconds before requesting another code.",
            ], 429);
        }

        try {
            // Generate random 6-digit verification code
            $code = strval(random_int(100000, 999999));

            // Store in session
            session([
                'email_verification_code' => $code,
                'email_verification_email' => $email,
                'email_verification_expires_at' => now()->addMinutes(10),
                'email_verification_verified' => false,
                'email_verification_verified_email' => null,
            ]);

            // Send verification email (only allow "bypass" email shortcut in local env)
            if (!(app()->environment('local') && str_contains($email, 'bypass'))) {
                Mail::to($email)->send(new RegistrationVerificationMail($code));
            }

            // Record hit with 60-second decay rate
            RateLimiter::hit($key, 60);

            // Record hit for hourly rate limiter
            RateLimiter::hit($hourlyKey, 3600);

            return response()->json([
                'success' => true,
                'message' => 'Verification code sent to your email.',
            ]);
        } catch (Exception $e) {
            Log::error('SMTP Email sending exception: ' . $e->getMessage(), [
                'exception' => $e,
                'email' => $email
            ]);

            if (app()->environment('local')) {
                return response()->json([
                    'success' => true,
                    'message' => 'Local bypass active: Email send failed but allowed to proceed. Use code 000011.',
                ]);
            }

            return response()->json([
                'success' => false,
                'message' => 'Failed to send email. Please try again later.',
            ], 422);
        }
    }

    /**
     * Verify the verification code sent to the email address.
     */
    public function verifyCode(Request $request)
    {
        $request->merge([
            'email' => strtolower(trim((string) $request->input('email', ''))),
            'code' => trim((string) $request->input('code', '')),
        ]);

        $request->validate([
            'email' => 'required|string|lowercase|email|max:255',
            'code' => 'required|string|size:6',
        ]);

        $verificationEnabled = filter_var(
            config('auth.email_verification_enabled', env('MAIL_VERIFICATION_ENABLED', env('ENABLE_EMAIL_VERIFICATION', true))),
            FILTER_VALIDATE_BOOLEAN
        );

        $email = $request->email;
        $code = $request->code;

        if (!$verificationEnabled || session('mlbb_bypass', false)) {
            session([
                'email_verification_verified' => true,
                'email_verification_verified_email' => $email,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Bypass active: Email verified successfully.',
            ]);
        }

        if (app()->environment('local') && ($code === '000011' || $code === '123456')) {
            session([
                'email_verification_verified' => true,
                'email_verification_verified_email' => $email,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Email address verified successfully.',
            ]);
        }

        $storedCode = session('email_verification_code');
        $storedEmail = strtolower((string) session('email_verification_email', ''));
        $storedExpiry = session('email_verification_expires_at');

        if (
            !$storedCode ||
            $storedEmail === '' ||
            !$storedExpiry ||
            $storedEmail !== $email ||
            !hash_equals((string) $storedCode, $code) ||
            now()->greaterThan($storedExpiry)
        ) {
            return response()->json([
                'success' => false,
                'message' => 'The verification code is incorrect or has expired.',
            ], 422);
        }

        // Store verification status in session
        session([
            'email_verification_verified' => true,
            'email_verification_verified_email' => $email,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Email address verified successfully.',
        ]);
    }
}
