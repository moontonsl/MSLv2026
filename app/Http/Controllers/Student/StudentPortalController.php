<?php

namespace App\Http\Controllers\Student;

use App\Http\Controllers\Controller;
use App\Models\News;
use App\Models\User;
use App\Services\MLBBService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;
use Illuminate\Validation\Rule;

class StudentPortalController extends Controller
{
    /**
     * Helper check for authenticated portal profile access.
     */
    protected function checkStudentPrivilege()
    {
        $user = Auth::user();
        $allowedTypes = ['Student', 'Student Leader', 'SL', 'Regional Admin', 'Core Admin', 'Super Admin'];
        if (!$user || !in_array($user->user_type, $allowedTypes, true)) {
            abort(403, 'Unauthorized access.');
        }
    }

    /**
     * Display the student portal profile.
     */
    public function index(Request $request): Response
    {
        $this->checkStudentPrivilege();

        $user = Auth::user();
        $renewalRequirements = collect($user->renewal_requirements ?? [])
            ->mapWithKeys(fn (string $requirement) => [$requirement => 'needupdate'])
            ->all();

        $avatarUrl = $user->resolvedAvatarUrl();
        $mlbbService = app(MLBBService::class);
        $resolvedRank = $user->ml_rank
            ?: ($user->ml_rank_level ? $mlbbService->resolveRankName($user->ml_rank_level) : 'Unranked');
        $resolvedRankImage = $mlbbService->resolveRankImage($resolvedRank, $user->ml_rank_level);

        $liveAnnouncements = [];
        if (Schema::hasTable('msl_news_data')) {
            $liveAnnouncements = News::query()
                ->orderByDesc('news_published')
                ->orderByDesc('id')
                ->take(5)
                ->get()
                ->map(function (News $item) {
                    $img = null;
                    if (!empty($item->news_img1)) {
                        $img = (str_starts_with($item->news_img1, 'http://') || str_starts_with($item->news_img1, 'https://') || str_starts_with($item->news_img1, '/'))
                            ? $item->news_img1
                            : '/storage/news/' . rawurlencode($item->news_img1);
                    }

                    return [
                        'id' => $item->id,
                        'title' => $item->news_writer ?: 'MSL Philippines',
                        'headline' => $item->news_title,
                        'posted' => $item->news_published
                            ? 'Published ' . $item->news_published->format('M d, Y')
                            : 'Latest Announcement',
                        'body' => $item->news_subtitle ?: \Illuminate\Support\Str::limit(strip_tags((string) $item->news_content), 180),
                        'icon' => '/msl%20campus%20icon%20image.png',
                        'image' => $img,
                        'href' => '/News/' . ($item->news_canonical ?: $item->id),
                        'category' => $item->news_state ?: 'News',
                        'reactions' => [
                            ['id' => 'like', 'label' => 'Like', 'icon' => '/Buttons/Button%20-%20Like.png', 'count' => 0],
                            ['id' => 'heart', 'label' => 'Heart', 'icon' => '/Buttons/Button%20-%20Heart.png', 'count' => 0],
                            ['id' => 'react', 'label' => 'React', 'icon' => '/Buttons/Button%20-%20Haha.png', 'count' => 0],
                        ],
                    ];
                })
                ->values()
                ->all();
        }

        return Inertia::render('StudentProfile/Index', [
            'profile' => [
                'playerName' => $user->name,
                'playerUsername' => '@' . $user->username,
                'playerGender' => strtolower($user->gender ?: 'male'),
                'isVerified' => $user->status === 'active',
                'playerLevel' => $user->ml_level ? ('LVL ' . $user->ml_level) : 'LVL —',
                'featuredIcon' => $avatarUrl,
                'profileBackground' => $user->profile_background ?: '/profile-background.jpg',
                'schoolName' => $user->university ?: 'N/A',
                'yearLevel' => $user->year_level ?: 'N/A',
                'courseName' => $user->course ?: 'N/A',
                'editableProfile' => [
                    'contactNo' => $user->contact_number,
                    'facebookLink' => $user->facebook_link,
                    'email' => $user->email,
                    'squadAbbreviation' => $user->squadAbbreviation,
                ],
                'playerInformation' => [
                    'ign' => $user->ml_ign ?: 'N/A',
                    'uid' => $user->ml_id ?: 'N/A',
                    'server' => $user->ml_server ?: 'N/A',
                    'squad' => $user->squadName ?: 'N/A',
                    'role' => $user->inGameRole ?: 'N/A',
                    'mainHero' => $user->mainHero ?: null,
                    'rank' => $resolvedRank,
                    'rankLevel' => $user->ml_rank_level ?: null,
                    'rankImage' => $resolvedRankImage,
                ],
            ],
            'announcements' => $liveAnnouncements,
            'accountRenewal' => $renewalRequirements,
            'accountRenewalProfile' => [
                'fullName' => $user->name,
                'username' => $user->username,
                'email' => $user->email,
                'school' => $user->university,
                'ign' => $user->ml_ign,
            ],
            'renewalApprovalNotice' => (bool) ($user->renewal_approved_at && !$user->renewal_notice_dismissed_at),
        ]);
    }

