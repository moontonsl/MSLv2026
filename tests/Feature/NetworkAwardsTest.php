<?php

namespace Tests\Feature;

use App\Models\AdminUser;
use App\Models\AwardNomination;
use App\Models\AwardNominee;
use App\Models\AwardVote;
use App\Models\CommunityDirectoryEntry;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NetworkAwardsTest extends TestCase
{
    use RefreshDatabase;

    public function test_public_awards_and_voting_pages_render(): void
    {
        CommunityDirectoryEntry::create([
            'school' => 'University of Santo Tomas',
            'community' => 'UST Teletigers Esports Club',
            'region' => 'NCR',
            'tier' => 'Level III',
            'members' => 120,
            'is_active' => true,
        ]);

        $this->get('/Awards')->assertOk();
        $this->get('/Awards/Individual')->assertOk();
        $this->get('/Awards/Organization')->assertOk();
        $this->get('/Awards/Nominate/org')->assertOk();
        $this->get('/Awards/Nominate/rising')->assertOk();
        $this->get('/MNA')->assertOk();
        $this->get('/MNA/v/Org')->assertOk();
        $this->get('/MNA/v/Student')->assertOk();
    }

    public function test_unverified_guest_cannot_nominate_or_vote(): void
    {
        $this->postJson('/api/awards/nominate', [
            'award_id' => 'organization-of-the-year',
            'award_type' => 'organization',
            'nominator_name' => 'Juan Dela Cruz',
            'nominee_name' => 'UST Teletigers',
            'reason' => 'Consistent excellence in collegiate esports.',
        ])->assertStatus(401)->assertJson([
            'needs_verification' => true,
        ]);

        $this->postJson('/api/awards/vote', [
            'category' => 'organization-of-the-year',
            'nominee_key' => 'org-1',
            'nominee_name' => 'UST Teletigers',
        ])->assertStatus(401)->assertJson([
            'needs_verification' => true,
        ]);
    }

    public function test_guest_can_verify_mlbb_and_submit_nominations_with_duplicate_guard(): void
    {
        $this->postJson('/api/awards/mlbb/verify-vc', [
            'role_id' => '123456789',
            'zone_id' => '1234',
            'ml_vc' => '0011',
        ])->assertOk()->assertJson(['success' => true]);

        $payload = [
            'award_id' => 'organization-of-the-year',
            'award_type' => 'organization',
            'nominator_name' => 'Juan Dela Cruz',
            'nominee_name' => 'UST Teletigers',
            'reason' => 'Strong community programs and consistent event execution.',
        ];

        $this->postJson('/api/awards/nominate', $payload)
            ->assertStatus(201)
            ->assertJson(['success' => true]);

        // Duplicate same nominee + same award rejected
        $this->postJson('/api/awards/nominate', $payload)
            ->assertStatus(422)
            ->assertJson(['success' => false]);

        // Different nominee in same award allowed
        $payload['nominee_name'] = 'NU Bulldogs Esports';
        $this->postJson('/api/awards/nominate', $payload)
            ->assertStatus(201)
            ->assertJson(['success' => true]);

        $this->assertDatabaseCount('award_nominations', 2);
    }

    public function test_logged_in_mlbb_user_can_vote_once_per_category(): void
    {
        $user = User::factory()->create([
            'ml_id' => '99887766',
            'ml_server' => '3001',
            'ml_ign' => 'MSLPlayerOne',
        ]);

        $orgFinalist = AwardNominee::create([
            'category' => 'organization-of-the-year',
            'type' => 'organization',
            'name' => 'UST Teletigers',
            'school' => 'University of Santo Tomas',
            'is_active' => true,
        ]);

        $studentFinalist = AwardNominee::create([
            'category' => 'student-talent-of-the-year',
            'type' => 'individual',
            'name' => 'Leslie Alexander',
            'school' => 'University of Santo Tomas',
            'is_active' => true,
        ]);

        $this->actingAs($user)
            ->postJson('/api/awards/vote', [
                'category' => 'organization-of-the-year',
                'nominee_id' => $orgFinalist->id,
                'nominee_name' => $orgFinalist->name,
            ])
            ->assertStatus(201)
            ->assertJson(['success' => true]);

        // Second vote in same category blocked
        $this->actingAs($user)
            ->postJson('/api/awards/vote', [
                'category' => 'organization-of-the-year',
                'nominee_id' => $orgFinalist->id,
                'nominee_name' => $orgFinalist->name,
            ])
            ->assertStatus(422)
            ->assertJson(['already_voted' => true]);

        // Voting in the second category succeeds
        $this->actingAs($user)
            ->postJson('/api/awards/vote', [
                'category' => 'student-talent-of-the-year',
                'nominee_id' => $studentFinalist->id,
                'nominee_name' => $studentFinalist->name,
            ])
            ->assertStatus(201)
            ->assertJson(['success' => true]);

        $this->assertDatabaseCount('award_votes', 2);
    }

    public function test_admin_can_manage_finalists_and_export_csv(): void
    {
        $admin = AdminUser::create([
            'name' => 'Awards Super Admin',
            'email' => 'awards-admin@example.com',
            'password' => bcrypt('password123'),
            'role' => 'Super Admin',
            'is_active' => true,
        ]);

        $this->actingAs($admin, 'admin')
            ->get('/admin/network-awards')
            ->assertOk();

        $this->actingAs($admin, 'admin')
            ->post('/admin/network-awards/nominees', [
                'category' => 'organization-of-the-year',
                'name' => 'FEU Tamaraws Esports',
                'school' => 'Far Eastern University',
                'sort_order' => 1,
                'is_active' => true,
            ])
            ->assertRedirect();

        $nominee = AwardNominee::firstOrFail();
        $this->assertSame('FEU Tamaraws Esports', $nominee->name);

        $this->actingAs($admin, 'admin')
            ->patch("/admin/network-awards/nominees/{$nominee->id}/toggle")
            ->assertRedirect();

        $this->assertFalse($nominee->fresh()->is_active);

        AwardNomination::create([
            'ml_id' => '12345',
            'award_id' => 'organization-of-the-year',
            'award_type' => 'organization',
            'nominator_name' => 'Tester',
            'nominee_name' => 'FEU Tamaraws Esports',
            'reason' => 'Great campus leadership.',
        ]);

        AwardVote::create([
            'ml_id' => '12345',
            'category' => 'organization-of-the-year',
            'nominee_id' => $nominee->id,
            'nominee_name' => $nominee->name,
        ]);

        $this->actingAs($admin, 'admin')
            ->get('/admin/network-awards/export/nominations')
            ->assertOk()
            ->assertHeader('content-type', 'text/csv; charset=UTF-8');

        $this->actingAs($admin, 'admin')
            ->get('/admin/network-awards/export/votes')
            ->assertOk()
            ->assertHeader('content-type', 'text/csv; charset=UTF-8');
    }
}
