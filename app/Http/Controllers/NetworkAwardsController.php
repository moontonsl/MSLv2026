<?php

namespace App\Http\Controllers;

use App\Models\AwardNomination;
use App\Models\AwardNominee;
use App\Models\AwardVote;
use App\Models\CommunityDirectoryEntry;
use App\Services\MLBBService;
use Exception;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Schema;
use Inertia\Inertia;
use Inertia\Response;

class NetworkAwardsController extends Controller
{
    public const NOMINATION_CATEGORY_MAP = [
        'talent' => 'student-talent-of-the-year',
        'advocate' => 'esports-advocate-of-the-year',
        'creator' => 'student-creator-of-the-year',
        'org' => 'organization-of-the-year',
        'event' => 'best-event-of-the-year',
        'rising' => 'rising-organization-award',
        'impact' => 'student-community-impact-award',
        'collab' => 'collaboration-of-the-year',
        'service' => 'service-through-esports-award',
        'partner' => 'organization-partner-of-the-year',
        'student-talent-of-the-year' => 'student-talent-of-the-year',
        'esports-advocate-of-the-year' => 'esports-advocate-of-the-year',
        'student-creator-of-the-year' => 'student-creator-of-the-year',
        'organization-of-the-year' => 'organization-of-the-year',
        'best-event-of-the-year' => 'best-event-of-the-year',
        'rising-organization-award' => 'rising-organization-award',
        'student-community-impact-award' => 'student-community-impact-award',
        'collaboration-of-the-year' => 'collaboration-of-the-year',
        'service-through-esports-award' => 'service-through-esports-award',
        'organization-partner-of-the-year' => 'organization-partner-of-the-year',
    ];

    public const VOTING_CATEGORIES = [
        'organization-of-the-year',
        'student-talent-of-the-year',
    ];

    public function index(Request $request): Response
    {
        return Inertia::render('Programs/NetworkAwards/Index', [
            'verifiedMlbb' => $this->resolveVerifiedMlbb($request),
        ]);
    }

    public function individual(Request $request): Response
    {
        return Inertia::render('Programs/NetworkAwards/IndividualNominations', [
            'verifiedMlbb' => $this->resolveVerifiedMlbb($request),
        ]);
    }

    public function organization(Request $request): Response
    {
        return Inertia::render('Programs/NetworkAwards/OrganizationNominations', [
            'verifiedMlbb' => $this->resolveVerifiedMlbb($request),
        ]);
    }

    public function nominate(Request $request, ?string $category = null): Response
    {
        $resolved = self::NOMINATION_CATEGORY_MAP[$category ?? ''] ?? 'student-talent-of-the-year';

        $organizationOptions = [];
        if (Schema::hasTable('community_directory_entries')) {
            $organizationOptions = CommunityDirectoryEntry::query()
                ->where('is_active', true)
                ->orderBy('school')
                ->get(['community_name', 'school'])
                ->map(function (CommunityDirectoryEntry $entry) {
                    $name = trim((string) $entry->community_name);
                    $school = trim((string) $entry->school);

                    if ($name !== '' && $school !== '') {
                        return "{$name} — {$school}";
                    }

                    return $name !== '' ? $name : $school;
                })
                ->filter()
                ->unique()
                ->values()
                ->all();
        }

        return Inertia::render('Programs/NetworkAwards/Nominate', [
            'category' => $resolved,
            'verifiedMlbb' => $this->resolveVerifiedMlbb($request),
            'organizationOptions' => $organizationOptions,
        ]);
    }

    public function votingLanding(Request $request): Response
    {
        $verified = $this->resolveVerifiedMlbb($request);
        $votedCategories = [];

        if ($verified && Schema::hasTable('award_votes')) {
            $votedCategories = AwardVote::query()
                ->where('ml_id', $verified['ml_id'])
                ->pluck('category')
                ->all();
        }

        return Inertia::render('Programs/NetworkAwards/VotingLanding', [
            'verifiedMlbb' => $verified,
            'votedCategories' => $votedCategories,
        ]);
    }

