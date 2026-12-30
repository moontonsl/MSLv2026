<?php

namespace App\Support;

class PhilippineRegions
{
    /**
     * Canonical Philippine region labels matching `institutions.region`.
     *
     * @var array<int, string>
     */
    public const CANONICAL_REGIONS = [
        'NCR',
        'Region I',
        'Region II',
        'Region III',
        'Region IV-A',
        'Region IV-B',
        'Region V',
        'Region VI',
        'Region VII',
        'Region VIII',
        'Region IX',
        'Region X',
        'Region XI',
        'Region XII',
        'CARAGA',
        'CAR',
        'BARMM',
    ];

    /**
     * Verified numeric region ID mapping used in legacy MSL-1 `users.region`.
     *
     * @var array<string, string>
     */
    public const LEGACY_ID_MAP = [
        '1' => 'NCR',
        '2' => 'Region IV-A',
        '3' => 'Region III',
        '4' => 'Region VI',
        '5' => 'Region I',
        '6' => 'Region II',
        '7' => 'Region V',
        '8' => 'Region VII',
        '9' => 'Region VIII',
        '10' => 'Region IX',
        '11' => 'Region X',
        '12' => 'Region XI',
        '13' => 'Region XII',
        '14' => 'CAR',
        '15' => 'BARMM',
        '16' => 'CARAGA',
        '17' => 'Region IV-B',
    ];

    /**
     * Common aliases / messy strings mapped to canonical region names.
     *
     * @var array<string, string>
     */
    private const ALIAS_MAP = [
        'ncr' => 'NCR',
        'national capital region' => 'NCR',
        'metro manila' => 'NCR',
        'region i' => 'Region I',
        'region 1' => 'Region I',
        'ilocos' => 'Region I',
        'ilocos region' => 'Region I',
        'region ii' => 'Region II',
        'region 2' => 'Region II',
        'cagayan valley' => 'Region II',
        'region iii' => 'Region III',
        'region 3' => 'Region III',
        'central luzon' => 'Region III',
        'region iv-a' => 'Region IV-A',
        'region 4a' => 'Region IV-A',
        'region 4-a' => 'Region IV-A',
        'calabarzon' => 'Region IV-A',
        'region iv-b' => 'Region IV-B',
        'region 4b' => 'Region IV-B',
        'region 4-b' => 'Region IV-B',
        'mimaropa' => 'Region IV-B',
        'region v' => 'Region V',
        'region 5' => 'Region V',
        'bicol' => 'Region V',
        'bicol region' => 'Region V',
        'region vi' => 'Region VI',
        'region 6' => 'Region VI',
        'western visayas' => 'Region VI',
        'region vii' => 'Region VII',
        'region 7' => 'Region VII',
        'central visayas' => 'Region VII',
        'region viii' => 'Region VIII',
        'region 8' => 'Region VIII',
        'eastern visayas' => 'Region VIII',
        'region ix' => 'Region IX',
        'region 9' => 'Region IX',
        'zamboanga peninsula' => 'Region IX',
        'region x' => 'Region X',
        'region 10' => 'Region X',
        'northern mindanao' => 'Region X',
        'region xi' => 'Region XI',
        'region 11' => 'Region XI',
        'davao' => 'Region XI',
        'davao region' => 'Region XI',
        'region xii' => 'Region XII',
        'region 12' => 'Region XII',
        'soccsksargen' => 'Region XII',
        'region xiii' => 'CARAGA',
        'region 13' => 'CARAGA',
        'caraga' => 'CARAGA',
        'car' => 'CAR',
        'cordillera administrative region' => 'CAR',
        'barmm' => 'BARMM',
        'armm' => 'BARMM',
        'bangsamoro' => 'BARMM',
    ];

    /**
     * Normalize a raw region value (legacy numeric ID, messy string, or alias) into its canonical name.
     */
    public static function normalize(?string $value): ?string
    {
        $trimmed = trim((string) ($value ?? ''));
        if ($trimmed === '') {
            return null;
        }

        // Exact legacy numeric ID (e.g. "1" -> "NCR", "2" -> "Region IV-A")
        $unpaddedDigits = ltrim($trimmed, '0');
        if (ctype_digit($trimmed) && isset(self::LEGACY_ID_MAP[$unpaddedDigits])) {
            return self::LEGACY_ID_MAP[$unpaddedDigits];
        }

        // Exact canonical match (case-insensitive)
        $lower = mb_strtolower($trimmed);
        if (isset(self::ALIAS_MAP[$lower])) {
            return self::ALIAS_MAP[$lower];
        }

        // Known messy legacy strings (e.g. "13 - Caraga", "13-Caraga", "09- ZAMBOANGA DEL SUR")
        if (str_contains($lower, 'caraga')) {
            return 'CARAGA';
        }
        if (str_contains($lower, 'zamboanga')) {
            return 'Region IX';
        }
        if (str_contains($lower, 'calabarzon')) {
            return 'Region IV-A';
        }
        if (str_contains($lower, 'mimaropa')) {
            return 'Region IV-B';
        }
        if (str_contains($lower, 'barmm') || str_contains($lower, 'bangsamoro')) {
            return 'BARMM';
        }
        if (str_contains($lower, 'cordillera')) {
            return 'CAR';
        }
        if (str_contains($lower, 'national capital') || str_contains($lower, 'metro manila')) {
            return 'NCR';
        }

        return $trimmed;
    }

    /**
     * Normalize an array of region values into unique canonical names.
     *
     * @param  array<int, mixed>  $values
     * @return array<int, string>
     */
    public static function normalizeList(array $values): array
    {
        return collect($values)
            ->map(fn ($v) => self::normalize(is_scalar($v) ? (string) $v : null))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    /**
     * Return all raw database values (canonical + any legacy numeric ID) that map to a given canonical region.
     *
     * @return array<int, string>
     */
    public static function matchingRawValues(string $region): array
    {
        $canonical = self::normalize($region);
        if ($canonical === null) {
            return [];
        }

        $matches = [$canonical];
        foreach (self::LEGACY_ID_MAP as $legacyId => $mapped) {
            if ($mapped === $canonical) {
                $matches[] = (string) $legacyId;
            }
        }

        return array_values(array_unique($matches));
    }
}
