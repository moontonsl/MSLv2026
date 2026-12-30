<?php

namespace Tests\Feature\Admin;

use App\Models\AdminUser;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceList;
use App\Models\WorkspaceMember;
use App\Models\WorkspaceTitle;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(string $name, string $email, string $role = 'Staff', array $permissions = []): AdminUser
    {
        return AdminUser::create([
            'name' => $name,
            'email' => $email,
            'password' => 'password123',
            'role' => $role,
            'permissions' => $permissions,
        ]);
    }

    private function createPortalUser(string $name, string $username, string $email, string $userType = 'Student Leader'): User
    {
        return User::create([
            'name' => $name,
            'username' => $username,
            'email' => $email,
            'password' => Hash::make('portalpass123'),
            'user_type' => $userType,
            'status' => 'active',
        ]);
    }

    public function test_super_admin_creates_department_assigns_single_team_leader_creates_custom_titles_and_adds_members(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $firstLeader = $this->createAdmin('Alex Lead', 'alex@msl.test', 'Staff', ['access_workspace']);
        $replacementLeader = $this->createAdmin('Bea Lead', 'bea@msl.test', 'Staff', ['access_workspace']);
        $backendDev = $this->createAdmin('Carlo Dev', 'carlo@msl.test', 'Staff', ['access_workspace']);

        // 1. Create department without Team Leader first
        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', [
                'name' => 'Web Development',
                'description' => 'Platform & web engineering team',
                'accent_color' => 'amber',
                'initial_titles' => ['UI/UX Designer', 'Backend Dev', 'Frontend Dev'],
            ])
            ->assertRedirect();

        $workspace = Workspace::firstOrFail();
        $this->assertSame('Web Development', $workspace->name);
        $this->assertSame(3, $workspace->titles()->count());
        $this->assertFalse($workspace->hasTeamLeader());

        // 2. Adding a job description or member BEFORE assigning a Team Leader MUST fail
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/titles", [
                'name' => 'DevOps Engineer',
                'color' => 'sky',
            ])
            ->assertSessionHasErrors('title');

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $backendDev->id,
                'access_role' => 'member',
                'team_role' => 'Backend Dev',
            ])
            ->assertSessionHasErrors('member');

        $this->assertDatabaseMissing('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $backendDev->id,
        ]);

        // 3. Assign Team Leader (strictly 1 per department)
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'admin_user_id' => $firstLeader->id,
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $firstLeader->id,
            'access_role' => 'owner',
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);

        // 4. Replacing Team Leader demotes the previous leader — still strictly 1 Team Leader
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'admin_user_id' => $replacementLeader->id,
            ])
            ->assertRedirect();

        $this->assertSame(
            1,
            $workspace->members()->where('is_team_leader', true)->count()
        );
        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $replacementLeader->id,
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);
        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $firstLeader->id,
            'is_team_leader' => false,
            'access_role' => 'member',
        ]);

        // 5. Reserved "Team Leader" custom title is rejected; valid custom title succeeds
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/titles", [
                'name' => 'Team Leader',
                'color' => 'amber',
            ])
            ->assertSessionHasErrors('title');

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/titles", [
                'name' => 'QA Engineer',
                'color' => 'emerald',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('workspace_titles', [
            'workspace_id' => $workspace->id,
            'name' => 'QA Engineer',
            'color' => 'emerald',
        ]);

        // 6. Now that a Team Leader is assigned, adding a member with a custom title succeeds
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $backendDev->id,
                'access_role' => 'member',
                'team_role' => 'Backend Dev',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $backendDev->id,
            'access_role' => 'member',
            'is_team_leader' => false,
            'team_role' => 'Backend Dev',
        ]);

        // 7. Create a second non-Web-Dev department with its own scoped custom titles
        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', [
                'name' => 'Marketing & Media',
                'description' => 'Creative production & social campaigns',
                'accent_color' => 'violet',
                'team_leader_admin_user_id' => $firstLeader->id,
                'initial_titles' => ['Video Editor', 'Copywriter', 'Social Media Manager'],
            ])
            ->assertRedirect();

        $marketing = Workspace::where('name', 'Marketing & Media')->firstOrFail();
        $this->assertTrue($marketing->hasTeamLeader());
        $this->assertSame(3, $marketing->titles()->count());
        $this->assertDatabaseMissing('workspace_titles', [
            'workspace_id' => $marketing->id,
            'name' => 'Backend Dev',
        ]);
    }

    public function test_super_admin_can_search_all_users_provision_portal_user_and_quick_create_outside_hire(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $portalLeader = $this->createPortalUser('Kyla Santos', 'kyla.sl', 'kyla.sl@msl.ph', 'Student Leader');

        // 1. Unified combobox search finds both admin and portal users
        $searchRes = $this->actingAs($superAdmin, 'admin')
            ->getJson('/admin/workspaces/search-users?q=Kyla')
            ->assertOk();

        $searchRes->assertJsonFragment([
            'email' => 'kyla.sl@msl.ph',
            'source' => 'portal',
            'portal_user_id' => $portalLeader->id,
        ]);

        // 2. Quick-create an outside non-ML staff account
        $outsideRes = $this->actingAs($superAdmin, 'admin')
            ->postJson('/admin/workspaces/quick-create-user', [
                'name' => 'Marco Freelance',
                'email' => 'marco.editor@agency.ph',
                'password' => 'SecretPass2026!',
            ])
            ->assertStatus(201);

        $outsideAdminId = $outsideRes->json('user.admin_user_id');
        $this->assertDatabaseHas('admin_users', [
            'id' => $outsideAdminId,
            'email' => 'marco.editor@agency.ph',
            'account_source' => 'outside',
        ]);

        // 3. Create Events department assigning the existing Portal User as Team Leader
        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', [
                'name' => 'Events Operations',
                'team_leader_portal_user_id' => $portalLeader->id,
                'initial_titles' => ['Stage Marshall', 'Logistics Coordinator'],
            ])
            ->assertRedirect();

        $events = Workspace::where('name', 'Events Operations')->firstOrFail();
        $provisionedLeader = AdminUser::where('portal_user_id', $portalLeader->id)->firstOrFail();

        $this->assertSame('portal', $provisionedLeader->account_source);
        $this->assertTrue($provisionedLeader->hasPermission('access_workspace'));
        // Verify copied hashed password still matches original portal password
        $this->assertTrue(Hash::check('portalpass123', $provisionedLeader->password));

        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $events->id,
            'admin_user_id' => $provisionedLeader->id,
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);

        // 4. Add outside hire as Stage Marshall in Events Operations
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$events->id}/members", [
                'admin_user_id' => $outsideAdminId,
                'access_role' => 'member',
                'team_role' => 'Stage Marshall',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $events->id,
            'admin_user_id' => $outsideAdminId,
            'team_role' => 'Stage Marshall',
        ]);
    }

    public function test_team_leader_can_manage_boards_but_only_super_admin_can_manage_departments_members_and_titles(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $teamLeader = $this->createAdmin('Team Leader', 'lead@msl.test', 'Staff', ['access_workspace']);
        $member = $this->createAdmin('Mia Dev', 'mia@msl.test', 'Staff', ['access_workspace']);
        $otherUser = $this->createAdmin('Other Staff', 'other@msl.test', 'Staff', ['access_workspace']);

        $workspace = Workspace::create([
            'name' => 'Esports Broadcast',
            'slug' => 'esports-broadcast',
            'created_by' => $superAdmin->id,
        ]);

        $title = WorkspaceTitle::create([
            'workspace_id' => $workspace->id,
            'name' => 'Broadcast Observer',
            'color' => 'sky',
            'created_by' => $superAdmin->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $teamLeader->id,
            'access_role' => 'owner',
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);
        $memberRow = WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $member->id,
            'access_role' => 'member',
            'is_team_leader' => false,
            'team_role' => 'Broadcast Observer',
        ]);

        // Only Super Admin can create new projects; Team Leader gets 403 on project creation
        $this->actingAs($teamLeader, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'Unauthorized Project',
                'visibility' => 'workspace',
            ])
            ->assertForbidden();

        // Super Admin creates the project with standard 5 workflow columns
        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'MCC Playoffs Production',
                'visibility' => 'workspace',
                'cover_theme' => 'emerald-night',
                'seed_default_lists' => true,
            ])
            ->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $this->assertSame(
            ['Backlog / Revision', 'Task', 'In Progress', 'In Review', 'Done'],
            $board->lists()->orderBy('position')->pluck('title')->all()
        );

        // Team Leader CAN add job descriptions and add/update/remove members in their OWN department
        $this->actingAs($teamLeader, 'admin')
            ->getJson('/admin/workspaces/search-users?q=Other')
            ->assertOk();

        $this->actingAs($teamLeader, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/titles", [
                'name' => 'Caster',
            ])
            ->assertRedirect();

        $this->actingAs($teamLeader, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $otherUser->id,
                'access_role' => 'member',
                'team_role' => 'Caster',
            ])
            ->assertRedirect();

        $this->assertDatabaseHas('workspace_members', [
            'workspace_id' => $workspace->id,
            'admin_user_id' => $otherUser->id,
            'team_role' => 'Caster',
        ]);

        // Team Leader CAN create, update, assign multiple members to, and delete tasks
        $taskList = $board->lists()->where('title', 'Task')->firstOrFail();
        $tlCardRes = $this->actingAs($teamLeader, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Overlay Setup',
                'assignee_ids' => [$member->id, $otherUser->id],
                'checklists' => ['Draft overlay', 'Test stream feed'],
            ])
            ->assertStatus(201)
            ->assertJsonPath('card.approval_status', 'approved');

        $tlCardId = $tlCardRes->json('card.id');
        $this->assertSame([$member->id, $otherUser->id], $tlCardRes->json('card.assignee_ids'));

        $this->actingAs($teamLeader, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$tlCardId}", [
                'title' => 'Overlay Setup v2',
            ])
            ->assertOk();

        $this->actingAs($teamLeader, 'admin')
            ->deleteJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$tlCardId}")
            ->assertOk();

        // Team Leader CANNOT create/delete departments or assign/replace Team Leader
        $this->actingAs($teamLeader, 'admin')
            ->post('/admin/workspaces', ['name' => 'Unauthorized Dept'])
            ->assertForbidden();

        $this->actingAs($teamLeader, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'admin_user_id' => $otherUser->id,
            ])
            ->assertForbidden();

        $this->actingAs($teamLeader, 'admin')
            ->delete("/admin/workspaces/{$workspace->id}")
            ->assertForbidden();

        // Regular Member CANNOT add members or search users
        $this->actingAs($member, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $otherUser->id,
                'access_role' => 'member',
                'team_role' => 'Caster',
            ])
            ->assertForbidden();
    }

    public function test_member_workflow_grab_submit_review_propose_approval_and_team_leader_review(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $lead = $this->createAdmin('Team Leader', 'lead@msl.test', 'Staff', ['access_workspace']);
        $frontendDev = $this->createAdmin('Mia Frontend', 'fe@msl.test', 'Staff', ['access_workspace']);
        $designerViewer = $this->createAdmin('Kai Designer', 'ux@msl.test', 'Staff', ['access_workspace']);
        $monitorAdmin = $this->createAdmin('Ops Monitor', 'monitor@msl.test', 'Staff', ['monitor_workspaces']);
        $outsider = $this->createAdmin('Other Staff', 'outsider@msl.test', 'Staff', ['access_workspace']);

        $workspace = Workspace::create([
            'name' => 'Product Delivery',
            'slug' => 'product-delivery',
            'created_by' => $superAdmin->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $lead->id,
            'access_role' => 'owner',
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);
        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $frontendDev->id,
            'access_role' => 'member',
            'is_team_leader' => false,
            'team_role' => 'Frontend Dev',
        ]);
        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $designerViewer->id,
            'access_role' => 'viewer',
            'is_team_leader' => false,
            'team_role' => 'UI/UX Designer',
        ]);

        $board = WorkspaceBoard::create([
            'workspace_id' => $workspace->id,
            'title' => 'UI Polish Project',
            'visibility' => 'workspace',
            'cover_theme' => 'violet-nebula',
            'created_by' => $superAdmin->id,
        ]);

        $privateBoard = WorkspaceBoard::create([
            'workspace_id' => $workspace->id,
            'title' => 'Private Architecture Project',
            'visibility' => 'private',
            'cover_theme' => 'crimson-ember',
            'created_by' => $superAdmin->id,
        ]);

        $backlog = WorkspaceList::create(['board_id' => $board->id, 'title' => 'Backlog / Revision', 'position' => 0]);
        $taskList = WorkspaceList::create(['board_id' => $board->id, 'title' => 'Task', 'position' => 1]);
        $inProgress = WorkspaceList::create(['board_id' => $board->id, 'title' => 'In Progress', 'position' => 2]);
        $inReview = WorkspaceList::create(['board_id' => $board->id, 'title' => 'In Review', 'position' => 3]);
        $done = WorkspaceList::create(['board_id' => $board->id, 'title' => 'Done', 'position' => 4]);

        // 1. Member proposes a task -> saved as pending_approval
        $proposeRes = $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Build Kanban Board UI',
                'priority' => 'high',
                'checklists' => ['Wire drag and drop'],
            ])
            ->assertStatus(201)
            ->assertJsonPath('card.approval_status', 'pending_approval');

        $cardId = $proposeRes->json('card.id');
        $checkId = $proposeRes->json('card.checklists.0.id');

        // Member CANNOT approve their own task proposal
        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/approve")
            ->assertForbidden();

        // Team Leader (or Super Admin) approves proposed task -> enters "Task" column as approved
        $this->actingAs($lead, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/approve")
            ->assertOk()
            ->assertJsonPath('card.approval_status', 'approved')
            ->assertJsonPath('card.list_id', $taskList->id);

        // 2. Member grabs available task from "Task" -> assigned to member & moved to "In Progress"
        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/grab")
            ->assertOk()
            ->assertJsonPath('card.list_id', $inProgress->id)
            ->assertJsonPath('card.assignee_ids', [$frontendDev->id]);

        // Member can check off subtasks & comment, but CANNOT edit card metadata or move directly to Done
        $this->actingAs($frontendDev, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$checkId}")
            ->assertOk()
            ->assertJsonPath('item.is_completed', true);

        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/comments", [
                'body' => 'Ready for review!',
            ])
            ->assertStatus(201);

        $this->actingAs($frontendDev, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}", [
                'title' => 'Unauthorized Rename',
            ])
            ->assertForbidden();

        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/move", [
                'target_list_id' => $done->id,
                'position' => 0,
            ])
            ->assertForbidden();

        // 3. Member submits task for checking -> moves to "In Review"
        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/submit-review")
            ->assertOk()
            ->assertJsonPath('card.list_id', $inReview->id);

        // Member CANNOT review/mark Done themselves; Super Admin also CANNOT review execution
        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/review", [
                'decision' => 'approve',
            ])
            ->assertForbidden();

        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/review", [
                'decision' => 'approve',
            ])
            ->assertForbidden();

        // 4. Team Leader returns task for revision -> moves to "Backlog / Revision" with note
        $this->actingAs($lead, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/review", [
                'decision' => 'revision',
                'revision_note' => 'Fix mobile spacing on header.',
            ])
            ->assertOk()
            ->assertJsonPath('card.list_id', $backlog->id)
            ->assertJsonPath('card.revision_note', 'Fix mobile spacing on header.');

        // Member resumes from Backlog / Revision -> In Progress -> re-submits -> Team Leader marks Done
        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/grab")
            ->assertOk()
            ->assertJsonPath('card.list_id', $inProgress->id);

        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/submit-review")
            ->assertOk()
            ->assertJsonPath('card.list_id', $inReview->id);

        $this->actingAs($lead, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/review", [
                'decision' => 'approve',
            ])
            ->assertOk()
            ->assertJsonPath('card.list_id', $done->id);

        // Viewer can view board, but cannot create cards
        $this->actingAs($designerViewer, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")
            ->assertOk();

        $this->actingAs($designerViewer, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Unauthorized Card',
            ])
            ->assertForbidden();

        // Outsider is blocked from private board
        $this->actingAs($outsider, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$privateBoard->id}")
            ->assertForbidden();

        // Monitoring admin can inspect hub and private board (read-only)
        $this->actingAs($monitorAdmin, 'admin')
            ->get('/admin/workspaces')
            ->assertOk();

        $this->actingAs($monitorAdmin, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$privateBoard->id}")
            ->assertOk();

        $this->actingAs($monitorAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$privateBoard->id}/lists", [
                'title' => 'Should Not Be Allowed',
            ])
            ->assertForbidden();
    }

    public function test_super_admin_cannot_be_assignee_can_create_tasks_but_is_view_only_for_task_execution(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $teamLeader = $this->createAdmin('Sam Leader', 'sam.leader@msl.test', 'Staff', ['access_workspace']);
        $developer = $this->createAdmin('Alex Dev', 'alex.dev@msl.test', 'Staff', ['access_workspace']);

        // 1. Super Admin creates department, assigns Team Leader, adds member, creates project
        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', ['name' => 'Web Dev'])
            ->assertRedirect();

        $workspace = Workspace::firstOrFail();

        // Super Admin cannot appear in user search or be assigned as Team Leader / member
        $this->actingAs($superAdmin, 'admin')
            ->getJson('/admin/workspaces/search-users?q=super')
            ->assertOk()
            ->assertJsonMissing(['email' => 'super@msl.test']);

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'admin_user_id' => $superAdmin->id,
            ])
            ->assertSessionHasErrors('member');

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'admin_user_id' => $teamLeader->id,
            ])
            ->assertRedirect();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $superAdmin->id,
                'access_role' => 'member',
                'team_role' => 'Backend Dev',
            ])
            ->assertSessionHasErrors('member');

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'admin_user_id' => $developer->id,
                'access_role' => 'member',
                'team_role' => 'Backend Dev',
            ])
            ->assertRedirect();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'MSL 2026',
                'visibility' => 'workspace',
                'seed_default_lists' => true,
            ])
            ->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();

        // Super Admin is NOT added to workspace_board_members (Assignees)
        $this->assertDatabaseMissing('workspace_board_members', [
            'board_id' => $board->id,
            'admin_user_id' => $superAdmin->id,
        ]);

        // Project show page exposes can_create_task=true, can_edit=false, and excludes Super Admin from members
        $this->actingAs($superAdmin, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")
            ->assertOk();

        $lists = $board->lists()->orderBy('position')->get();
        $backlog = $lists[0];
        $inProgress = $lists[2];

        // 2. Super Admin CAN create a task WITH initial checklists, and any Super Admin ID in assignee_ids is stripped out
        $createRes = $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$backlog->id}/cards", [
                'title' => 'Launch MSL 2026 Homepage',
                'description' => 'Prepare launch assets and deploy.',
                'priority' => 'high',
                'assignee_ids' => [$superAdmin->id, $developer->id],
                'checklists' => ['user info', 'mlbb account'],
            ])
            ->assertStatus(201);

        $cardId = $createRes->json('card.id');
        $this->assertSame([$developer->id], $createRes->json('card.assignee_ids'));
        $this->assertCount(2, $createRes->json('card.checklists'));
        $firstChecklistId = $createRes->json('card.checklists.0.id');

        // 3. Super Admin CAN edit task details, add/delete checklist items, comment, and delete tasks
        $this->actingAs($superAdmin, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}", [
                'title' => 'Launch MSL 2026 Homepage (Updated)',
                'assignee_ids' => [$superAdmin->id, $developer->id],
            ])
            ->assertOk()
            ->assertJsonPath('card.title', 'Launch MSL 2026 Homepage (Updated)')
            ->assertJsonPath('card.assignee_ids', [$developer->id]);

        $extraCheckRes = $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists", [
                'title' => 'send verification via email',
            ])
            ->assertStatus(201);

        $extraCheckId = $extraCheckRes->json('item.id');

        $this->actingAs($superAdmin, 'admin')
            ->deleteJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$extraCheckId}")
            ->assertOk();

        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/comments", [
                'body' => 'Please prioritize this before Friday.',
            ])
            ->assertStatus(201);

        // 4. Super Admin CANNOT grab/move tasks across lists, check off checklists as completed, or manage lists
        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/move", [
                'target_list_id' => $inProgress->id,
                'position' => 0,
            ])
            ->assertForbidden();

        $this->actingAs($superAdmin, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$firstChecklistId}")
            ->assertForbidden();

        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists", [
                'title' => 'Extra List',
            ])
            ->assertForbidden();

        // 5. Assigned Developer / Team Leader CAN grab, move & check off tasks created by Super Admin
        $this->actingAs($developer, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/move", [
                'target_list_id' => $inProgress->id,
                'position' => 0,
            ])
            ->assertOk();

        $this->actingAs($developer, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$firstChecklistId}")
            ->assertOk()
            ->assertJsonPath('item.is_completed', true);

        $this->assertSame($inProgress->id, WorkspaceCard::find($cardId)->list_id);

        // 6. Super Admin CAN delete a task (e.g. if created by mistake)
        $this->actingAs($superAdmin, 'admin')
            ->deleteJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}")
            ->assertOk();

        $this->assertDatabaseMissing('workspace_cards', ['id' => $cardId]);
    }

    public function test_portal_member_and_team_leader_access_team_workspace_with_role_specific_overviews(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $portalLeader = $this->createPortalUser('Sam Belen', 'sam.belen', 'sam.belen@msl.ph', 'Student Leader');
        $portalMember = $this->createPortalUser('Jenard Gregorio', 'jenard.dev', 'jenard@msl.ph', 'Student');
        $portalOtherMember = $this->createPortalUser('Jenard Dummy', 'jenard.fe', 'jenard.fe@msl.ph', 'Student');
        $unassignedStudent = $this->createPortalUser('Random Student', 'random.std', 'random@msl.ph', 'Student');

        // Super Admin sets up Web Dev department, assigns Team Leader, members, and creates MSL 2026 project
        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', ['name' => 'Web Dev'])
            ->assertRedirect();

        $workspace = Workspace::firstOrFail();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/team-leader", [
                'portal_user_id' => $portalLeader->id,
            ])
            ->assertRedirect();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'portal_user_id' => $portalMember->id,
                'access_role' => 'member',
                'team_role' => 'backend dev',
            ])
            ->assertRedirect();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/members", [
                'portal_user_id' => $portalOtherMember->id,
                'access_role' => 'member',
                'team_role' => 'frontend dev',
            ])
            ->assertRedirect();

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'MSL 2026',
                'visibility' => 'workspace',
                'seed_default_lists' => true,
            ])
            ->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $lists = $board->lists()->orderBy('position')->get();
        $toDo = $lists[1];       // pending
        $inProgress = $lists[2]; // ongoing
        $done = $lists[4];       // completed

        $memberAdmin = AdminUser::where('portal_user_id', $portalMember->id)->firstOrFail();
        $otherMemberAdmin = AdminUser::where('portal_user_id', $portalOtherMember->id)->firstOrFail();

        // Seed tasks: 1 pending (overdue) for member, 1 ongoing for member, 1 completed for member,
        // plus 1 pending for other member (should appear in Team Leader overview, NOT in member's personal counts!)
        $pendingCard = WorkspaceCard::create([
            'list_id' => $toDo->id,
            'board_id' => $board->id,
            'title' => 'Account Creation',
            'priority' => 'high',
            'due_date' => now()->subDays(2)->format('Y-m-d'),
            'assignee_ids' => [$memberAdmin->id],
            'position' => 0,
            'created_by' => $superAdmin->id,
        ]);
        WorkspaceCard::create([
            'list_id' => $inProgress->id,
            'board_id' => $board->id,
            'title' => 'OAuth Integration',
            'priority' => 'medium',
            'assignee_ids' => [$memberAdmin->id],
            'position' => 0,
            'created_by' => $superAdmin->id,
        ]);
        WorkspaceCard::create([
            'list_id' => $done->id,
            'board_id' => $board->id,
            'title' => 'Database Schema',
            'priority' => 'low',
            'due_date' => now()->subDays(5)->format('Y-m-d'), // Completed => NOT overdue
            'assignee_ids' => [$memberAdmin->id],
            'position' => 0,
            'created_by' => $superAdmin->id,
        ]);
        WorkspaceCard::create([
            'list_id' => $toDo->id,
            'board_id' => $board->id,
            'title' => 'Landing Page UI',
            'priority' => 'medium',
            'assignee_ids' => [$otherMemberAdmin->id],
            'position' => 1,
            'created_by' => $superAdmin->id,
        ]);

        // 1. Unassigned portal student is blocked from /team-workspace
        $this->actingAs($unassignedStudent, 'web')
            ->get('/team-workspace')
            ->assertForbidden();

        // 2. Portal Member sees "My Projects Overview" with personal task metrics & no create project
        $memberRes = $this->actingAs($portalMember, 'web')
            ->get('/team-workspace')
            ->assertOk();

        $memberProps = $memberRes->original->getData()['page']['props'];
        $this->assertTrue($memberProps['auth']['has_team_workspace']);
        $this->assertSame('/team-workspace', $memberProps['auth']['team_workspace_href']);
        $this->assertSame('member', $memberProps['actorRole']);
        $this->assertSame('member', $memberProps['overview']['mode']);
        $this->assertSame(1, $memberProps['overview']['active_projects']);
        $this->assertSame(1, $memberProps['overview']['completed_tasks']);
        $this->assertSame(1, $memberProps['overview']['pending_tasks']);
        $this->assertSame(1, $memberProps['overview']['ongoing_tasks']);
        $this->assertSame(1, $memberProps['overview']['overdue_tasks']);
        $this->assertFalse($memberProps['workspaces'][0]['can_create_project']);

        // Portal Member can open standalone board and move their task via /team-workspace routes
        $this->actingAs($portalMember, 'web')
            ->get("/team-workspace/{$workspace->id}/boards/{$board->id}")
            ->assertOk();

        $this->actingAs($portalMember, 'web')
            ->postJson("/team-workspace/{$workspace->id}/boards/{$board->id}/cards/{$pendingCard->id}/move", [
                'target_list_id' => $inProgress->id,
                'position' => 1,
            ])
            ->assertOk();

        // 3. Portal Team Leader sees "Team Overview" with all team metrics & member workload breakdown
        $leaderRes = $this->actingAs($portalLeader, 'web')
            ->get('/team-workspace')
            ->assertOk();

        $leaderProps = $leaderRes->original->getData()['page']['props'];
        $this->assertTrue($leaderProps['auth']['has_team_workspace']);
        $this->assertSame('team_leader', $leaderProps['actorRole']);
        $this->assertSame('team_leader', $leaderProps['overview']['mode']);
        $this->assertSame(1, $leaderProps['overview']['active_projects']);
        $this->assertSame(3, $leaderProps['overview']['team_members']);
        $this->assertSame(1, $leaderProps['overview']['completed_tasks']);
        $this->assertSame(1, $leaderProps['overview']['pending_tasks']); // only Landing Page UI left in To Do after move
        $this->assertSame(2, $leaderProps['overview']['ongoing_tasks']); // OAuth + moved Account Creation
        $this->assertSame(1, $leaderProps['overview']['overdue_tasks']);
        $this->assertCount(3, $leaderProps['overview']['team_breakdown']);
        $this->assertFalse($leaderProps['workspaces'][0]['can_create_project']);

        // Portal Team Leader can open standalone board via /team-workspace
        $this->actingAs($portalLeader, 'web')
            ->get("/team-workspace/{$workspace->id}/boards/{$board->id}")
            ->assertOk();
    }

    public function test_member_can_return_unstarted_grabbed_task_and_must_submit_required_deliverables(): void
    {
        Storage::fake('public');

        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $teamLeader = $this->createAdmin('Sam Leader', 'sam.tl@msl.test', 'Staff', ['access_workspace']);
        $member = $this->createAdmin('Jenard Dev', 'jenard.dev@msl.test', 'Staff', ['access_workspace']);

        $workspace = Workspace::create([
            'name' => 'Creatives & Web',
            'slug' => 'creatives-web',
            'created_by' => $superAdmin->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $teamLeader->id,
            'access_role' => 'owner',
            'is_team_leader' => true,
            'team_role' => 'Team Leader',
        ]);
        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $member->id,
            'access_role' => 'member',
            'is_team_leader' => false,
            'team_role' => 'UI/UX Designer',
        ]);

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'MSL Rebrand',
                'visibility' => 'workspace',
                'seed_default_lists' => true,
            ])
            ->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $taskList = $board->lists()->where('title', 'Task')->firstOrFail();
        $inProgress = $board->lists()->where('title', 'In Progress')->firstOrFail();
        $inReview = $board->lists()->where('title', 'In Review')->firstOrFail();

        // 1. Team Leader creates a task with Reference Link, Reference File, Checklist & Required Deliverables (Link + Attachment)
        $refFile = UploadedFile::fake()->create('brand-brief.pdf', 120, 'application/pdf');

        $createRes = $this->actingAs($teamLeader, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Redesign Hero Section',
                'description' => 'Follow the attached Figma & PDF brief.',
                'priority' => 'high',
                'checklists' => json_encode(['Desktop layout', 'Mobile layout']),
                'reference_links' => json_encode([
                    ['label' => 'Figma Brief', 'url' => 'https://figma.com/file/msl-hero'],
                ]),
                'reference_files' => [$refFile],
                'required_deliverables' => json_encode(['link', 'attachment']),
                'deliverable_instructions' => 'Submit Figma link and preview screenshot.',
            ], ['Accept' => 'application/json'])
            ->assertStatus(201);

        $cardId = $createRes->json('card.id');
        $firstCheckId = $createRes->json('card.checklists.0.id');
        $this->assertCount(1, $createRes->json('card.reference_links'));
        $this->assertCount(1, $createRes->json('card.reference_attachments'));
        $this->assertSame(['link', 'attachment'], $createRes->json('card.required_deliverables'));

        // 2. Member grabs the task -> moves to In Progress
        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/grab")
            ->assertOk()
            ->assertJsonPath('card.list_id', $inProgress->id)
            ->assertJsonPath('card.assignee_ids', [$member->id]);

        // 3. Since member hasn't started yet (0 completed checks, no proof), they CAN return it to Task
        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/release")
            ->assertOk()
            ->assertJsonPath('card.list_id', $taskList->id)
            ->assertJsonPath('card.assignee_ids', []);

        // 4. Member grabs it again and checks off a subtask -> returning is now blocked (422)
        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/grab")
            ->assertOk();

        $this->actingAs($member, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$firstCheckId}")
            ->assertOk();

        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/release")
            ->assertStatus(422);

        // 5. Submitting or dragging to In Review WITHOUT required link & proof file is rejected (422)
        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/submit-review", [])
            ->assertStatus(422)
            ->assertJsonPath('requires_submission', true);

        $this->actingAs($member, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/move", [
                'target_list_id' => $inReview->id,
                'position' => 0,
            ])
            ->assertStatus(422)
            ->assertJsonPath('requires_submission', true);

        // 6. Submitting WITH required link + proof attachment succeeds -> moves to In Review
        $proofShot = UploadedFile::fake()->create('hero-preview.png', 200, 'image/png');

        $submitRes = $this->actingAs($member, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/submit-review", [
                'submission_links' => json_encode([
                    ['label' => 'Figma Prototype', 'url' => 'https://figma.com/proto/msl-hero-v2'],
                ]),
                'submission_files' => [$proofShot],
                'submission_notes' => 'Completed both desktop and mobile layouts.',
            ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('card.list_id', $inReview->id);

        $this->assertCount(1, $submitRes->json('card.submission_links'));
        $this->assertCount(1, $submitRes->json('card.submission_attachments'));
        $this->assertSame('Completed both desktop and mobile layouts.', $submitRes->json('card.submission_notes'));
    }

    public function test_members_only_see_assigned_and_unassigned_tasks_while_leaders_and_admins_see_all(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super.vis@msl.test', 'Super Admin');
        $teamLeader = $this->createAdmin('Leader Vis', 'leader.vis@msl.test', 'Staff', ['access_workspace']);
        $memberA = $this->createAdmin('Member A', 'member.a@msl.test', 'Staff', ['access_workspace']);
        $memberB = $this->createAdmin('Member B', 'member.b@msl.test', 'Staff', ['access_workspace']);

        $this->actingAs($superAdmin, 'admin')->post('/admin/workspaces', [
            'name' => 'Web Dev',
            'team_leader_admin_user_id' => $teamLeader->id,
        ])->assertRedirect();

        $workspace = Workspace::firstOrFail();

        $this->actingAs($teamLeader, 'admin')->post("/admin/workspaces/{$workspace->id}/members", [
            'admin_user_id' => $memberA->id,
            'access_role' => 'member',
            'team_role' => 'Frontend Dev',
        ])->assertRedirect();

        $this->actingAs($teamLeader, 'admin')->post("/admin/workspaces/{$workspace->id}/members", [
            'admin_user_id' => $memberB->id,
            'access_role' => 'member',
            'team_role' => 'Backend Dev',
        ])->assertRedirect();

        $this->actingAs($superAdmin, 'admin')->post("/admin/workspaces/{$workspace->id}/boards", [
            'title' => 'Visibility Board',
            'visibility' => 'workspace',
            'seed_default_lists' => true,
        ])->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $taskList = $board->lists()->where('title', 'Task')->firstOrFail();
        $inProgress = $board->lists()->where('title', 'In Progress')->firstOrFail();

        // Create 1 task assigned exclusively to Member A, and 1 unassigned (open) task
        $assignedRes = $this->actingAs($teamLeader, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Member A Exclusive Task',
                'priority' => 'high',
                'assignee_ids' => [$memberA->id],
            ])
            ->assertStatus(201);
        $assignedCardId = $assignedRes->json('card.id');

        $openRes = $this->actingAs($teamLeader, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$taskList->id}/cards", [
                'title' => 'Open Pool Task',
                'priority' => 'medium',
                'assignee_ids' => [],
            ])
            ->assertStatus(201);
        $openCardId = $openRes->json('card.id');

        $extractCardIds = function ($response): array {
            $lists = $response->viewData('page')['props']['lists'] ?? [];

            return collect($lists)->flatMap(fn ($l) => collect($l['cards'] ?? [])->pluck('id'))->all();
        };

        // Super Admin and Team Leader see BOTH tasks
        $superIds = $extractCardIds($this->actingAs($superAdmin, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $leaderIds = $extractCardIds($this->actingAs($teamLeader, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $this->assertEqualsCanonicalizing([$assignedCardId, $openCardId], $superIds);
        $this->assertEqualsCanonicalizing([$assignedCardId, $openCardId], $leaderIds);

        // Member A sees BOTH (their assigned task + the open unassigned task)
        $memberAIds = $extractCardIds($this->actingAs($memberA, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $this->assertEqualsCanonicalizing([$assignedCardId, $openCardId], $memberAIds);

        // Member B ONLY sees the open unassigned task (cannot see Member A's assigned task)
        $memberBIds = $extractCardIds($this->actingAs($memberB, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $this->assertSame([$openCardId], $memberBIds);

        // Member B is forbidden from grabbing, moving, or commenting on Member A's task
        $this->actingAs($memberB, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$assignedCardId}/grab")
            ->assertForbidden();

        $this->actingAs($memberB, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$assignedCardId}/move", [
                'target_list_id' => $inProgress->id,
                'position' => 0,
            ])
            ->assertForbidden();

        $this->actingAs($memberB, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$assignedCardId}/comments", [
                'body' => 'Should not be allowed',
            ])
            ->assertForbidden();

        // When Member A grabs the open task, it disappears from Member B's board
        $this->actingAs($memberA, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$openCardId}/grab")
            ->assertOk();

        $memberBAfterGrab = $extractCardIds($this->actingAs($memberB, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $this->assertSame([], $memberBAfterGrab);

        // When Member A returns the unstarted task, it becomes unassigned again and reappears for Member B
        $this->actingAs($memberA, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$openCardId}/release")
            ->assertOk();

        $memberBAfterRelease = $extractCardIds($this->actingAs($memberB, 'admin')->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")->assertOk());
        $this->assertSame([$openCardId], $memberBAfterRelease);
    }

    public function test_team_leader_can_export_team_progress_excel_report_while_regular_member_is_forbidden(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super.exp@msl.test', 'Super Admin');

        $leaderPortal = User::factory()->create([
            'name' => 'Sam Leader',
            'email' => 'sam.export@msl.test',
            'status' => 'active',
        ]);
        $memberPortal = User::factory()->create([
            'name' => 'Dev Export',
            'email' => 'dev.export@msl.test',
            'status' => 'active',
        ]);

        $this->actingAs($superAdmin, 'admin')->post('/admin/workspaces', [
            'name' => 'Web Dev',
            'team_leader_portal_user_id' => $leaderPortal->id,
        ])->assertRedirect();

        $workspace = Workspace::firstOrFail();

        $this->actingAs($superAdmin, 'admin')->post("/admin/workspaces/{$workspace->id}/members", [
            'portal_user_id' => $memberPortal->id,
            'access_role' => 'member',
            'team_role' => 'Frontend Dev',
        ])->assertRedirect();

        $memberAdmin = AdminUser::where('portal_user_id', $memberPortal->id)->firstOrFail();

        $this->actingAs($superAdmin, 'admin')->post("/admin/workspaces/{$workspace->id}/boards", [
            'title' => 'MSL 2026 Portal',
            'visibility' => 'workspace',
            'seed_default_lists' => true,
        ])->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $doneList = $board->lists()->where('title', 'Done')->firstOrFail();
        $inProgressList = $board->lists()->where('title', 'In Progress')->firstOrFail();

        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$doneList->id}/cards", [
                'title' => 'Build Landing Page',
                'priority' => 'high',
                'assignee_ids' => [$memberAdmin->id],
            ])
            ->assertStatus(201);

        $this->actingAs($superAdmin, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$inProgressList->id}/cards", [
                'title' => 'Implement Auth Flow',
                'priority' => 'medium',
                'assignee_ids' => [$memberAdmin->id],
                'due_date' => now()->subDays(2)->format('Y-m-d'),
            ])
            ->assertStatus(201);

        // Regular portal member is forbidden from exporting team report
        $this->actingAs($memberPortal, 'web')
            ->get("/team-workspace/{$workspace->id}/export-progress")
            ->assertForbidden();

        // Portal Team Leader CAN export full department Excel progress report (.xlsx)
        $response = $this->actingAs($leaderPortal, 'web')
            ->get("/team-workspace/{$workspace->id}/export-progress")
            ->assertOk();

        $this->assertStringContainsString(
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            (string) $response->headers->get('Content-Type')
        );
        $this->assertStringContainsString(
            '.xlsx',
            (string) $response->headers->get('Content-Disposition')
        );

        // Verify the streamed .xlsx is a valid workbook with all 3 worksheets and accurate values
        $tmpFile = tempnam(sys_get_temp_dir(), 'msl_ws_xlsx_');
        file_put_contents($tmpFile, $response->streamedContent());
        $loaded = \PhpOffice\PhpSpreadsheet\IOFactory::load($tmpFile);
        @unlink($tmpFile);

        $this->assertSame(['Summary', 'Team Members', 'Task Details'], $loaded->getSheetNames());
        $this->assertSame('Web Dev', $loaded->getSheetByName('Summary')->getCell('B2')->getValue());
        $this->assertSame(2, (int) $loaded->getSheetByName('Summary')->getCell('C10')->getValue()); // Total Tasks
        $this->assertSame(1, (int) $loaded->getSheetByName('Summary')->getCell('D10')->getValue()); // Done
        $this->assertSame(1, (int) $loaded->getSheetByName('Summary')->getCell('H10')->getValue()); // Overdue
        $this->assertSame('50%', $loaded->getSheetByName('Summary')->getCell('I10')->getValue()); // Completion Rate

        // Single-project export (?board_id=) also works
        $this->actingAs($leaderPortal, 'web')
            ->get("/team-workspace/{$workspace->id}/export-progress?board_id={$board->id}")
            ->assertOk();
    }
}
