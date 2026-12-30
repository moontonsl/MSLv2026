<?php

namespace App\Services;

use Exception;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class MLBBService
{
    /**
     * Official Moonton Web API Base URL
     */
    protected $baseUrl = 'https://api.mobilelegends.com/base/';

    /**
     * Send Verification Code to the player's in-game mailbox.
     */
    public function sendVerificationCode($roleId, $zoneId)
    {
        $response = Http::asForm()->post("{$this->baseUrl}sendVc", [
            'roleId' => (string) $roleId,
            'zoneId' => (string) $zoneId,
        ]);

        if ($response->failed()) {
            throw new Exception('Failed to connect to Mobile Legends server. Please try again.');
        }

        $data = $response->json();
        $code = $data['code'] ?? null;

        if ($code === 0) {
            return true;
        }

        if ($code === -20006) {
            throw new Exception('Too frequent requests for verification code. Please wait a few moments before trying again.');
        }

        if ($code === -19999) {
            throw new Exception('Invalid Server ID (Zone ID). Please check your in-game profile.');
        }

        if ($code === -20007) {
            throw new Exception('Verification code sending failed. Please check your User ID and Server ID.');
        }

        throw new Exception(!empty($data['msg']) ? $data['msg'] : 'Error sending verification code.');
    }

    /**
     * Login with the verification code to obtain a JWT / auth token.
     */
    public function verifyAndLogin($roleId, $zoneId, $vc)
    {
        $response = Http::asForm()->post("{$this->baseUrl}login", [
            'roleId' => (string) $roleId,
            'zoneId' => (string) $zoneId,
            'vc' => (string) $vc,
            'type' => 'web',
        ]);

        if ($response->failed()) {
            throw new Exception('Login failed. Unable to connect to Mobile Legends server.');
        }

        $data = $response->json();
        $code = $data['code'] ?? null;

        if ($code !== 0) {
            if ($code === -20008) {
                throw new Exception('Wrong verification code. Please check your in-game mailbox.');
            }
            if ($code === -20009) {
                throw new Exception('Verification code has expired. Please request a new one.');
            }
            throw new Exception(!empty($data['msg']) ? $data['msg'] : 'Invalid verification code.');
        }

        $jwt = $data['data']['jwt'] ?? $data['data']['token'] ?? null;

        if (empty($jwt)) {
            throw new Exception('Authentication token not returned from Mobile Legends.');
        }

        return $jwt;
    }

    /**
     * Fetch player profile information using the JWT/token.
     */
    public function getProfile($jwt)
    {
        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $jwt,
            'Content-Type' => 'application/x-www-form-urlencoded;charset=UTF-8',
        ])->post("{$this->baseUrl}getBaseInfo");

        if ($response->failed()) {
            throw new Exception('Failed to fetch player profile from Mobile Legends.');
        }

        $data = $response->json();

        if (isset($data['code']) && $data['code'] !== 0) {
            throw new Exception(!empty($data['msg']) ? $data['msg'] : 'Error retrieving profile data.');
        }

        $profile = $data['data'] ?? null;

        if (is_array($profile)) {
            Log::info('MLBB getBaseInfo response keys', [
                'keys' => array_keys($profile),
                'avatar_candidates' => array_filter([
                    'avatar' => $profile['avatar'] ?? null,
                    'avatar_url' => $profile['avatar_url'] ?? null,
                    'head_url' => $profile['head_url'] ?? null,
                    'head' => $profile['head'] ?? null,
                    'pic' => $profile['pic'] ?? null,
                    'icon' => $profile['icon'] ?? null,
                    'portrait' => $profile['portrait'] ?? null,
                ], fn ($v) => $v !== null && $v !== ''),
            ]);
        }

        return $profile;
    }

    /**
     * Extract an avatar URL or identifier from a Moonton getBaseInfo payload.
     */
    public function extractAvatar(?array $profile): ?string
    {
        if (!is_array($profile)) {
            return null;
        }

        $candidateKeys = ['avatar', 'avatar_url', 'head_url', 'head', 'pic', 'icon', 'portrait', 'photo'];

        foreach ($candidateKeys as $key) {
            $value = $profile[$key] ?? null;

            if (is_array($value)) {
                $value = $value['url'] ?? $value['src'] ?? $value['head_url'] ?? $value['avatar'] ?? null;
            }

            if (is_scalar($value)) {
                $trimmed = trim((string) $value);
                if ($trimmed !== '' && $trimmed !== '0') {
                    return $trimmed;
                }
            }
        }

        return null;
    }

    /**
     * Download and cache remote Moonton/CDN avatar images locally so signed URLs never expire or get hotlink-blocked.
     * Falls back to returning the original value if download fails or if the avatar is an identifier rather than a URL.
     */
    public function cacheAvatarLocally(?string $rawAvatar, string $roleId): ?string
    {
        if ($rawAvatar === null) {
            return null;
        }

        $trimmed = trim($rawAvatar);
        if ($trimmed === '') {
            return null;
        }

        // Already a local storage path
        if (str_starts_with($trimmed, '/storage/avatars/')) {
            return $trimmed;
        }

        // Only attempt download for HTTP(S) URLs
        if (!str_starts_with($trimmed, 'http://') && !str_starts_with($trimmed, 'https://')) {
            return $trimmed;
        }

        try {
            $response = Http::timeout(10)
                ->withHeaders([
                    'Referer' => 'https://m.mobilelegends.com/',
                    'User-Agent' => 'Mozilla/5.0 (compatible; MSL-PH/2026)',
                ])
                ->get($trimmed);

            if (!$response->successful()) {
                return $trimmed;
            }

            $body = $response->body();
            if ($body === '' || strlen($body) > 5 * 1024 * 1024) {
                return $trimmed;
            }

            $contentType = strtolower((string) $response->header('Content-Type'));
            $extension = match (true) {
                str_contains($contentType, 'png') => 'png',
                str_contains($contentType, 'webp') => 'webp',
                str_contains($contentType, 'gif') => 'gif',
                str_contains($contentType, 'jpeg'), str_contains($contentType, 'jpg') => 'jpg',
                default => null,
            };

            if ($extension === null) {
                $finfo = @getimagesizefromstring($body);
                if ($finfo === false) {
                    return $trimmed;
                }
                $extension = match ($finfo[2] ?? null) {
                    IMAGETYPE_PNG => 'png',
                    IMAGETYPE_WEBP => 'webp',
                    IMAGETYPE_GIF => 'gif',
                    default => 'jpg',
                };
            }

            $safeId = preg_replace('/[^A-Za-z0-9_-]/', '', $roleId) ?: 'player';
            $relativePath = "avatars/{$safeId}.{$extension}";

            Storage::disk('public')->put($relativePath, $body);

            return '/storage/' . $relativePath . '?v=' . time();
        } catch (\Throwable $e) {
            Log::warning('Failed to cache MLBB avatar locally', [
                'role_id' => $roleId,
                'error' => $e->getMessage(),
            ]);

            return $trimmed;
        }
    }

    /**
     * Resolve human-readable rank name from Moonton rank_level.
     */
    public function resolveRankName($rankLevel): string
    {
        $rankLevel = (int) $rankLevel;

        if ($rankLevel >= 100) {
            if ($rankLevel >= 200) {
                return 'Mythical Immortal';
            }
            if ($rankLevel >= 150) {
                return 'Mythical Glory';
            }
            if ($rankLevel >= 125) {
                return 'Mythical Honor';
            }
            return 'Mythic';
        }

        if ($rankLevel >= 27) return 'Mythic';
        if ($rankLevel >= 22) return 'Legend';
        if ($rankLevel >= 17) return 'Epic';
        if ($rankLevel >= 12) return 'Grandmaster';
        if ($rankLevel >= 8) return 'Master';
        if ($rankLevel >= 4) return 'Elite';
        return 'Warrior';
    }

    /**
     * Resolve the local rank emblem PNG path for a rank name or numeric rank_level.
     */
    public function resolveRankImage(?string $rankName, $rankLevel = null): ?string
    {
        $resolved = trim((string) $rankName);

        if (($resolved === '' || strcasecmp($resolved, 'Unranked') === 0 || strcasecmp($resolved, 'N/A') === 0)
            && $rankLevel !== null && is_numeric($rankLevel) && (int) $rankLevel > 0) {
            $resolved = $this->resolveRankName($rankLevel);
        }

        $compact = preg_replace('/[^a-z]/', '', strtolower($resolved)) ?? '';

        return match (true) {
            str_contains($compact, 'immortal') => '/Images/ranks/mythical-immortal.png',
            str_contains($compact, 'glory') => '/Images/ranks/mythical-glory.png',
            str_contains($compact, 'honor') => '/Images/ranks/mythical-honor.png',
            str_contains($compact, 'mythic') => '/Images/ranks/mythic.png',
            str_contains($compact, 'legend') => '/Images/ranks/legend.png',
            str_contains($compact, 'epic') => '/Images/ranks/epic.png',
            str_contains($compact, 'grandmaster') => '/Images/ranks/grandmaster.png',
            str_contains($compact, 'master') => '/Images/ranks/master.png',
            str_contains($compact, 'elite') => '/Images/ranks/elite.png',
            str_contains($compact, 'warrior') => '/Images/ranks/warrior.png',
            default => null,
        };
    }
}
