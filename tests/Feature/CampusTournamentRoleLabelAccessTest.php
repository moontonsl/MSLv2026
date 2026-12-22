<?php

namespace Tests\Feature;

use App\Enums\CampusTournamentApprovalStatus;
use App\Models\Campus;
use App\Models\CampusTournament;
use App\Models\CampusType;
use App\Models\City;
use App\Models\Institution;
use App\Models\Island;
use App\Models\Region;
use App\Models\User;
use Database\Seeders\TournamentReferenceSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia;
use Tests\TestCase;

/**
 * Accounts promoted from the admin panel only carry `users.user_type`
 * (plus `university`, `assigned_regions` and assigned schools). They have no
 * `campus_affiliations` or `region_admins` rows, and used to get a 403 on
 * /campus-tournament.
 */
class CampusTournamentRoleLabelAccessTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(TournamentReferenceSeeder::class);
    }

    public function test_promoted_student_leader_reaches_the_student_leader_page(): void
    {
        $this->createCampus('Ateneo de Davao University', 'Region XI');
        $leader = $this->promotedStudentLeader('Ateneo de Davao University');

        $this->actingAs($leader)->get('/campus-tournament')->assertRedirect('/CampusTournaments');
        $this->actingAs($leader)->get('/CampusTournaments')->assertRedirect('/Tournament/StudentLeader');
        $this->actingAs($leader)->get('/Tournament/StudentLeader')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page->component('Programs/CampusTournaments/SlView'));
    }

    public function test_promoted_student_leader_without_a_matching_school_still_reaches_the_page(): void
    {
        $leader = $this->promotedStudentLeader('School Not In Directory');

        $this->actingAs($leader)->get('/CampusTournaments')->assertRedirect('/Tournament/StudentLeader');
        $this->actingAs($leader)->get('/Tournament/StudentLeader')->assertOk();
    }

    public function test_promoted_student_leader_can_create_a_tournament_for_their_school_only(): void
    {
        $own = $this->createCampus('Ateneo de Davao University', 'Region XI');
        $other = $this->createCampus('University of Mindanao', 'Region XI');
        $leader = $this->promotedStudentLeader('  ateneo de davao university ');

        $this->actingAs($leader)->post(route('campus-tournaments.store'), $this->payload($other))
            ->assertForbidden();

        $this->actingAs($leader)->post(route('campus-tournaments.store'), $this->payload($own))
            ->assertRedirect();

        $this->assertDatabaseHas('campus_tournaments', [
            'campus_id' => $own->id,
            'created_by_user_id' => $leader->id,
            'approval_status' => CampusTournamentApprovalStatus::Pending->value,
        ]);
    }

    public function test_promoted_regional_admin_reaches_the_regional_admin_page_and_sees_their_region(): void
    {
        $inRegion = $this->createCampus('Ateneo de Davao University', 'Region XI');
        $outOfRegion = $this->createCampus('University of San Carlos', 'Region VII');
        $this->submitTournament($inRegion, 'Davao Cup');
        $this->submitTournament($outOfRegion, 'Cebu Cup');

        $admin = $this->promotedRegionalAdmin(['Region XI']);

        $this->actingAs($admin)->get('/campus-tournament')->assertRedirect('/CampusTournaments');
        $this->actingAs($admin)->get('/CampusTournaments')->assertRedirect('/Tournament/RegionalAdmin');
        $this->actingAs($admin)->get('/Tournament/RegionalAdmin')
            ->assertOk()
            ->assertInertia(fn (AssertableInertia $page) => $page
                ->component('Programs/CampusTournaments/RaView')
                ->has('approvalRequests', 1)
                ->where('approvalRequests.0.schoolName', 'Ateneo de Davao University'));
    }

    public function test_promoted_regional_admin_can_review_only_covered_campuses(): void
    {
        $inRegion = $this->createCampus('Ateneo de Davao University', 'Region XI');
        $assignedElsewhere = $this->createCampus('University of San Carlos', 'Region VII');
        $notCovered = $this->createCampus('Silliman University', 'Region VII');

        $davao = $this->submitTournament($inRegion, 'Davao Cup');
        $carlos = $this->submitTournament($assignedElsewhere, 'Carlos Cup');
        $silliman = $this->submitTournament($notCovered, 'Silliman Cup');

        $admin = $this->promotedRegionalAdmin(['Region XI']);
        $admin->assignedSchools()->attach($assignedElsewhere->institution_id);

        $this->actingAs($admin)->post(route('campus-tournaments.approve', $davao))->assertRedirect();
        $this->actingAs($admin)->post(route('campus-tournaments.approve', $carlos))->assertRedirect();
        $this->actingAs($admin)->post(route('campus-tournaments.approve', $silliman))->assertForbidden();

        $this->assertSame(CampusTournamentApprovalStatus::Approved, $davao->fresh()->approval_status);
        $this->assertSame(CampusTournamentApprovalStatus::Approved, $carlos->fresh()->approval_status);
        $this->assertSame(CampusTournamentApprovalStatus::Pending, $silliman->fresh()->approval_status);
    }

    public function test_student_region_does_not_grant_reviewer_scope(): void
    {
        $campus = $this->createCampus('Ateneo de Davao University', 'Region XI');
        $tournament = $this->submitTournament($campus, 'Davao Cup');

        $student = User::factory()->create([
            'status' => 'active',
            'user_type' => 'Student',
            'region' => 'Region XI',
        ]);

        $this->actingAs($student)->post(route('campus-tournaments.approve', $tournament))->assertForbidden();
        $this->actingAs($student)->get('/Tournament/RegionalAdmin')->assertForbidden();
        $this->actingAs($student)->get('/Tournament/StudentLeader')->assertForbidden();
    }

    public function test_inactive_promoted_accounts_are_still_blocked(): void
    {
        $this->createCampus('Ateneo de Davao University', 'Region XI');
        $leader = $this->promotedStudentLeader('Ateneo de Davao University');
        $leader->update(['status' => 'blocked']);
        $admin = $this->promotedRegionalAdmin(['Region XI']);
        $admin->update(['status' => 'blocked']);

        $this->actingAs($leader)->get('/Tournament/StudentLeader')->assertForbidden();
        $this->actingAs($admin)->get('/Tournament/RegionalAdmin')->assertForbidden();
    }

    private function promotedStudentLeader(string $university): User
    {
        return User::factory()->create([
            'status' => 'active',
            'user_type' => 'Student Leader',
            'university' => $university,
            'region' => 'Region XI',
        ]);
    }

    /** @param  array<int, string>  $regions */
    private function promotedRegionalAdmin(array $regions): User
    {
        return User::factory()->create([
            'status' => 'active',
            'user_type' => 'Regional Admin',
            'region' => $regions[0],
            'assigned_regions' => $regions,
        ]);
    }

    private function submitTournament(Campus $campus, string $name): CampusTournament
    {
        $leader = $this->promotedStudentLeader($campus->institution->name);

        $this->actingAs($leader)->post(route('campus-tournaments.store'), [
            ...$this->payload($campus),
            'name' => $name,
        ])->assertRedirect();

        return CampusTournament::query()->where('name', $name)->firstOrFail();
    }

    private function payload(Campus $campus): array
    {
        return [
            'campus_id' => $campus->id,
            'name' => 'Campus Cup',
            'tournament_type_code' => 'online',
            'registration_opens_at' => '2026-09-01 08:00:00',
            'registration_closes_at' => '2026-09-05 08:00:00',
            'starts_at' => '2026-09-05 08:00:00',
            'ends_at' => '2026-09-06 20:00:00',
        ];
    }

    private function createCampus(string $institutionName, string $institutionRegion): Campus
    {
        $suffix = str_replace('.', '', uniqid('', true));
        $regionCode = 'R'.$suffix;

        Island::query()->create(['code' => 'I'.$suffix, 'name' => 'Island '.$suffix]);
        Region::query()->create([
            'code' => $regionCode,
            'name' => $institutionRegion,
            'region_number' => $suffix,
            'acronym' => $regionCode,
            'island_code' => 'I'.$suffix,
        ]);
        City::query()->create([
            'code' => 'C'.$suffix,
            'name' => 'City '.$suffix,
            'region_code' => $regionCode,
        ]);
        $institution = Institution::query()->updateOrCreate(
            ['name' => $institutionName],
            ['region' => $institutionRegion],
        );
        $campusType = CampusType::query()->create([
            'name' => 'Type '.$suffix,
            'code' => 'type-'.$suffix,
        ]);

        return Campus::query()->create([
            'institution_id' => $institution->id,
            'campus_type_id' => $campusType->id,
            'name' => 'Main '.$suffix,
            'city_code' => 'C'.$suffix,
            'status' => 'active',
        ]);
    }
}
