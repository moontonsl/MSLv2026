<?php

namespace App\Support;

use App\Models\Campus;
use App\Models\RegionAdmin;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;

/**
 * Campus Tournament roles.
 *
 * A role can come from two places. Admin promotions (Student Leader and
 * Regional Admin) only set `users.user_type`, together with the user's
 * `university` and, for Regional Admins, `assigned_regions` and
 * `regional_admin_schools`. Older or seeded accounts carry the role as a
 * `campus_affiliations` row or a `region_admins` row instead. Both are
 * honoured here, so promoted accounts reach the tournament pages without
 * any data backfill.
 */
class CampusTournamentAuthorization
{
    public function hasActiveStudentLeaderAffiliation(User $user): bool
    {
        return $user->status === 'active'
            && $this->activeStudentLeaderAffiliations($user)->exists();
    }

    public function isStudentLeader(User $user): bool
    {
        return $user->status === 'active'
            && ($user->user_type === 'Student Leader'
                || $this->hasActiveStudentLeaderAffiliation($user));
    }

    /**
     * A Regional Admin needs something to cover: a `region_admins` row, or
     * the Regional Admin role with at least one region or assigned school.
     */
    public function isRegionalAdmin(User $user): bool
    {
        if ($user->status !== 'active') {
            return false;
        }

        if (RegionAdmin::query()->where('user_id', $user->id)->exists()) {
            return true;
        }

        return $user->user_type === 'Regional Admin'
            && ($user->coveredRegions() !== [] || $user->assignedSchools()->exists());
    }

    public function canAccessReviewerPage(User $user): bool
    {
        return $user->status === 'active'
            && ($user->isCoreAdmin() || $this->isRegionalAdmin($user));
    }

    public function canAccessPlayerPages(User $user): bool
    {
        return $user->status === 'active'
            && ! in_array($user->user_type, ['Student Leader', 'Regional Admin', 'Super Admin', 'Core Admin'], true)
            && ! $this->canAccessReviewerPage($user)
            && ! $this->isStudentLeader($user);
    }

    /**
     * Campuses a Student Leader manages: their active affiliations, plus the
     * campuses of the school named on their account when they hold the
     * Student Leader role.
     *
     * @return Collection<int, int>
     */
    public function studentLeaderCampusIds(User $user): Collection
    {
        if ($user->status !== 'active') {
            return collect();
        }

        $affiliated = $this->activeStudentLeaderAffiliations($user)->pluck('campus_id');

        $school = $this->normalizedSchool($user);
        $bySchool = $user->user_type === 'Student Leader' && $school !== null
            ? Campus::query()
                ->whereHas('institution', fn (Builder $query) => $this->whereSchoolName($query, $school))
                ->pluck('id')
            : collect();

        return $affiliated->merge($bySchool)->map(fn ($id) => (int) $id)->unique()->values();
    }

    public function isActiveStudentLeader(User $user, Campus $campus): bool
    {
        if ($user->status !== 'active' || $campus->status !== 'active') {
            return false;
        }

        if ($this->activeStudentLeaderAffiliations($user)->where('campus_id', $campus->id)->exists()) {
            return true;
        }

        $school = $this->normalizedSchool($user);

        return $user->user_type === 'Student Leader'
            && $school !== null
            && $campus->institution()->where(fn (Builder $query) => $this->whereSchoolName($query, $school))->exists();
    }

    public function canReview(User $user, Campus $campus): bool
    {
        if ($user->status !== 'active') {
            return false;
        }

        if ($user->isCoreAdmin()) {
            return true;
        }

        return $this->scopeReviewerCampuses(Campus::query()->whereKey($campus->getKey()), $user)->exists();
    }

    /**
     * Limit a Campus query to the campuses a Regional Admin covers: regions
     * held in `region_admins`, plus, for accounts with the Regional Admin
     * role, schools in their assigned regions and schools assigned to them.
     */
    public function scopeReviewerCampuses(Builder $query, User $user): Builder
    {
        if ($user->status !== 'active') {
            return $query->whereRaw('1 = 0');
        }

        if ($user->isCoreAdmin()) {
            return $query;
        }

        $regions = $user->user_type === 'Regional Admin' ? $user->coveredRegions() : [];
        $hasRoleLabel = $user->user_type === 'Regional Admin';

        return $query->where(function (Builder $campusQuery) use ($user, $regions, $hasRoleLabel): void {
            $campusQuery->whereHas('city', fn (Builder $cityQuery) => $cityQuery->whereIn(
                'region_code',
                RegionAdmin::query()->select('region_code')->where('user_id', $user->id),
            ));

            if (! empty($regions)) {
                $campusQuery->orWhereHas('institution', fn (Builder $institutionQuery) => $institutionQuery
                    ->whereIn('region', $regions));
            }

            if ($hasRoleLabel) {
                $campusQuery->orWhereIn(
                    'institution_id',
                    $user->assignedSchools()->getQuery()->select('institutions.id'),
                );
            }
        });
    }

    /**
     * Limit a CampusTournament query to tournaments a reviewer covers.
     */
    public function scopeReviewerTournaments(Builder $query, User $user): Builder
    {
        if ($user->status === 'active' && $user->isCoreAdmin()) {
            return $query;
        }

        return $query->whereHas('campus', fn (Builder $campusQuery) => $this->scopeReviewerCampuses($campusQuery, $user));
    }

    private function activeStudentLeaderAffiliations(User $user)
    {
        return $user->campusAffiliations()
            ->where('role', 'student_leader')
            ->where('status', 'active')
            ->where(fn ($query) => $query->whereNull('started_at')->orWhere('started_at', '<=', now()))
            ->where(fn ($query) => $query->whereNull('ended_at')->orWhere('ended_at', '>', now()));
    }

    private function normalizedSchool(User $user): ?string
    {
        $school = mb_strtolower(trim((string) $user->university));

        return $school !== '' ? $school : null;
    }

    private function whereSchoolName(Builder $query, string $school): Builder
    {
        return $query->where(fn (Builder $nameQuery) => $nameQuery
            ->whereRaw('LOWER(TRIM(name)) = ?', [$school])
            ->orWhereRaw('LOWER(TRIM(acronym)) = ?', [$school]));
    }
}
