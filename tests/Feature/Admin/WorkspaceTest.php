<?php

namespace Tests\Feature\Admin;

use App\Models\AdminUser;
use App\Models\Workspace;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use App\Models\WorkspaceList;
use App\Models\WorkspaceMember;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WorkspaceTest extends TestCase
{
    use RefreshDatabase;

    private function createAdmin(string $name, string $email, string $role = 'Staff', array $permissions = []): AdminUser
    {
        return AdminUser::create([
            'name' => $name,
            'email' => $email,
            'password' => bcrypt('password123'),
            'role' => $role,
            'permissions' => $permissions,
        ]);
    }

    public function test_super_admin_can_create_workspace_assign_roles_and_create_themed_board(): void
    {
        $superAdmin = $this->createAdmin('Super Admin', 'super@msl.test', 'Super Admin');
        $backendDev = $this->createAdmin('Alex Backend', 'backend@msl.test', 'Staff', ['access_workspace']);

        $this->actingAs($superAdmin, 'admin')
            ->post('/admin/workspaces', [
                'name' => 'MSL Engineering',
                'description' => 'Core platform sprint workspace',
                'accent_color' => 'amber',
                'team_role' => 'Admin',
            ])
            ->assertRedirect();

        $workspace = Workspace::firstOrFail();
        $this->assertSame('MSL Engineering', $workspace->name);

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
            'team_role' => 'Backend Dev',
        ]);

        $this->actingAs($superAdmin, 'admin')
            ->post("/admin/workspaces/{$workspace->id}/boards", [
                'title' => 'Sprint 14 Roadmap',
                'visibility' => 'workspace',
                'cover_theme' => 'emerald-night',
                'seed_default_lists' => true,
            ])
            ->assertRedirect();

        $board = WorkspaceBoard::firstOrFail();
        $this->assertSame('emerald-night', $board->cover_theme);
        $this->assertSame(5, $board->lists()->count());
    }

    public function test_member_can_use_kanban_but_cannot_manage_workspace_and_viewer_is_read_only(): void
    {
        $lead = $this->createAdmin('Team Lead', 'lead@msl.test', 'Staff', ['access_workspace', 'manage_workspaces']);
        $frontendDev = $this->createAdmin('Mia Frontend', 'fe@msl.test', 'Staff', ['access_workspace']);
        $designerViewer = $this->createAdmin('Kai Designer', 'ux@msl.test', 'Staff', ['access_workspace']);

        $workspace = Workspace::create([
            'name' => 'Product Delivery',
            'slug' => 'product-delivery',
            'created_by' => $lead->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $lead->id,
            'access_role' => 'owner',
            'team_role' => 'Team Lead',
        ]);
        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $frontendDev->id,
            'access_role' => 'member',
            'team_role' => 'Frontend Dev',
        ]);
        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $designerViewer->id,
            'access_role' => 'viewer',
            'team_role' => 'UI/UX Designer',
        ]);

        $board = WorkspaceBoard::create([
            'workspace_id' => $workspace->id,
            'title' => 'UI Polish Board',
            'visibility' => 'workspace',
            'cover_theme' => 'violet-nebula',
            'created_by' => $lead->id,
        ]);

        $todo = WorkspaceList::create(['board_id' => $board->id, 'title' => 'To Do', 'position' => 0]);
        $inProgress = WorkspaceList::create(['board_id' => $board->id, 'title' => 'In Progress', 'position' => 1]);

        // Member can create, update, move card, add checklist & comment
        $createRes = $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$todo->id}/cards", [
                'title' => 'Build Kanban Board UI',
                'priority' => 'high',
            ])
            ->assertStatus(201);

        $cardId = $createRes->json('card.id');

        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/move", [
                'target_list_id' => $inProgress->id,
                'position' => 0,
            ])
            ->assertOk();

        $this->assertSame($inProgress->id, WorkspaceCard::find($cardId)->list_id);

        $checkRes = $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists", [
                'title' => 'Wire drag and drop',
            ])
            ->assertStatus(201);

        $checkId = $checkRes->json('item.id');

        $this->actingAs($frontendDev, 'admin')
            ->patchJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/checklists/{$checkId}")
            ->assertOk()
            ->assertJsonPath('item.is_completed', true);

        $this->actingAs($frontendDev, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/cards/{$cardId}/comments", [
                'body' => 'Ready for UI/UX review!',
            ])
            ->assertStatus(201);

        // Member cannot delete workspace
        $this->actingAs($frontendDev, 'admin')
            ->delete("/admin/workspaces/{$workspace->id}")
            ->assertForbidden();

        // Viewer can open the board, but cannot create cards or lists
        $this->actingAs($designerViewer, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$board->id}")
            ->assertOk();

        $this->actingAs($designerViewer, 'admin')
            ->postJson("/admin/workspaces/{$workspace->id}/boards/{$board->id}/lists/{$todo->id}/cards", [
                'title' => 'Unauthorized Card',
            ])
            ->assertForbidden();
    }

    public function test_monitoring_admin_can_view_private_boards_while_non_member_is_blocked(): void
    {
        $owner = $this->createAdmin('Owner Lead', 'owner@msl.test', 'Staff', ['access_workspace', 'manage_workspaces']);
        $monitorAdmin = $this->createAdmin('Ops Monitor', 'monitor@msl.test', 'Staff', ['monitor_workspaces']);
        $outsider = $this->createAdmin('Other Dev', 'outsider@msl.test', 'Staff', ['access_workspace']);

        $workspace = Workspace::create([
            'name' => 'Secret R&D',
            'slug' => 'secret-rd',
            'created_by' => $owner->id,
        ]);

        WorkspaceMember::create([
            'workspace_id' => $workspace->id,
            'admin_user_id' => $owner->id,
            'access_role' => 'owner',
            'team_role' => 'Team Lead',
        ]);

        $privateBoard = WorkspaceBoard::create([
            'workspace_id' => $workspace->id,
            'title' => 'Private Architecture Board',
            'visibility' => 'private',
            'cover_theme' => 'crimson-ember',
            'created_by' => $owner->id,
        ]);

        // Outsider is blocked
        $this->actingAs($outsider, 'admin')
            ->get("/admin/workspaces/{$workspace->id}/boards/{$privateBoard->id}")
            ->assertForbidden();

        // Monitoring admin can inspect the hub and private board (read-only)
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
}
