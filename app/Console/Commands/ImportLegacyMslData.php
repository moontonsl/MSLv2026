<?php

namespace App\Console\Commands;

use Carbon\Carbon;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ImportLegacyMslData extends Command
{
    protected $signature = 'msl:import-legacy
        {--users= : Path to users.sql (defaults to base_path/users.sql)}
        {--news= : Path to msl_news_data.sql (defaults to base_path/msl_news_data.sql)}
        {--only=all : Import target: all, users, or news}
        {--fresh : Truncate existing users and/or msl_news_data before importing (never touches admin_users)}
        {--fix-whitespace : Trim leading/trailing spaces on already-imported users and msl_news_data columns}';

    protected $description = 'Import legacy MSL-1 registered users and news articles from phpMyAdmin SQL dumps into MSLv2026.';

    public function handle(): int
    {
        ini_set('memory_limit', '512M');

        $only = strtolower((string) $this->option('only'));
        $fresh = (bool) $this->option('fresh');
        $usersPath = $this->option('users') ?: base_path('users.sql');
        $newsPath = $this->option('news') ?: base_path('msl_news_data.sql');

        if ((bool) $this->option('fix-whitespace')) {
            $this->fixImportedWhitespace();
            return self::SUCCESS;
        }

        if (!in_array($only, ['all', 'users', 'news'], true)) {
            $this->error('Invalid --only option. Use all, users, or news.');
            return self::FAILURE;
        }

        if ($only === 'all' || $only === 'users') {
            if (!is_file($usersPath)) {
                $this->error("Users SQL file not found: {$usersPath}");
                return self::FAILURE;
            }
            $this->importUsers($usersPath, $fresh);
        }

        if ($only === 'all' || $only === 'news') {
            if (!is_file($newsPath)) {
                $this->error("News SQL file not found: {$newsPath}");
                return self::FAILURE;
            }
            $this->importNews($newsPath, $fresh);
        }

        return self::SUCCESS;
    }

    private function importUsers(string $path, bool $fresh): void
    {
        $this->info("Parsing users from {$path}...");

        if ($fresh) {
            $this->warn('Clearing existing `users` table (--fresh)...');
            Schema::disableForeignKeyConstraints();
            DB::table('users')->truncate();
            Schema::enableForeignKeyConstraints();
        }

        $existingEmails = [];
        $existingUsernames = [];
        $existingMlIds = [];

        if (!$fresh) {
            foreach (DB::table('users')->select('email', 'username', 'ml_id')->cursor() as $row) {
                if ($row->email) $existingEmails[strtolower($row->email)] = true;
                if ($row->username) $existingUsernames[strtolower($row->username)] = true;
                if ($row->ml_id) $existingMlIds[(string) $row->ml_id] = true;
            }
        }

        $batch = [];
        $inserted = 0;
        $skipped = 0;
        $dupMlIdsCleared = 0;
        $totalParsed = 0;

        foreach ($this->streamSqlTuples($path, 'users') as $cols) {
            $totalParsed++;
            if (count($cols) < 49) {
                $skipped++;
                continue;
            }

            $email = trim((string) ($cols[2] ?? ''));
            $username = trim((string) ($cols[12] ?? ''));
            $mlId = trim((string) ($cols[11] ?? ''));

            if ($email === '') {
                $skipped++;
                continue;
            }

            $emailKey = strtolower($email);
            if (isset($existingEmails[$emailKey])) {
                $skipped++;
                continue;
            }
            $existingEmails[$emailKey] = true;

            if ($username !== '') {
                $userKey = strtolower($username);
                if (isset($existingUsernames[$userKey])) {
                    $username = $username . '_' . $cols[0];
                }
                $existingUsernames[strtolower($username)] = true;
            } else {
                $username = null;
            }

            if ($mlId !== '') {
                if (isset($existingMlIds[$mlId])) {
                    $mlId = null;
                    $dupMlIdsCleared++;
                } else {
                    $existingMlIds[$mlId] = true;
                }
            } else {
                $mlId = null;
            }

            $firstName = trim((string) ($cols[1] ?? ''));
            $surname = trim((string) ($cols[16] ?? ($cols[17] ?? '')));
            $suffix = trim((string) ($cols[18] ?? ''));
            $fullName = trim(implode(' ', array_filter([$firstName, $surname, $suffix], fn ($v) => $v !== '')));
            if ($fullName === '') {
                $fullName = $firstName !== '' ? $firstName : $email;
            }

            $rawGender = strtolower(trim((string) ($cols[21] ?? '')));
            $gender = match ($rawGender) {
                'male' => 'male',
                'female' => 'female',
                'other', 'prefer not to say' => 'other',
                default => null,
            };

            $state = trim((string) ($cols[42] ?? ''));
            $legacyStatus = strtolower(trim((string) ($cols[15] ?? '')));
            $status = match ($state) {
                'Verified' => 'active',
                'Renew' => 'renewal-required',
                'New' => 'pending-review',
                'Blocked' => 'blocked',
                'Disabled' => 'inactive',
                default => $legacyStatus === 'active' ? 'active' : 'inactive',
            };

            $rawRole = trim((string) ($cols[40] ?? ''));
            $userType = match ($rawRole) {
                'SL' => 'Student Leader',
                'Regional Admin' => 'Regional Admin',
                'Super Admin', 'Core Admin' => 'Core Admin',
                'Student', 'user', '' => 'Student',
                default => $rawRole,
            };

            $createdAt = $this->normalizeTimestamp($cols[9] ?? null) ?? now()->format('Y-m-d H:i:s');
            $updatedAt = $this->normalizeTimestamp($cols[10] ?? null) ?? $createdAt;
            $verifiedDate = $this->normalizeTimestamp($cols[47] ?? null);
            $renewDate = $this->normalizeTimestamp($cols[48] ?? null);
            $emailVerifiedAt = $this->normalizeTimestamp($cols[5] ?? null) ?? $verifiedDate;
            $birthday = $this->normalizeDate($cols[19] ?? null);
            $age = is_numeric($cols[20] ?? null) ? (int) $cols[20] : null;

            $batch[] = [
                'name' => $this->truncate($fullName, 255),
                'first_name' => $this->truncate($firstName !== '' ? $firstName : null, 255),
                'surname' => $this->truncate($surname !== '' ? $surname : null, 255),
                'suffix' => $this->truncate($suffix !== '' ? $suffix : null, 255),
                'email' => $this->truncate($email, 255),
                'email_verified_at' => $emailVerifiedAt,
                'password' => trim((string) $cols[7]),
                'remember_token' => $this->truncate($cols[8] ?? null, 100),
                'username' => $this->truncate($username, 255),
                'ml_id' => $this->truncate($mlId, 255),
                'ml_server' => $this->truncate($cols[13] ?? null, 255),
                'ml_ign' => $this->truncate($cols[14] ?? null, 255),
                'ml_rank' => $this->truncate($cols[38] ?? null, 255),
                'is_mlbb_verified' => $mlId !== null ? 1 : 0,
                'status' => $status,
                'rejection_reason' => $cols[43] ?? null,
                'birthday' => $birthday,
                'age' => $age,
                'gender' => $gender,
                'contact_number' => $this->truncate($cols[22] ?? null, 255),
                'facebook_link' => $this->truncate($cols[23] ?? null, 255),
                'course' => $this->truncate($cols[24] ?? null, 255),
                'university' => $this->truncate($cols[25] ?? null, 255),
                'year_level' => $this->truncate($cols[26] ?? null, 255),
                'studentId' => $this->truncate($cols[29] ?? null, 255),
                'proofOfEnrollment' => $this->truncate($cols[30] ?? null, 255),
                'region' => $this->truncate($cols[31] ?? null, 255),
                'island' => $this->truncate($cols[32] ?? null, 255),
                'squadAbbreviation' => $this->truncate($cols[33] ?? null, 255),
                'squadName' => $this->truncate($cols[34] ?? null, 255),
                'inGameRole' => $this->truncate($cols[36] ?? null, 255),
                'mainHero' => $this->truncate($cols[37] ?? null, 255),
                'user_type' => $this->truncate($userType, 255),
                'renewal_requested_at' => $state === 'Renew' ? ($renewDate ?? $updatedAt) : null,
                'renewal_approved_at' => $state === 'Verified' ? $verifiedDate : null,
                'created_at' => $createdAt,
                'updated_at' => $updatedAt,
            ];

            if (count($batch) >= 500) {
                DB::table('users')->insert($batch);
                $inserted += count($batch);
                $batch = [];
            }
        }

        if (!empty($batch)) {
            DB::table('users')->insert($batch);
            $inserted += count($batch);
        }

        $this->info("Users import complete: {$inserted} inserted, {$skipped} skipped (total parsed: {$totalParsed}, duplicate ml_id cleared: {$dupMlIdsCleared}).");
    }

    private function importNews(string $path, bool $fresh): void
    {
        $this->info("Parsing news from {$path}...");

        if ($fresh) {
            $this->warn('Clearing existing `msl_news_data` table (--fresh)...');
            DB::table('msl_news_data')->truncate();
        }

        $existingCanonicals = DB::table('msl_news_data')
            ->pluck('news_canonical')
            ->map(fn ($c) => strtolower((string) $c))
            ->flip()
            ->all();

        $inserted = 0;
        $skipped = 0;

        foreach ($this->streamSqlTuples($path, 'msl_news_data') as $cols) {
            if (count($cols) < 11) {
                $skipped++;
                continue;
            }

            $canonical = trim((string) ($cols[1] ?? ''));
            if ($canonical === '' || isset($existingCanonicals[strtolower($canonical)])) {
                $skipped++;
                continue;
            }
            $existingCanonicals[strtolower($canonical)] = true;

            $published = $this->normalizeTimestamp($cols[5] ?? null);
            $createdAt = $this->normalizeTimestamp($cols[11] ?? null) ?? $published ?? now()->format('Y-m-d H:i:s');
            $updatedAt = $this->normalizeTimestamp($cols[12] ?? null) ?? $createdAt;

            DB::table('msl_news_data')->insert([
                'news_canonical' => $this->truncate($canonical, 255),
                'news_state' => $this->truncate(trim((string) ($cols[2] ?? 'News')), 100),
                'news_title' => $this->truncate(trim((string) ($cols[3] ?? '')), 255),
                'news_subtitle' => $cols[4] ?? null,
                'news_published' => $published,
                'news_writer' => $this->truncate($cols[6] ?? null, 255),
                'news_img1' => $this->truncate($this->emptyToNull($cols[7] ?? null), 255),
                'news_img2' => $this->truncate($this->emptyToNull($cols[8] ?? null), 255),
                'news_img3' => $this->truncate($this->emptyToNull($cols[9] ?? null), 255),
                'news_content' => $cols[10] ?? null,
                'created_at' => $createdAt,
                'updated_at' => $updatedAt,
            ]);

            $inserted++;
        }

        $this->info("News import complete: {$inserted} inserted, {$skipped} skipped.");
    }

    /**
     * Generator that yields decoded value arrays for every tuple in INSERT INTO `{$table}` statements.
     *
     * @return \Generator<int, array<int, ?string>>
     */
    private function streamSqlTuples(string $path, string $table): \Generator
    {
        $text = file_get_contents($path);
        if ($text === false) {
            return;
        }

        $pattern = '/INSERT INTO `' . preg_quote($table, '/') . '`[^;]*?VALUES\s*/s';
        $offset = 0;
        $len = strlen($text);

        while (preg_match($pattern, $text, $match, PREG_OFFSET_CAPTURE, $offset)) {
            $i = $match[0][1] + strlen($match[0][0]);

            while ($i < $len) {
                $ch = $text[$i];
                if ($ch === '(') {
                    $i++;
                    $row = [];
                    $buf = '';
                    $inStr = false;
                    $wasStr = false;

                    while ($i < $len) {
                        $c = $text[$i];
                        if ($inStr) {
                            if ($c === '\\' && $i + 1 < $len) {
                                $next = $text[$i + 1];
                                $buf .= match ($next) {
                                    'n' => "\n",
                                    'r' => "\r",
                                    't' => "\t",
                                    '0' => "\0",
                                    default => $next,
                                };
                                $i += 2;
                                continue;
                            }
                            if ($c === "'") {
                                if ($i + 1 < $len && $text[$i + 1] === "'") {
                                    $buf .= "'";
                                    $i += 2;
                                    continue;
                                }
                                $inStr = false;
                                $i++;
                                continue;
                            }
                            $buf .= $c;
                            $i++;
                        } else {
                            if ($c === "'") {
                                $buf = '';
                                $inStr = true;
                                $wasStr = true;
                                $i++;
                            } elseif ($c === ',') {
                                $val = $wasStr ? $buf : trim($buf);
                                $row[] = (!$wasStr && strtoupper($val) === 'NULL') ? null : $val;
                                $buf = '';
                                $wasStr = false;
                                $i++;
                            } elseif ($c === ')') {
                                $val = $wasStr ? $buf : trim($buf);
                                $row[] = (!$wasStr && strtoupper($val) === 'NULL') ? null : $val;
                                $i++;
                                yield $row;
                                break;
                            } else {
                                $buf .= $c;
                                $i++;
                            }
                        }
                    }
                } elseif ($ch === ';') {
                    $offset = $i + 1;
                    break;
                } else {
                    $i++;
                }
            }

            if ($i >= $len) {
                break;
            }
        }
    }

    private function normalizeTimestamp(?string $value): ?string
    {
        if ($value === null) return null;
        $trimmed = trim($value);
        if ($trimmed === '' || str_starts_with($trimmed, '0000-00-00')) {
            return null;
        }
        try {
            return Carbon::parse($trimmed)->format('Y-m-d H:i:s');
        } catch (\Throwable) {
            return null;
        }
    }

    private function normalizeDate(?string $value): ?string
    {
        if ($value === null) return null;
        $trimmed = trim($value);
        if ($trimmed === '' || str_starts_with($trimmed, '0000-00-00')) {
            return null;
        }
        try {
            $parsed = Carbon::parse($trimmed);
            if ($parsed->year < 1920 || $parsed->year > 2026) {
                return null;
            }
            return $parsed->format('Y-m-d');
        } catch (\Throwable) {
            return null;
        }
    }

    private function emptyToNull(?string $value): ?string
    {
        if ($value === null) return null;
        $t = trim($value);
        return $t === '' ? null : $t;
    }

    private function truncate(?string $value, int $max): ?string
    {
        if ($value === null) return null;
        return mb_strlen($value) > $max ? mb_substr($value, 0, $max) : $value;
    }

    private function fixImportedWhitespace(): void
    {
        $userCols = [
            'password', 'remember_token', 'ml_server', 'ml_ign', 'ml_rank',
            'rejection_reason', 'contact_number', 'facebook_link', 'course',
            'university', 'year_level', 'studentId', 'proofOfEnrollment',
            'region', 'island', 'squadAbbreviation', 'squadName',
            'inGameRole', 'mainHero', 'user_type',
        ];

        $setClauses = array_map(
            fn (string $col) => "`{$col}` = CASE WHEN `{$col}` IS NULL THEN NULL ELSE TRIM(`{$col}`) END",
            $userCols
        );

        DB::statement('UPDATE `users` SET ' . implode(', ', $setClauses));

        $newsCols = ['news_canonical', 'news_state', 'news_title', 'news_subtitle', 'news_writer', 'news_img1', 'news_img2', 'news_img3', 'news_content'];
        $newsClauses = array_map(
            fn (string $col) => "`{$col}` = CASE WHEN `{$col}` IS NULL THEN NULL ELSE TRIM(`{$col}`) END",
            $newsCols
        );
        DB::statement('UPDATE `msl_news_data` SET ' . implode(', ', $newsClauses));

        $badPasswords = DB::table('users')
            ->where('password', 'not like', '$2y$%')
            ->where('password', 'not like', '$2a$%')
            ->where('password', 'not like', '$2b$%')
            ->count();

        $this->info("Whitespace trimmed on `users` and `msl_news_data`. Remaining non-bcrypt passwords: {$badPasswords}.");
    }
}
