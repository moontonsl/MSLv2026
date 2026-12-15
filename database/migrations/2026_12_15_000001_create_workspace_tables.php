<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('workspaces', function (Blueprint $table) {
            $table->id();
            $table->string('name', 160);
            $table->string('slug', 180)->unique();
            $table->text('description')->nullable();
            $table->string('accent_color', 32)->default('amber');
            $table->string('icon', 40)->default('kanban');
            $table->foreignId('created_by')->nullable()->constrained('admin_users')->nullOnDelete();
            $table->boolean('is_archived')->default(false);
            $table->timestamps();
        });

        Schema::create('workspace_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained('workspaces')->cascadeOnDelete();
            $table->foreignId('admin_user_id')->constrained('admin_users')->cascadeOnDelete();
            $table->string('access_role', 24)->default('member'); // owner | member | viewer
            $table->string('team_role', 48)->default('Backend Dev'); // Admin | Team Lead | Backend Dev | Frontend Dev | UI/UX Designer
            $table->timestamps();

            $table->unique(['workspace_id', 'admin_user_id'], 'workspace_members_unique');
        });

        Schema::create('workspace_boards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained('workspaces')->cascadeOnDelete();
            $table->string('title', 160);
            $table->text('description')->nullable();
            $table->string('visibility', 24)->default('workspace'); // workspace | private
            $table->string('cover_theme', 64)->default('gold-obsidian');
            $table->boolean('is_starred')->default(false);
            $table->boolean('is_archived')->default(false);
            $table->foreignId('created_by')->nullable()->constrained('admin_users')->nullOnDelete();
            $table->timestamps();
        });

        Schema::create('workspace_board_members', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('workspace_boards')->cascadeOnDelete();
            $table->foreignId('admin_user_id')->constrained('admin_users')->cascadeOnDelete();
            $table->string('access_role', 24)->default('member'); // owner | member | viewer
            $table->string('team_role', 48)->default('Backend Dev');
            $table->timestamps();

            $table->unique(['board_id', 'admin_user_id'], 'workspace_board_members_unique');
        });

        Schema::create('workspace_lists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('board_id')->constrained('workspace_boards')->cascadeOnDelete();
            $table->string('title', 140);
            $table->unsignedInteger('position')->default(0);
            $table->boolean('is_archived')->default(false);
            $table->timestamps();

            $table->index(['board_id', 'position']);
        });

        Schema::create('workspace_cards', function (Blueprint $table) {
            $table->id();
            $table->foreignId('list_id')->constrained('workspace_lists')->cascadeOnDelete();
            $table->foreignId('board_id')->constrained('workspace_boards')->cascadeOnDelete();
            $table->string('title', 200);
            $table->text('description')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->string('priority', 24)->default('medium'); // low | medium | high | urgent
            $table->json('labels')->nullable();
            $table->json('assignee_ids')->nullable();
            $table->dateTime('due_date')->nullable();
            $table->string('cover_color', 32)->nullable();
            $table->foreignId('created_by')->nullable()->constrained('admin_users')->nullOnDelete();
            $table->boolean('is_archived')->default(false);
            $table->timestamps();

            $table->index(['list_id', 'position']);
            $table->index(['board_id', 'is_archived']);
        });

        Schema::create('workspace_card_checklists', function (Blueprint $table) {
            $table->id();
            $table->foreignId('card_id')->constrained('workspace_cards')->cascadeOnDelete();
            $table->string('title', 255);
            $table->boolean('is_completed')->default(false);
            $table->unsignedInteger('position')->default(0);
            $table->timestamps();
        });

        Schema::create('workspace_card_comments', function (Blueprint $table) {
            $table->id();
            $table->foreignId('card_id')->constrained('workspace_cards')->cascadeOnDelete();
            $table->foreignId('admin_user_id')->constrained('admin_users')->cascadeOnDelete();
            $table->text('body');
            $table->timestamps();
        });

        Schema::create('workspace_activities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('workspace_id')->constrained('workspaces')->cascadeOnDelete();
            $table->foreignId('board_id')->nullable()->constrained('workspace_boards')->cascadeOnDelete();
            $table->foreignId('card_id')->nullable()->constrained('workspace_cards')->nullOnDelete();
            $table->foreignId('admin_user_id')->nullable()->constrained('admin_users')->nullOnDelete();
            $table->string('action', 120);
            $table->json('meta')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['board_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('workspace_activities');
        Schema::dropIfExists('workspace_card_comments');
        Schema::dropIfExists('workspace_card_checklists');
        Schema::dropIfExists('workspace_cards');
        Schema::dropIfExists('workspace_lists');
        Schema::dropIfExists('workspace_board_members');
        Schema::dropIfExists('workspace_boards');
        Schema::dropIfExists('workspace_members');
        Schema::dropIfExists('workspaces');
    }
};
