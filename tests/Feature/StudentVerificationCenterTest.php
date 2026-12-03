<?php

namespace Tests\Feature;

use App\Models\Institution;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StudentVerificationCenterTest extends TestCase
{
    use RefreshDatabase;

    public function test_regular_student_cannot_access_verification_page(): void
    {
        $student = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'active',
        ]);

        $this->actingAs($student)
            ->get(route('verification.index'))
            ->assertForbidden();
    }

    public function test_student_leader_only_views_and_verifies_students_from_their_own_school(): void
    {
        $leader = User::factory()->create([
            'user_type' => 'Student Leader',
            'status' => 'active',
            'university' => 'Ateneo de Davao University',
        ]);

        $sameSchoolStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => 'Ateneo de Davao University',
        ]);

        $otherSchoolStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => 'University of Santo Tomas',
        ]);

        // Viewing: only sees same-school pending student
        $this->actingAs($leader)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 1)
                ->where('users.data.0.id', $sameSchoolStudent->id)
                ->where('scope.role', 'Student Leader')
            );

        // Cannot approve student from another school
        $this->actingAs($leader)
            ->post(route('verification.approve', $otherSchoolStudent))
            ->assertForbidden();
        $this->assertSame('pending', $otherSchoolStudent->refresh()->status);

        // Can approve student from their own school
        $this->actingAs($leader)
            ->post(route('verification.approve', $sameSchoolStudent))
            ->assertRedirect();
        $this->assertSame('active', $sameSchoolStudent->refresh()->status);
    }

    public function test_regional_admin_only_views_and_verifies_students_from_assigned_schools(): void
    {
        $assignedSchool = Institution::create([
            'name' => 'University of San Carlos',
            'acronym' => 'USC',
            'region' => 'Region VII',
            'island' => 'Visayas',
            'status' => 'active',
        ]);

        $regionalAdmin = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'university' => 'Other School',
        ]);
        $regionalAdmin->assignedSchools()->attach($assignedSchool->id);

        $assignedStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => 'University of San Carlos',
        ]);

        $unassignedStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => 'De La Salle University',
        ]);

        // Viewing: only sees student from assigned school
        $this->actingAs($regionalAdmin)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 1)
                ->where('users.data.0.id', $assignedStudent->id)
            );

        // Cannot reject student from unassigned school
        $this->actingAs($regionalAdmin)
            ->post(route('verification.reject', $unassignedStudent), [
                'reason' => 'Blurry document',
            ])
            ->assertForbidden();
        $this->assertSame('pending', $unassignedStudent->refresh()->status);

        // Can reject student from assigned school
        $this->actingAs($regionalAdmin)
            ->post(route('verification.reject', $assignedStudent), [
                'reason' => 'Blurry proof of enrollment',
                'checklist' => ['Blurry or unreadable proof of enrollment'],
            ])
            ->assertRedirect();

        $assignedStudent->refresh();
        $this->assertSame('rejected', $assignedStudent->status);
        $this->assertSame('Blurry proof of enrollment', $assignedStudent->rejection_reason);
    }

    public function test_core_admin_can_view_and_verify_students_from_any_school(): void
    {
        $coreAdmin = User::factory()->create([
            'user_type' => 'Core Admin',
            'status' => 'active',
        ]);

        $studentA = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => 'School A',
        ]);

        $studentB = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending-review',
            'university' => 'School B',
        ]);

        $this->actingAs($coreAdmin)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 2)
                ->where('scope.isAllSchools', true)
            );

        $this->actingAs($coreAdmin)
            ->post(route('verification.approve', $studentB))
            ->assertRedirect();

        $studentB->refresh();
        $this->assertSame('active', $studentB->status);
        $this->assertNotNull($studentB->renewal_approved_at);
    }

    public function test_both_regional_admins_in_same_region_can_view_and_verify_school_without_student_leader(): void
    {
        $uncoveredNcrSchool = Institution::create([
            'name' => 'NCR School Without SL',
            'acronym' => 'NSWS',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $coveredNcrSchool = Institution::create([
            'name' => 'NCR School With SL',
            'acronym' => 'NSWSL',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        // Active Student Leader exists for coveredNcrSchool
        User::factory()->create([
            'user_type' => 'Student Leader',
            'status' => 'active',
            'university' => $coveredNcrSchool->name,
            'region' => 'NCR',
        ]);

        // Two Regional Admins in NCR (neither explicitly assigned to uncoveredNcrSchool)
        $ra1 = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);
        $ra1->assignedSchools()->attach($coveredNcrSchool->id);

        $ra2 = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);

        $uncoveredStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $uncoveredNcrSchool->name,
            'region' => 'NCR',
        ]);

        $coveredStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $coveredNcrSchool->name,
            'region' => 'NCR',
        ]);

        // RA 1 sees their assigned school (coveredNcrSchool: student + SL) AND the uncovered NCR school
        $this->actingAs($ra1)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 3)
            );

        // RA 2 sees ONLY the uncovered NCR school (NOT coveredNcrSchool since it has an SL & is assigned to RA 1)
        $this->actingAs($ra2)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 1)
                ->where('users.data.0.id', $uncoveredStudent->id)
            );

        // RA 2 cannot verify coveredStudent (has SL & not assigned to RA 2)
        $this->actingAs($ra2)
            ->post(route('verification.approve', $coveredStudent))
            ->assertForbidden();

        // RA 2 CAN verify uncoveredStudent (in NCR & has no SL)
        $this->actingAs($ra2)
            ->post(route('verification.approve', $uncoveredStudent))
            ->assertRedirect();
        $this->assertSame('active', $uncoveredStudent->refresh()->status);
    }

    public function test_school_assigned_to_one_regional_admin_is_hidden_from_other_regional_admins(): void
    {
        $school = Institution::create([
            'name' => 'National University - Manila Test',
            'acronym' => 'NU-MNL-TEST',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $raSam = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);
        $raSam->assignedSchools()->attach($school->id);

        $raDiana = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);

        // 1. Search endpoint excludes schools already assigned to another RA
        $this->getJson(route('schools.search.college', [
            'q' => 'National University - Manila Test',
            'region' => 'NCR',
            'exclude_assigned_ra' => 1,
            'for_admin_id' => $raDiana->id,
        ]))
            ->assertOk()
            ->assertJsonCount(0);

        // 2. Search endpoint STILL includes the school for the RA who owns it
        $this->getJson(route('schools.search.college', [
            'q' => 'National University - Manila Test',
            'region' => 'NCR',
            'exclude_assigned_ra' => 1,
            'for_admin_id' => $raSam->id,
        ]))
            ->assertOk()
            ->assertJsonCount(1);

        // 3. Verification page hides students of that school from Diana (even if school has no SL)
        $student = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $school->name,
            'region' => 'NCR',
        ]);

        $this->actingAs($raDiana)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 0)
            );

        $this->actingAs($raSam)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 1)
                ->where('users.data.0.id', $student->id)
            );
    }

    public function test_regional_admin_with_multiple_regions_covers_schools_from_all_assigned_regions(): void
    {
        $ncrSchool = Institution::create([
            'name' => 'NCR Multi-Region School',
            'acronym' => 'NMRS',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $calabarzonSchool = Institution::create([
            'name' => 'Region IV-A Multi-Region School',
            'acronym' => 'R4MRS',
            'region' => 'Region IV-A',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $visayasSchool = Institution::create([
            'name' => 'Region VII Outside School',
            'acronym' => 'R7OS',
            'region' => 'Region VII',
            'island' => 'Visayas',
            'status' => 'active',
        ]);

        $raSam = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
            'assigned_regions' => ['NCR', 'Region IV-A'],
        ]);

        $ncrStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $ncrSchool->name,
            'region' => 'NCR',
        ]);

        $r4Student = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $calabarzonSchool->name,
            'region' => 'Region IV-A',
        ]);

        $visayasStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $visayasSchool->name,
            'region' => 'Region VII',
        ]);

        // Multi-region school search returns schools from both NCR and Region IV-A
        $this->getJson(route('schools.search.college', [
            'q' => 'Multi-Region School',
            'regions' => 'NCR,Region IV-A',
            'exclude_assigned_ra' => 1,
            'for_admin_id' => $raSam->id,
        ]))
            ->assertOk()
            ->assertJsonCount(2);

        // Sam sees both NCR and Region IV-A pending students, but NOT Region VII
        $this->actingAs($raSam)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('Verification/Index')
                ->has('users.data', 2)
            );

        // Sam can verify the Region IV-A student, and is blocked from Region VII
        $this->actingAs($raSam)
            ->post(route('verification.approve', $r4Student))
            ->assertRedirect();
        $this->assertSame('active', $r4Student->refresh()->status);

        $this->actingAs($raSam)
            ->post(route('verification.approve', $visayasStudent))
            ->assertForbidden();
    }

    public function test_role_filter_dropdown_visibility_and_filtering_by_verifier_role(): void
    {
        $school = Institution::create([
            'name' => 'Role Filter University',
            'acronym' => 'RFU',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $coreAdmin = User::factory()->create([
            'user_type' => 'Core Admin',
            'status' => 'active',
        ]);

        $regionalAdmin = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);
        $regionalAdmin->assignedSchools()->attach($school->id);

        $studentLeader = User::factory()->create([
            'user_type' => 'Student Leader',
            'status' => 'active',
            'university' => $school->name,
            'region' => 'NCR',
        ]);

        $student = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $school->name,
            'region' => 'NCR',
        ]);

        // 1. Student Leader: dropdown hidden (availableRoles is empty) and only sees Students
        $this->actingAs($studentLeader)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('scope.availableRoles', [])
                ->has('users.data', 1)
                ->where('users.data.0.id', $student->id)
            );

        // 2. Regional Admin: dropdown has [Student Leader, Student] and filters accurately
        $this->actingAs($regionalAdmin)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('scope.availableRoles', ['Student Leader', 'Student'])
                ->has('users.data', 2)
            );

        $this->actingAs($regionalAdmin)
            ->get(route('verification.index', ['role' => 'Student Leader']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.role', 'Student Leader')
                ->has('users.data', 1)
                ->where('users.data.0.id', $studentLeader->id)
            );

        $this->actingAs($regionalAdmin)
            ->get(route('verification.index', ['role' => 'Student']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.role', 'Student')
                ->has('users.data', 1)
                ->where('users.data.0.id', $student->id)
            );

        // Regional Admin requesting Regional Admin role is ignored/reset to all
        $this->actingAs($regionalAdmin)
            ->get(route('verification.index', ['role' => 'Regional Admin']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.role', 'all')
                ->has('users.data', 2)
            );

        // 3. Core Admin: dropdown has [Regional Admin, Student Leader, Student] and filters accurately
        $this->actingAs($coreAdmin)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('scope.availableRoles', ['Regional Admin', 'Student Leader', 'Student'])
                ->has('users.data', 3)
            );

        $this->actingAs($coreAdmin)
            ->get(route('verification.index', ['role' => 'Regional Admin']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.role', 'Regional Admin')
                ->has('users.data', 1)
                ->where('users.data.0.id', $regionalAdmin->id)
            );
    }

    public function test_regional_admin_campus_dropdown_includes_unassigned_same_region_schools_and_assigned_campuses_filter(): void
    {
        $assignedSchool = Institution::create([
            'name' => 'Assigned NCR College',
            'acronym' => 'ANC',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $unassignedSameRegionSchool = Institution::create([
            'name' => 'Unassigned NCR College',
            'acronym' => 'UNC',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $otherRegionSchool = Institution::create([
            'name' => 'Cebu Outside College',
            'acronym' => 'COC',
            'region' => 'Region VII',
            'island' => 'Visayas',
            'status' => 'active',
        ]);

        $ra = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);
        $ra->assignedSchools()->attach($assignedSchool->id);

        $assignedStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $assignedSchool->name,
            'region' => 'NCR',
        ]);

        $unassignedStudent = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'pending',
            'university' => $unassignedSameRegionSchool->name,
            'region' => 'NCR',
        ]);

        // All Campuses: sees both assigned and unassigned same-region schools in list & dropdown (NOT other region)
        $this->actingAs($ra)
            ->get(route('verification.index'))
            ->assertOk()
            ->assertInertia(function ($page) use ($assignedSchool, $unassignedSameRegionSchool, $otherRegionSchool) {
                $page->has('users.data', 2);
                $available = $page->toArray()['props']['scope']['availableSchools'] ?? [];
                $this->assertContains($assignedSchool->name, $available);
                $this->assertContains($unassignedSameRegionSchool->name, $available);
                $this->assertNotContains($otherRegionSchool->name, $available);
            });

        // Assigned Campuses (__assigned__): sees ONLY assigned school's student
        $this->actingAs($ra)
            ->get(route('verification.index', ['school' => '__assigned__']))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->where('filters.school', '__assigned__')
                ->has('users.data', 1)
                ->where('users.data.0.id', $assignedStudent->id)
            );
    }

    public function test_only_regional_admin_and_core_admin_can_promote_and_demote_student_leaders(): void
    {
        $school = Institution::create([
            'name' => 'Promotion Test University',
            'acronym' => 'PTU',
            'region' => 'NCR',
            'island' => 'Luzon',
            'status' => 'active',
        ]);

        $coreAdmin = User::factory()->create([
            'user_type' => 'Core Admin',
            'status' => 'active',
        ]);

        $ra = User::factory()->create([
            'user_type' => 'Regional Admin',
            'status' => 'active',
            'region' => 'NCR',
        ]);
        $ra->assignedSchools()->attach($school->id);

        $existingSl = User::factory()->create([
            'user_type' => 'Student Leader',
            'status' => 'active',
            'university' => $school->name,
            'region' => 'NCR',
        ]);

        $student = User::factory()->create([
            'user_type' => 'Student',
            'status' => 'active',
            'university' => $school->name,
            'region' => 'NCR',
        ]);

        // 1. Student Leader CANNOT promote or demote (403 Forbidden)
        $this->actingAs($existingSl)
            ->post(route('verification.promote', $student), ['duration' => 'permanent'])
            ->assertForbidden();
        $this->assertSame('Student', $student->refresh()->user_type);

        // 2. Regional Admin CAN promote active student in scope to Student Leader
        $this->actingAs($ra)
            ->post(route('verification.promote', $student), [
                'duration' => 'days',
                'start_date' => '2026-12-04',
                'end_date' => '2026-12-18',
            ])
            ->assertRedirect();
        $this->assertSame('Student Leader', $student->refresh()->user_type);

        // 3. Regional Admin CAN demote Student Leader in scope back to Student
        $this->actingAs($ra)
            ->post(route('verification.demote', $student))
            ->assertRedirect();
        $this->assertSame('Student', $student->refresh()->user_type);

        // 4. Core Admin CAN promote and demote any active student
        $this->actingAs($coreAdmin)
            ->post(route('verification.promote', $student), ['duration' => 'permanent'])
            ->assertRedirect();
        $this->assertSame('Student Leader', $student->refresh()->user_type);

        $this->actingAs($coreAdmin)
            ->post(route('verification.demote', $student))
            ->assertRedirect();
        $this->assertSame('Student', $student->refresh()->user_type);
    }
}
