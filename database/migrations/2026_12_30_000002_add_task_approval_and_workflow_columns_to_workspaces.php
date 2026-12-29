<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('workspace_cards')) {
            Schema::table('workspace_cards', function (Blueprint $table) {
                if (! Schema::hasColumn('workspace_cards', 'approval_status')) {
                    $table->string('approval_status', 24)->default('approved')->after('cover_color')->index();
                }
                if (! Schema::hasColumn('workspace_cards', 'approved_by')) {
                    $table->unsignedBigInteger('approved_by')->nullable()->after('approval_status')->index();
                }
                if (! Schema::hasColumn('workspace_cards', 'approved_at')) {
                    $table->timestamp('approved_at')->nullable()->after('approved_by');
                }
                if (! Schema::hasColumn('workspace_cards', 'revision_note')) {
                    $table->text('revision_note')->nullable()->after('approved_at');
                }
            });
        }

        // Standardize existing list names to the fixed workflow:
        // Backlog -> Backlog / Revision, To Do -> Task
        if (Schema::hasTable('workspace_lists')) {
            DB::table('workspace_lists')
                ->whereRaw('LOWER(title) = ?', ['backlog'])
                ->update(['title' => 'Backlog / Revision']);

            DB::table('workspace_lists')
                ->whereRaw('LOWER(title) = ?', ['to do'])
                ->update(['title' => 'Task']);
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('workspace_cards')) {
            Schema::table('workspace_cards', function (Blueprint $table) {
                $cols = [];
                foreach (['revision_note', 'approved_at', 'approved_by', 'approval_status'] as $col) {
                    if (Schema::hasColumn('workspace_cards', $col)) {
                        $cols[] = $col;
                    }
                }
                if (! empty($cols)) {
                    $table->dropColumn($cols);
                }
            });
        }
    }
};