    public function acknowledgeRenewalApproval(Request $request): RedirectResponse
    {
        $this->checkStudentPrivilege();

        $user = Auth::user();
        $user->renewal_notice_dismissed_at = now();
        $user->save();

        return redirect()->back();
    }

    /**
     * Update the student's profile information.
     */
    public function updateProfile(Request $request): RedirectResponse
    {
        $this->checkStudentPrivilege();
        $user = Auth::user();

        $request->validate([
            'yearLevel' => ['required', 'string', 'max:255'],
            'courseName' => ['required', 'string', 'max:255'],
            'contactNo' => ['required', 'string', 'regex:/^(?:0?9\d{9}|9\d{9})$/'],
            'facebookLink' => ['required', 'string', 'url', 'max:255'],
            'squad' => ['nullable', 'string', 'max:255'],
            'squadAbbreviation' => ['nullable', 'string', 'max:10'],
            'email' => [
                'required',
                'string',
                'lowercase',
                'email',
                'max:255',
                Rule::unique(User::class)->ignore($user->id),
            ],
        ]);

        // Handle email change verification check
        if ($request->email !== $user->email) {
            $verified = session('email_verification_verified');
            $verifiedEmail = session('email_verification_verified_email');

            if (!$verified || $verifiedEmail !== $request->email) {
                return back()->withErrors([
                    'email' => 'Please verify your new email address using the verification code before saving.'
                ]);
            }

            // Clear session verification after successful matching
            session()->forget(['email_verification_verified', 'email_verification_verified_email', 'email_verification_code', 'email_verification_email']);
            $user->email = $request->email;
        }

        // Update profile fields
        $user->year_level = $request->yearLevel;
        $user->course = $request->courseName;
        $user->contact_number = $request->contactNo;
        $user->facebook_link = $request->facebookLink;
        $user->squadName = $request->squad;
        $user->squadAbbreviation = $request->squadAbbreviation;

        // Save cover photo / background if supplied
        if ($request->filled('profileBackground')) {
            $user->profile_background = (string) $request->input('profileBackground');
        }

        $user->save();

        return redirect()->back()->with('status', 'Profile updated successfully.');
    }

    /**
     * Send an in-game MLBB verification code to sync the logged-in student's live MLBB avatar, level, rank, and IGN.
     */
    public function sendMlbbSyncCode(Request $request, MLBBService $mlbbService): JsonResponse
    {
        $this->checkStudentPrivilege();

        $user = Auth::user();
        $roleId = trim((string) ($request->input('role_id') ?: $user->ml_id));
        $zoneId = trim((string) ($request->input('zone_id') ?: $user->ml_server));

        if ($roleId === '' || $zoneId === '') {
            return response()->json([
                'success' => false,
                'message' => 'Missing MLBB User ID or Server ID on your account.',
            ], 422);
        }

        // Prevent hijacking another user's already-linked MLBB ID
        if ($roleId !== (string) $user->ml_id && User::where('ml_id', $roleId)->where('id', '!=', $user->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'This Mobile Legends ID is already linked to another MSL account.',
            ], 422);
        }

        if (session('mlbb_bypass', false) || $roleId === '0011') {
            return response()->json([
                'success' => true,
                'message' => 'Verification code sent to your in-game MLBB mailbox.',
            ]);
        }

