<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('award_nominations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('ml_id', 64)->index();
            $table->string('ml_server', 32)->nullable();
            $table->string('ml_ign', 120)->nullable();
            $table->string('award_id', 120)->index();
            $table->string('award_type', 32)->index(); // 'organization' | 'individual'
            $table->string('nominator_name', 255);
            $table->string('nominee_name', 255);
            $table->text('reason');
            $table->timestamps();

            $table->unique(['ml_id', 'award_id', 'nominee_name'], 'award_nominations_ml_award_nominee_unique');
        });

        Schema::create('award_nominees', function (Blueprint $table) {
            $table->id();
            $table->string('category', 120)->index(); // 'organization-of-the-year' | 'student-talent-of-the-year'
            $table->string('type', 32)->default('organization'); // 'organization' | 'individual'
            $table->string('name', 255);
            $table->string('school', 255)->nullable();
            $table->string('image_path', 500)->nullable();
            $table->unsignedInteger('sort_order')->default(0);
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });

        Schema::create('award_votes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('ml_id', 64)->index();
            $table->string('ml_server', 32)->nullable();
            $table->string('ml_ign', 120)->nullable();
            $table->string('category', 120)->index();
            $table->foreignId('nominee_id')->nullable()->constrained('award_nominees')->nullOnDelete();
            $table->string('nominee_key', 120)->nullable();
            $table->string('nominee_name', 255);
            $table->timestamps();

            $table->unique(['ml_id', 'category'], 'award_votes_ml_category_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('award_votes');
        Schema::dropIfExists('award_nominees');
        Schema::dropIfExists('award_nominations');
    }
};
