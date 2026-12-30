<?php

use App\Support\PhilippineRegions;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('users')) {
            return;
        }

        // 1. Bulk-update exact legacy numeric region IDs (fast set-based SQL)
        foreach (PhilippineRegions::LEGACY_ID_MAP as $legacyId => $canonical) {
            DB::table('users')
                ->where('region', (string) $legacyId)
                ->update(['region' => $canonical]);
        }

        // 2. Clean up known messy legacy region strings (e.g. "13 - Caraga", "09- ZAMBOANGA DEL SUR")
        $messyRegions = DB::table('users')
            ->whereNotNull('region')
            ->where('region', '!=', '')
            ->whereNotIn('region', PhilippineRegions::CANONICAL_REGIONS)
            ->distinct()
            ->pluck('region');

        foreach ($messyRegions as $raw) {
            $normalized = PhilippineRegions::normalize((string) $raw);
            if ($normalized !== null && $normalized !== $raw) {
                DB::table('users')
                    ->where('region', $raw)
                    ->update(['region' => $normalized]);
            }
        }

        // 3. Normalize any numeric / messy entries inside users.assigned_regions JSON column
        if (Schema::hasColumn('users', 'assigned_regions')) {
            DB::table('users')
                ->whereNotNull('assigned_regions')
                ->orderBy('id')
                ->select(['id', 'region', 'assigned_regions'])
                ->chunk(200, function ($rows): void {
                    foreach ($rows as $row) {
                        $decoded = json_decode((string) $row->assigned_regions, true);
                        if (! is_array($decoded)) {
                            continue;
                        }
                        $normalized = PhilippineRegions::normalizeList($decoded);
                        if ($normalized !== $decoded) {
                            DB::table('users')
                                ->where('id', $row->id)
                                ->update([
                                    'assigned_regions' => json_encode($normalized),
                                    'region' => $normalized[0] ?? PhilippineRegions::normalize($row->region),
                                ]);
                        }
                    }
                });
        }
    }

    public function down(): void
    {
        // Irreversible data normalization (legacy numeric region IDs -> canonical region names)
    }
};