        $key = 'portal-sync-vc:' . $user->id . ':' . $roleId;
        if (RateLimiter::tooManyAttempts($key, 1)) {
            $seconds = RateLimiter::availableIn($key);
            return response()->json([
                'success' => false,
                'message' => "Please wait {$seconds} seconds before requesting another code.",
            ], 429);
        }

        try {
            $mlbbService->sendVerificationCode($roleId, $zoneId);
            RateLimiter::hit($key, 60);

            return response()->json([
                'success' => true,
                'message' => 'Verification code sent to your in-game MLBB mailbox.',
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    /**
     * Verify OTP and sync the logged-in student's MLBB avatar, IGN, level, and rank from Moonton API.
     */
    public function syncMlbbProfile(Request $request, MLBBService $mlbbService): JsonResponse
    {
        $this->checkStudentPrivilege();

        $validated = $request->validate([
            'role_id' => ['nullable', 'string', 'max:64'],
            'zone_id' => ['nullable', 'string', 'max:32'],
            'ml_vc' => ['required', 'string', 'max:32'],
        ]);

        $user = Auth::user();
        $roleId = trim((string) (($validated['role_id'] ?? '') ?: $user->ml_id));
        $zoneId = trim((string) (($validated['zone_id'] ?? '') ?: $user->ml_server));

        if ($roleId === '' || $zoneId === '') {
            return response()->json([
                'success' => false,
                'message' => 'Missing MLBB User ID or Server ID.',
            ], 422);
        }

        if ($roleId !== (string) $user->ml_id && User::where('ml_id', $roleId)->where('id', '!=', $user->id)->exists()) {
            return response()->json([
                'success' => false,
                'message' => 'This Mobile Legends ID is already linked to another MSL account.',
            ], 422);
        }

        try {
            if (session('mlbb_bypass', false) || (app()->environment('local') && $validated['ml_vc'] === '0011')) {
                $profile = [
                    'name' => $user->ml_ign ?: 'Player_' . $roleId,
                    'avatar' => $user->ml_avatar ?: '1',
                    'level' => $user->ml_level ?: 30,
                    'rank' => $user->ml_rank ?: 'Mythic',
                    'rank_level' => $user->ml_rank_level ?: 27,
                ];
            } else {
                $jwt = $mlbbService->verifyAndLogin($roleId, $zoneId, $validated['ml_vc']);
                $profile = $mlbbService->getProfile($jwt);
            }

            if (!is_array($profile)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Mobile Legends did not return profile data. Please try again.',
                ], 422);
            }

            $rankName = $profile['rank'] ?? '';
            if (empty($rankName) && isset($profile['rank_level'])) {
                $rankName = $mlbbService->resolveRankName($profile['rank_level']);
            }

            $rawAvatar = $mlbbService->extractAvatar($profile);
            $cachedAvatar = $mlbbService->cacheAvatarLocally($rawAvatar, $roleId);

            $user->ml_id = $roleId;
            $user->ml_server = $zoneId;
            if (!empty($profile['name'])) {
                $user->ml_ign = (string) $profile['name'];
            }
            if (!empty($cachedAvatar)) {
                $user->ml_avatar = $cachedAvatar;
            }
            if (isset($profile['level']) && is_numeric($profile['level'])) {
                $user->ml_level = (int) $profile['level'];
            }
            if (!empty($rankName)) {
                $user->ml_rank = $rankName;
            }
            if (isset($profile['rank_level']) && is_numeric($profile['rank_level'])) {
                $user->ml_rank_level = (int) $profile['rank_level'];
            }
            $user->is_mlbb_verified = true;
            $user->save();

            return response()->json([
                'success' => true,
                'message' => !empty($cachedAvatar)
                    ? 'MLBB profile and avatar synced successfully!'
                    : 'MLBB profile synced (Moonton did not return a custom avatar URL for this account).',
                'profile' => [
                    'ign' => $user->ml_ign,
                    'avatar' => $user->resolvedAvatarUrl(),
                    'raw_avatar' => $user->ml_avatar,
                    'level' => $user->ml_level,
                    'rank' => $user->ml_rank,
                    'rank_level' => $user->ml_rank_level,
                    'rank_image' => $mlbbService->resolveRankImage($user->ml_rank, $user->ml_rank_level),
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
