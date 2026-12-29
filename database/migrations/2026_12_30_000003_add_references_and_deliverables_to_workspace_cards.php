<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('workspace_cards')) {
            return;
        }

        Schema::table('workspace_cards', function (Blueprint $table) {
            if (! Schema::hasColumn('workspace_cards', 'reference_links')) {
                $table->json('reference_links')->nullable()->after('revision_note');
            }
            if (! Schema::hasColumn('workspace_cards', 'reference_attachments')) {
                $table->json('reference_attachments')->nullable()->after('reference_links');
            }
            if (! Schema::hasColumn('workspace_cards', 'required_deliverables')) {
                $table->json('required_deliverables')->nullable()->after('reference_attachments');
            }
            if (! Schema::hasColumn('workspace_cards', 'deliverable_instructions')) {
                $table->text('deliverable_instructions')->nullable()->after('required_deliverables');
            }
            if (! Schema::hasColumn('workspace_cards', 'submission_links')) {
                $table->json('submission_links')->nullable()->after('deliverable_instructions');
            }
            if (! Schema::hasColumn('workspace_cards', 'submission_attachments')) {
                $table->json('submission_attachments')->nullable()->after('submission_links');
            }
            if (! Schema::hasColumn('workspace_cards', 'submission_notes')) {
                $table->text('submission_notes')->nullable()->after('submission_attachments');
            }
            if (! Schema::hasColumn('workspace_cards', 'submitted_by')) {
                $table->unsignedBigInteger('submitted_by')->nullable()->after('submission_notes');
            }
            if (! Schema::hasColumn('workspace_cards', 'submitted_at')) {
                $table->timestamp('submitted_at')->nullable()->after('submitted_by');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('workspace_cards')) {
            return;
        }

        Schema::table('workspace_cards', function (Blueprint $table) {
            $cols = [];
            foreach ([
                'submitted_at',
                'submitted_by',
                'submission_notes',
                'submission_attachments',
                'submission_links',
                'deliverable_instructions',
                'required_deliverables',
                'reference_attachments',
                'reference_links',
            ] as $col) {
                if (Schema::hasColumn('workspace_cards', $col)) {
                    $cols[] = $col;
                }
            }
            if (! empty($cols)) {
                $table->dropColumn($cols);
            }
        });
    }
};
