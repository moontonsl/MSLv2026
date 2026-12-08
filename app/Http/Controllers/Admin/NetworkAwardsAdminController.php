<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\AwardNomination;
use App\Models\AwardNominee;
use App\Models\AwardVote;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class NetworkAwardsAdminController extends Controller
{
    public const VOTING_CATEGORY_LABELS = [
        'organization-of-the-year' => 'Organization of the Year',
        'student-talent-of-the-year' => 'Student Talent of the Year',
    ];

    public const AWARD_CATEGORY_LABELS = [
        'esports-advocate-of-the-year' => 'Esports Advocate of the Year',
        'student-talent-of-the-year' => 'Student Talent of the Year',
        'student-creator-of-the-year' => 'Student Creator of the Year',
        'organization-of-the-year' => 'Organization of the Year',
        'best-event-of-the-year' => 'Best Event of the Year',
        'rising-organization-award' => 'Rising Organization Award',
        'student-community-impact-award' => 'Student Community Impact Award',
        'collaboration-of-the-year' => 'Collaboration of the Year',
        'service-through-esports-award' => 'Service Through Esports Award',
        'organization-partner-of-the-year' => 'Organization Partner of the Year',
    ];

    public function index(Request $request): Response
    {
        $tab = $request->string('tab', 'overview')->toString();
        $search = trim($request->string('search', '')->toString());
        $categoryFilter = $request->string('category', 'all')->toString();

        $nominees = AwardNominee::query()
            ->withCount('votes')
            ->orderBy('category')
            ->orderBy('sort_order')
            ->orderBy('id')
            ->get()
            ->map(fn (AwardNominee $n) => [
                'id' => $n->id,
                'category' => $n->category,
                'type' => $n->type,
                'name' => $n->name,
                'school' => $n->school ?? '',
                'image_url' => $n->image_url,
                'sort_order' => $n->sort_order,
                'is_active' => $n->is_active,
                'votes_count' => $n->votes_count,
            ])
            ->values();

        // Build vote tally per category (includes both DB nominees and fallback votes)
        $voteTallies = [];
        foreach (self::VOTING_CATEGORY_LABELS as $slug => $label) {
            $categoryTotal = AwardVote::where('category', $slug)->count();
            $rows = AwardVote::query()
                ->select('nominee_name', DB::raw('COUNT(*) as total_votes'))
                ->where('category', $slug)
                ->groupBy('nominee_name')
                ->orderByDesc('total_votes')
                ->get()
                ->map(fn ($row) => [
                    'nominee_name' => $row->nominee_name,
                    'votes' => (int) $row->total_votes,
                    'percentage' => $categoryTotal > 0 ? round(($row->total_votes / $categoryTotal) * 100, 1) : 0,
                ])
                ->values();

            $voteTallies[] = [
                'category' => $slug,
                'label' => $label,
                'total_votes' => $categoryTotal,
                'entries' => $rows,
            ];
        }

        $nominationsQuery = AwardNomination::query()->latest();
        if ($categoryFilter !== 'all' && $tab === 'nominations') {
            $nominationsQuery->where('award_id', $categoryFilter);
        }
        if ($search !== '' && $tab === 'nominations') {
            $nominationsQuery->where(function ($q) use ($search) {
                $q->where('nominee_name', 'like', "%{$search}%")
                    ->orWhere('nominator_name', 'like', "%{$search}%")
                    ->orWhere('ml_id', 'like', "%{$search}%")
                    ->orWhere('ml_ign', 'like', "%{$search}%")
                    ->orWhere('reason', 'like', "%{$search}%");
            });
        }
        $nominations = $nominationsQuery->paginate(20, ['*'], 'nominations_page')->withQueryString();

        $votesQuery = AwardVote::query()->latest();
        if ($categoryFilter !== 'all' && $tab === 'votes') {
            $votesQuery->where('category', $categoryFilter);
        }
        if ($search !== '' && $tab === 'votes') {
            $votesQuery->where(function ($q) use ($search) {
                $q->where('nominee_name', 'like', "%{$search}%")
                    ->orWhere('ml_id', 'like', "%{$search}%")
                    ->orWhere('ml_ign', 'like', "%{$search}%");
            });
        }
        $votes = $votesQuery->paginate(20, ['*'], 'votes_page')->withQueryString();

        $stats = [
            'total_nominations' => AwardNomination::count(),
            'total_votes' => AwardVote::count(),
            'unique_voters' => AwardVote::distinct('ml_id')->count('ml_id'),
            'active_finalists' => AwardNominee::where('is_active', true)->count(),
        ];

        return Inertia::render('Admin/NetworkAwards', [
            'stats' => $stats,
            'nominees' => $nominees,
            'voteTallies' => $voteTallies,
            'nominations' => $nominations,
            'votes' => $votes,
            'filters' => [
                'tab' => $tab,
                'search' => $search,
                'category' => $categoryFilter,
            ],
            'awardCategories' => self::AWARD_CATEGORY_LABELS,
            'votingCategories' => self::VOTING_CATEGORY_LABELS,
        ]);
    }

    public function storeNominee(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'category' => ['required', 'string', 'in:organization-of-the-year,student-talent-of-the-year'],
            'name' => ['required', 'string', 'max:255'],
            'school' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
            'image' => ['nullable', 'image', 'max:4096'],
        ]);

        $imagePath = null;
        if ($request->hasFile('image')) {
            $imagePath = $request->file('image')->store('network-awards/nominees', 'public');
        }

        AwardNominee::create([
            'category' => $validated['category'],
            'type' => $validated['category'] === 'student-talent-of-the-year' ? 'individual' : 'organization',
            'name' => trim($validated['name']),
            'school' => isset($validated['school']) ? trim($validated['school']) : null,
            'image_path' => $imagePath,
            'sort_order' => $validated['sort_order'] ?? 0,
            'is_active' => $validated['is_active'] ?? true,
        ]);

        return back()->with('success', 'Finalist added successfully.');
    }

    public function updateNominee(Request $request, AwardNominee $nominee): RedirectResponse
    {
        $validated = $request->validate([
            'category' => ['required', 'string', 'in:organization-of-the-year,student-talent-of-the-year'],
            'name' => ['required', 'string', 'max:255'],
            'school' => ['nullable', 'string', 'max:255'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
            'image' => ['nullable', 'image', 'max:4096'],
        ]);

        $imagePath = $nominee->image_path;
        if ($request->hasFile('image')) {
            if ($imagePath && !str_starts_with($imagePath, '/') && !str_starts_with($imagePath, 'http')) {
                Storage::disk('public')->delete($imagePath);
            }
            $imagePath = $request->file('image')->store('network-awards/nominees', 'public');
        }

        $nominee->update([
            'category' => $validated['category'],
            'type' => $validated['category'] === 'student-talent-of-the-year' ? 'individual' : 'organization',
            'name' => trim($validated['name']),
            'school' => isset($validated['school']) ? trim($validated['school']) : null,
            'image_path' => $imagePath,
            'sort_order' => $validated['sort_order'] ?? $nominee->sort_order,
            'is_active' => $validated['is_active'] ?? $nominee->is_active,
        ]);

        return back()->with('success', 'Finalist updated successfully.');
    }

    public function toggleNominee(AwardNominee $nominee): RedirectResponse
    {
        $nominee->update(['is_active' => !$nominee->is_active]);

        return back()->with('success', 'Finalist visibility updated.');
    }

    public function destroyNominee(AwardNominee $nominee): RedirectResponse
    {
        if ($nominee->image_path && !str_starts_with($nominee->image_path, '/') && !str_starts_with($nominee->image_path, 'http')) {
            Storage::disk('public')->delete($nominee->image_path);
        }

        $nominee->delete();

        return back()->with('success', 'Finalist deleted.');
    }

    public function destroyNomination(AwardNomination $nomination): RedirectResponse
    {
        $nomination->delete();

        return back()->with('success', 'Nomination entry removed.');
    }

    public function destroyVote(AwardVote $vote): RedirectResponse
    {
        $vote->delete();

        return back()->with('success', 'Vote entry removed.');
    }

    public function exportNominations(Request $request): StreamedResponse
    {
        $category = $request->string('category', 'all')->toString();

        $query = AwardNomination::query()->orderByDesc('created_at');
        if ($category !== 'all') {
            $query->where('award_id', $category);
        }

        $filename = 'msl-network-awards-nominations-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Date', 'Award Category', 'Track', 'MLBB ID', 'Server', 'IGN', 'Nominator Name', 'Nominee Name', 'Reason']);

            $query->chunk(500, function ($rows) use ($out) {
                foreach ($rows as $row) {
                    fputcsv($out, [
                        $row->id,
                        $row->created_at?->format('Y-m-d H:i:s'),
                        self::AWARD_CATEGORY_LABELS[$row->award_id] ?? $row->award_id,
                        ucfirst($row->award_type),
                        $row->ml_id,
                        $row->ml_server,
                        $row->ml_ign,
                        $row->nominator_name,
                        $row->nominee_name,
                        $row->reason,
                    ]);
                }
            });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    public function exportVotes(Request $request): StreamedResponse
    {
        $category = $request->string('category', 'all')->toString();

        $query = AwardVote::query()->orderByDesc('created_at');
        if ($category !== 'all') {
            $query->where('category', $category);
        }

        $filename = 'msl-network-awards-votes-' . now()->format('Y-m-d') . '.csv';

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['ID', 'Date', 'Voting Category', 'MLBB ID', 'Server', 'IGN', 'Nominee Name']);

            $query->chunk(500, function ($rows) use ($out) {
                foreach ($rows as $row) {
                    fputcsv($out, [
                        $row->id,
                        $row->created_at?->format('Y-m-d H:i:s'),
                        self::VOTING_CATEGORY_LABELS[$row->category] ?? $row->category,
                        $row->ml_id,
                        $row->ml_server,
                        $row->ml_ign,
                        $row->nominee_name,
                    ]);
                }
            });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
