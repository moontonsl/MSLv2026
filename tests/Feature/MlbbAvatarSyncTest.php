<?php

namespace Tests\Feature;

use App\Models\News;
use App\Models\User;
use App\Services\MLBBService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class MlbbAvatarSyncTest extends TestCase
{
    use RefreshDatabase;

    public function test_mlbb_service_extracts_avatar_from_multiple_keys_and_caches_locally(): void
    {
        Storage::fake('public');

        $service = new MLBBService();

        $this->assertSame('https://cdn.example.com/a.jpg', $service->extractAvatar(['avatar' => 'https://cdn.example.com/a.jpg']));
        $this->assertSame('https://cdn.example.com/b.png', $service->extractAvatar(['avatar_url' => 'https://cdn.example.com/b.png']));
        $this->assertSame('https://cdn.example.com/c.png', $service->extractAvatar(['head_url' => 'https://cdn.example.com/c.png']));
        $this->assertSame('https://cdn.example.com/d.png', $service->extractAvatar(['avatar' => ['url' => 'https://cdn.example.com/d.png']]));
        $this->assertNull($service->extractAvatar(['avatar' => '0']));

        // Tiny valid 1x1 PNG
        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');

        $longSignedUrl = 'https://akmweb.youngjoygame.com/web/avatar/player.png?' . str_repeat('sig=abcdef123456&', 25);
        $this->assertGreaterThan(255, strlen($longSignedUrl));

        Http::fake([
            'akmweb.youngjoygame.com/*' => Http::response($pngBytes, 200, ['Content-Type' => 'image/png']),
        ]);

        $cached = $service->cacheAvatarLocally($longSignedUrl, '987654321');
        $this->assertNotNull($cached);
        $this->assertStringStartsWith('/storage/avatars/987654321.png', $cached);
        Storage::disk('public')->assertExists('avatars/987654321.png');
    }

    public function test_student_portal_mlbb_sync_updates_avatar_ign_level_and_rank(): void
    {
        Storage::fake('public');

        $user = User::factory()->create([
            'ml_id' => '555666777',
            'ml_server' => '3012',
            'ml_ign' => 'OldIGN',
            'ml_avatar' => null,
            'user_type' => 'Student',
            'status' => 'active',
        ]);

        $pngBytes = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $remoteAvatar = 'https://akmweb.youngjoygame.com/mlbb/avatar/hero.png?token=' . str_repeat('x', 300);

        Http::fake([
            'api.mobilelegends.com/base/login' => Http::response([
                'code' => 0,
                'data' => ['jwt' => 'fake-jwt-token'],
            ], 200),
            'api.mobilelegends.com/base/getBaseInfo' => Http::response([
                'code' => 0,
                'data' => [
                    'name' => 'UpdatedIGN',
                    'head_url' => $remoteAvatar,
                    'level' => 62,
                    'rank_level' => 155,
                ],
            ], 200),
            'akmweb.youngjoygame.com/*' => Http::response($pngBytes, 200, ['Content-Type' => 'image/png']),
        ]);

        $response = $this->actingAs($user)
            ->postJson('/studentportal/mlbb/sync', [
                'role_id' => '555666777',
                'zone_id' => '3012',
                'ml_vc' => '123456',
            ]);

        $response->assertOk()
            ->assertJson([
                'success' => true,
                'profile' => [
                    'ign' => 'UpdatedIGN',
                    'level' => 62,
                    'rank' => 'Mythical Glory',
                    'rank_level' => 155,
                ],
            ]);

        $user->refresh();
        $this->assertSame('UpdatedIGN', $user->ml_ign);
        $this->assertSame(62, $user->ml_level);
        $this->assertSame('Mythical Glory', $user->ml_rank);
        $this->assertStringStartsWith('/storage/avatars/555666777.png', (string) $user->ml_avatar);
        $this->assertSame($user->ml_avatar, $user->resolvedAvatarUrl());
        Storage::disk('public')->assertExists('avatars/555666777.png');
    }

    public function test_resolved_avatar_url_preserves_http_and_local_paths(): void
    {
        $userLocal = new User(['name' => 'Juan', 'ml_avatar' => '/storage/avatars/123.png']);
        $this->assertSame('/storage/avatars/123.png', $userLocal->resolvedAvatarUrl());

        $userRemote = new User(['name' => 'Juan', 'ml_avatar' => 'https://cdn.example.com/pic.jpg']);
        $this->assertSame('https://cdn.example.com/pic.jpg', $userRemote->resolvedAvatarUrl());
    }

    public function test_student_portal_serves_live_announcements_and_main_hero(): void
    {
        $user = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'active',
            'ml_rank' => 'Mythical Honor',
            'ml_rank_level' => 130,
            'mainHero' => 'Fanny',
        ]);

        News::create([
            'news_canonical' => 'golden-month-2026',
            'news_state' => 'Highlight',
            'news_title' => 'Golden Month 2026 Live',
            'news_subtitle' => 'Official nationwide campus update.',
            'news_published' => now(),
            'news_writer' => 'MSL Editorial',
            'news_img1' => 'golden.jpg',
            'news_content' => '<p>Full update</p>',
        ]);

        $this->actingAs($user)
            ->get('/StudentPortal')
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('StudentProfile/Index')
                ->where('profile.playerInformation.mainHero', 'Fanny')
                ->where('profile.playerInformation.rank', 'Mythical Honor')
                ->where('profile.playerInformation.rankImage', '/Images/ranks/mythical-honor.png')
                ->has('announcements', 1)
                ->where('announcements.0.headline', 'Golden Month 2026 Live')
                ->where('announcements.0.href', '/News/golden-month-2026')
            );
    }

    public function test_mlbb_rank_emblem_images_resolve_and_exist_for_all_tiers(): void
    {
        $service = new MLBBService();

        $cases = [
            ['Warrior', null, '/Images/ranks/warrior.png'],
            ['Elite', null, '/Images/ranks/elite.png'],
            ['Master', null, '/Images/ranks/master.png'],
            ['Grandmaster', null, '/Images/ranks/grandmaster.png'],
            ['Grand Master', null, '/Images/ranks/grandmaster.png'],
            ['Epic', null, '/Images/ranks/epic.png'],
            ['Legend', null, '/Images/ranks/legend.png'],
            ['Mythic', null, '/Images/ranks/mythic.png'],
            ['Mythical Honor', null, '/Images/ranks/mythical-honor.png'],
            ['Mythical Glory', null, '/Images/ranks/mythical-glory.png'],
            ['Mythical Immortal', null, '/Images/ranks/mythical-immortal.png'],
            ['Unranked', 205, '/Images/ranks/mythical-immortal.png'],
            [null, 155, '/Images/ranks/mythical-glory.png'],
        ];

        foreach ($cases as [$rankName, $rankLevel, $expected]) {
            $path = $service->resolveRankImage($rankName, $rankLevel);
            $this->assertSame($expected, $path);
            $this->assertFileExists(public_path(ltrim($path, '/')));
        }

        $this->assertNull($service->resolveRankImage('Unranked', null));
    }
}