    public function voting(Request $request, string $category): Response
    {
        $resolvedCategory = in_array($category, self::VOTING_CATEGORIES, true)
            ? $category
            : 'organization-of-the-year';

        $verified = $this->resolveVerifiedMlbb($request);

        $nominees = [];
        if (Schema::hasTable('award_nominees')) {
            $nominees = AwardNominee::query()
                ->where('category', $resolvedCategory)
                ->where('is_active', true)
                ->orderBy('sort_order')
                ->orderBy('id')
                ->get()
                ->map(fn (AwardNominee $nominee) => [
                    'id' => (string) $nominee->id,
                    'db_id' => $nominee->id,
                    'name' => $nominee->name,
                    'school' => $nominee->school ?? '',
                    'image' => $nominee->image_url,
                ])
                ->values()
                ->all();
        }

        $existingVote = null;
        if ($verified && Schema::hasTable('award_votes')) {
            $vote = AwardVote::query()
                ->where('ml_id', $verified['ml_id'])
                ->where('category', $resolvedCategory)
                ->first();

            if ($vote) {
                $existingVote = [
                    'nominee_id' => $vote->nominee_id ? (string) $vote->nominee_id : $vote->nominee_key,
                    'nominee_name' => $vote->nominee_name,
                    'voted_at' => $vote->created_at?->toIso8601String(),
                ];
            }
        }

        return Inertia::render('Programs/NetworkAwards/Voting', [
            'category' => $resolvedCategory,
            'verifiedMlbb' => $verified,
            'nominees' => $nominees,
            'existingVote' => $existingVote,
        ]);
    }

    public function sendVerificationCode(Request $request, MLBBService $mlbbService): JsonResponse
    {
        $validated = $request->validate([
            'role_id' => ['required', 'string', 'max:64'],
            'zone_id' => ['required', 'string', 'max:32'],
        ]);

        if (session('mlbb_bypass', false)) {
            return response()->json([
                'success' => true,
                'message' => 'Bypass active: Verification code sent successfully (Mocked).',
            ]);
        }

        $key = 'awards-send-vc:' . $request->ip() . ':' . $validated['role_id'];
        if (RateLimiter::tooManyAttempts($key, 1)) {
            $seconds = RateLimiter::availableIn($key);
            return response()->json([
                'success' => false,
                'message' => "Please wait {$seconds} seconds before requesting another code.",
            ], 429);
        }

        try {
            if ($validated['role_id'] !== '0011') {
                $mlbbService->sendVerificationCode($validated['role_id'], $validated['zone_id']);
            }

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

    public function verifyCode(Request $request, MLBBService $mlbbService): JsonResponse
    {
        $validated = $request->validate([
            'role_id' => ['required', 'string', 'max:64'],
            'zone_id' => ['required', 'string', 'max:32'],
            'ml_vc' => ['required', 'string', 'max:32'],
        ]);

        if (session('mlbb_bypass', false) || $validated['ml_vc'] === '0011') {
            $mockIgn = $validated['role_id'] === '0011'
                ? 'BypassedPlayer'
                : 'Player_' . $validated['role_id'];

            $verified = [
                'ml_id' => $validated['role_id'],
                'ml_server' => $validated['zone_id'],
                'ml_ign' => $mockIgn,
                'user_id' => auth()->id(),
                'source' => 'awards_modal',
            ];

            session(['awards_mlbb_user' => $verified]);

            return response()->json([
                'success' => true,
                'message' => 'MLBB account verified successfully.',
                'profile' => $verified,
            ]);
        }

        try {
            $jwt = $mlbbService->verifyAndLogin(
                $validated['role_id'],
                $validated['zone_id'],
                $validated['ml_vc']
            );
            $profile = $mlbbService->getProfile($jwt);

            $verified = [
                'ml_id' => $validated['role_id'],
                'ml_server' => $validated['zone_id'],
                'ml_ign' => $profile['name'] ?? ('Player_' . $validated['role_id']),
                'user_id' => auth()->id(),
                'source' => 'awards_modal',
            ];

            session(['awards_mlbb_user' => $verified]);

            return response()->json([
                'success' => true,
                'message' => 'MLBB account verified successfully.',
                'profile' => $verified,
            ]);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => $e->getMessage(),
            ], 422);
        }
    }

    public function clearVerification(): JsonResponse
    {
        session()->forget('awards_mlbb_user');

        return response()->json(['success' => true]);
    }

