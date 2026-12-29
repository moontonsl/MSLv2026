<?php

use App\Models\AdminUser;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('workspace_board_members')) {
            return;
        }

        $superAdminIds = Schema::hasTable('admin_users')
            ? AdminUser::all(['id', 'email', 'role'])
                ->filter(fn (AdminUser $user) => $user->isSuperAdmin())
                ->pluck('id')
                ->all()
            : [];

        DB::table('workspace_board_members')
            ->where(function ($query) use ($superAdminIds) {
                $query->whereRaw('LOWER(team_role) IN (?, ?, ?)', ['super admin', 'super_admin', 'core admin']);
                if (! empty($superAdminIds)) {
                    $query->orWhereIn('admin_user_id', $superAdminIds);
                }
            })
            ->delete();
    }

    public function down(): void
    {
        // Irreversible cleanup of legacy Super Admin assignee rows
    }
};
