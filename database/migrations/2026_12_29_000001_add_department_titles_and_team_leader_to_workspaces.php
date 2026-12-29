<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('workspace_titles')) {
            Schema::create('workspace_titles', function (Blueprint $table) {
                $table->id();
                $table->foreignId('workspace_id')->constrained('workspaces')->cascadeOnDelete();
                $table->string('name', 80);
                $table->string('color', 24)->default('sky');
                $table->foreignId('created_by')->nullable()->constrained('admin_users')->nullOnDelete();
                $table->timestamps();

                $table->unique(['workspace_id', 'name'], 'workspace_titles_unique');
            });
        }

        if (Schema::hasTable('workspace_members')) {
            Schema::table('workspace_members', function (Blueprint $table) {
                if (! Schema::hasColumn('workspace_members', 'is_team_leader')) {
                    $table->boolean('is_team_leader')->default(false)->after('access_role');
                }
                $table->string('team_role', 80)->default('Member')->change();
            });

            // Backfill existing Team Lead rows safely
            DB::table('workspace_members')
                ->whereIn('team_role', ['Team Lead', 'Team Leader'])
                ->update([
                    'is_team_leader' => true,
                    'team_role' => 'Team Leader',
                ]);
        }

        if (Schema::hasTable('workspace_board_members')) {
            Schema::table('workspace_board_members', function (Blueprint $table) {
                $table->string('team_role', 80)->default('Member')->change();
            });
        }

        if (Schema::hasTable('admin_users')) {
            Schema::table('admin_users', function (Blueprint $table) {
                if (! Schema::hasColumn('admin_users', 'portal_user_id')) {
                    $table->unsignedBigInteger('portal_user_id')->nullable()->after('id')->index();
                }
                if (! Schema::hasColumn('admin_users', 'account_source')) {
                    $table->string('account_source', 24)->default('admin')->after('role');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('admin_users')) {
            Schema::table('admin_users', function (Blueprint $table) {
                if (Schema::hasColumn('admin_users', 'account_source')) {
                    $table->dropColumn('account_source');
                }
                if (Schema::hasColumn('admin_users', 'portal_user_id')) {
                    $table->dropColumn('portal_user_id');
                }
            });
        }

        if (Schema::hasTable('workspace_members') && Schema::hasColumn('workspace_members', 'is_team_leader')) {
            Schema::table('workspace_members', function (Blueprint $table) {
                $table->dropColumn('is_team_leader');
            });
        }

        Schema::dropIfExists('workspace_titles');
    }
};
