<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'ml_avatar')) {
            Schema::table('users', function (Blueprint $table) {
                $table->text('ml_avatar')->nullable()->change();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'ml_avatar')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('ml_avatar', 255)->nullable()->change();
            });
        }
    }
};
