<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Services\MLBBService;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Exception;

class MLBBVerificationController extends Controller
{
    /**
     * Trigger a verification code to the given MLBB role_id and zone_id.
     */
    public function sendCode(Request $request, MLBBService $mlbbService)
    {
        $request->merge([
            'role_id' => trim((string) $request->input('role_id', '')),
            'zone_id' => trim((string) $request->input('zone_id', '')),
        ]);

        $request->validate([
            'role_id' => 'required|string|max:50',
            'zone_id' => 'required|string|max:50',
        ]);

        if (session('mlbb_bypass', false)) {
            return response()->json([
                'success' => true,
                'message' => 'Bypass active: Verification code sent successfully (Mocked).',
            ]);
        }

        // Enforce strict unique constraint: one MLBB account per user
        if (User::where('ml_id', $request->role_id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'This Mobile Legends account is already registered.',
            ], 422);
        }

        // Throttling: 60-second limit per IP/MLBB ID
        $key = 'send-vc:' . $request->ip() . ':' . $request->role_id;
        if (RateLimiter::tooManyAttempts($key, 1)) {
            $seconds = RateLimiter::availableIn($key);
            return response()->json([
                'success' => false,
                'message' => "Please wait {$seconds} seconds before requesting another code.",
            ], 429);
        }

        try {
            $allowLocalShortcut = app()->environment('local') && $request->role_id === '0011';
            if (!$allowLocalShortcut) {
                $mlbbService->sendVerificationCode($request->role_id, $request->zone_id);
            }

            // Record hit with 60-second decay rate
            RateLimiter::hit($key, 60);

            return response()->json([
                'success' => true,
                'message' => 'Verification code sent to your in-game mailbox.',
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Verify the code, log in to Open MLBB API, retrieve user profile, and return.
     */
    public function verifyCode(Request $request, MLBBService $mlbbService)
    {
        $request->merge([
            'role_id' => trim((string) $request->input('role_id', '')),
            'zone_id' => trim((string) $request->input('zone_id', '')),
            'ml_vc' => trim((string) $request->input('ml_vc', '')),
        ]);

        $request->validate([
            'role_id' => 'required|string|max:50',
            'zone_id' => 'required|string|max:50',
            'ml_vc' => 'required|string|max:32',
        ]);

        if (session('mlbb_bypass', false)) {
            $mockIgn = $request->role_id === '0011' ? 'BypassedPlayer' : 'Player_' . $request->role_id;
            session([
                'verified_mlbb_profile' => [
                    'ml_id' => $request->role_id,
                    'ml_server' => $request->zone_id,
                    'ml_ign' => $mockIgn,
                    'ml_avatar' => '1',
                    'ml_level' => 30,
                    'ml_rank' => 'Mythic',
                    'ml_rank_level' => 27,
                ]
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Bypass active: Verification successful.',
                'profile' => [
                    'ign' => $mockIgn,
                    'avatar' => '1',
                    'level' => 30,
                    'rank' => 'Mythic',
                    'rank_level' => 27,
                ],
            ]);
        }

        // Re-verify strict unique constraint
        if (User::where('ml_id', $request->role_id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'This Mobile Legends account is already registered.',
            ], 422);
        }

        try {
            if (app()->environment('local') && $request->ml_vc === '0011') {
                $profile = [
                    'name' => 'BypassedPlayer',
                    'avatar' => '1',
                    'level' => 30,
                    'rank' => 'Mythic',
                    'rank_level' => 27,
                ];
            } else {
                // Verify code and get JWT
                $jwt = $mlbbService->verifyAndLogin($request->role_id, $request->zone_id, $request->ml_vc);

                // Get profile details
                $profile = $mlbbService->getProfile($jwt);
            }

            if (!is_array($profile)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Mobile Legends did not return profile data. Please try again.',
                ], 422);
            }

            $level = isset($profile['level']) && is_numeric($profile['level']) ? (int) $profile['level'] : null;
            $rankLevel = isset($profile['rank_level']) && is_numeric($profile['rank_level']) ? (int) $profile['rank_level'] : null;

            $rankName = trim((string) ($profile['rank'] ?? ''));
            if ($rankName === '' && $rankLevel !== null) {
                $rankName = $mlbbService->resolveRankName($rankLevel);
            }

            $rawAvatar = $mlbbService->extractAvatar($profile);
            $cachedAvatar = $mlbbService->cacheAvatarLocally($rawAvatar, (string) $request->role_id);

            // Save verified profile in session
            session([
                'verified_mlbb_profile' => [
                    'ml_id' => $request->role_id,
                    'ml_server' => $request->zone_id,
                    'ml_ign' => (string) ($profile['name'] ?? ''),
                    'ml_avatar' => $cachedAvatar,
                    'ml_level' => $level,
                    'ml_rank' => $rankName,
                    'ml_rank_level' => $rankLevel,
                ]
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Verification successful.',
                'profile' => [
                    'ign' => (string) ($profile['name'] ?? ''),
                    'avatar' => $cachedAvatar ?? '',
                    'level' => $level,
                    'rank' => $rankName,
                    'rank_level' => $rankLevel,
                ],
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }
}