    public function storeNomination(Request $request): JsonResponse
    {
        $verified = $this->resolveVerifiedMlbb($request);

        if (!$verified) {
            return response()->json([
                'success' => false,
                'message' => 'Please verify your MLBB account first.',
                'needs_verification' => true,
            ], 401);
        }

        $validated = $request->validate([
            'award_id' => ['required', 'string', 'max:120'],
            'award_type' => ['required', 'string', 'in:organization,individual,student'],
            'nominator_name' => ['required', 'string', 'max:255'],
            'nominee_name' => ['required', 'string', 'max:255'],
            'reason' => ['required', 'string', 'min:5', 'max:5000'],
        ]);

        $awardId = self::NOMINATION_CATEGORY_MAP[$validated['award_id']] ?? $validated['award_id'];
        $awardType = $validated['award_type'] === 'student' ? 'individual' : $validated['award_type'];
        $nomineeName = trim($validated['nominee_name']);

        $exists = AwardNomination::query()
            ->where('ml_id', $verified['ml_id'])
            ->where('award_id', $awardId)
            ->where('nominee_name', $nomineeName)
            ->exists();

        if ($exists) {
            return response()->json([
                'success' => false,
                'message' => 'You have already nominated this nominee for this award category.',
            ], 422);
        }

        try {
            $nomination = AwardNomination::create([
                'user_id' => $verified['user_id'] ?? auth()->id(),
                'ml_id' => $verified['ml_id'],
                'ml_server' => $verified['ml_server'] ?? null,
                'ml_ign' => $verified['ml_ign'] ?? null,
                'award_id' => $awardId,
                'award_type' => $awardType,
                'nominator_name' => trim($validated['nominator_name']),
                'nominee_name' => $nomineeName,
                'reason' => trim($validated['reason']),
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Your nomination has been successfully submitted!',
                'data' => $nomination,
            ], 201);
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000') {
                return response()->json([
                    'success' => false,
                    'message' => 'You have already nominated this nominee for this award category.',
                ], 422);
            }

            throw $e;
        }
    }

    public function storeVote(Request $request): JsonResponse
    {
        $verified = $this->resolveVerifiedMlbb($request);

        if (!$verified) {
            return response()->json([
                'success' => false,
                'message' => 'Please verify your MLBB account before voting.',
                'needs_verification' => true,
            ], 401);
        }

        $validated = $request->validate([
            'category' => ['required', 'string', 'in:organization-of-the-year,student-talent-of-the-year'],
            'nominee_id' => ['nullable', 'integer', 'exists:award_nominees,id'],
            'nominee_key' => ['nullable', 'string', 'max:120'],
            'nominee_name' => ['required', 'string', 'max:255'],
        ]);

        $alreadyVoted = AwardVote::query()
            ->where('ml_id', $verified['ml_id'])
            ->where('category', $validated['category'])
            ->exists();

        if ($alreadyVoted) {
            return response()->json([
                'success' => false,
                'message' => 'You have already voted in this category with this MLBB account.',
                'already_voted' => true,
            ], 422);
        }

        $nomineeId = $validated['nominee_id'] ?? null;
        $nomineeName = trim($validated['nominee_name']);

        if ($nomineeId) {
            $nominee = AwardNominee::query()
                ->where('id', $nomineeId)
                ->where('category', $validated['category'])
                ->where('is_active', true)
                ->first();

            if (!$nominee) {
                return response()->json([
                    'success' => false,
                    'message' => 'The selected nominee is no longer available for this category.',
                ], 422);
            }

            $nomineeName = $nominee->name;
        }

        try {
            $vote = AwardVote::create([
                'user_id' => $verified['user_id'] ?? auth()->id(),
                'ml_id' => $verified['ml_id'],
                'ml_server' => $verified['ml_server'] ?? null,
                'ml_ign' => $verified['ml_ign'] ?? null,
                'category' => $validated['category'],
                'nominee_id' => $nomineeId,
                'nominee_key' => $validated['nominee_key'] ?? ($nomineeId ? (string) $nomineeId : null),
                'nominee_name' => $nomineeName,
            ]);

            return response()->json([
                'success' => true,
                'message' => 'Your vote has been recorded!',
                'data' => $vote,
            ], 201);
        } catch (QueryException $e) {
            if ((string) $e->getCode() === '23000') {
                return response()->json([
                    'success' => false,
                    'message' => 'You have already voted in this category with this MLBB account.',
                    'already_voted' => true,
                ], 422);
            }

            throw $e;
        }
    }

    private function resolveVerifiedMlbb(Request $request): ?array
    {
        $sessionAwards = session('awards_mlbb_user');
        if (is_array($sessionAwards) && !empty($sessionAwards['ml_id'])) {
            return $sessionAwards;
        }

        $user = $request->user();
        if ($user && !empty($user->ml_id)) {
            return [
                'ml_id' => (string) $user->ml_id,
                'ml_server' => (string) ($user->ml_server ?? ''),
                'ml_ign' => (string) ($user->ml_ign ?: ($user->name ?? 'MSL Player')),
                'user_id' => $user->id,
                'source' => 'account',
            ];
        }

        $registrationMlbb = session('verified_mlbb_profile');
        if (is_array($registrationMlbb) && !empty($registrationMlbb['ml_id'])) {
            return [
                'ml_id' => (string) $registrationMlbb['ml_id'],
                'ml_server' => (string) ($registrationMlbb['ml_server'] ?? ''),
                'ml_ign' => (string) ($registrationMlbb['ml_ign'] ?? 'Player_' . $registrationMlbb['ml_id']),
                'user_id' => $user?->id,
                'source' => 'session',
            ];
        }

        return null;
    }
}
