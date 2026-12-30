<?php

use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminManagementController;
use App\Http\Controllers\Admin\AdminAccountController;
use App\Http\Controllers\Admin\AdminRoleController;
use App\Http\Controllers\Admin\AdminPermissionController;
use App\Http\Controllers\Admin\AdminAuditLogController;
use App\Http\Controllers\Admin\AdminProfileController;
use App\Http\Controllers\Admin\AdminNotificationController;
use App\Http\Controllers\Admin\AuthController as AdminAuthController;
use App\Http\Controllers\Admin\LegacyContentController;
use App\Http\Controllers\Admin\MCCSeasonController;
use App\Http\Controllers\Admin\ViolationReportAdminController;
use App\Http\Controllers\ContactController;
use App\Http\Controllers\Admin\OppoSettingsController;
use App\Http\Controllers\Admin\AnalyticsController;
use App\Http\Controllers\Admin\FaqController;
use App\Http\Controllers\Admin\ModernNewsController;
use App\Http\Controllers\Admin\HomePageController;
use App\Http\Controllers\Admin\PendingUserController;
use App\Http\Controllers\Admin\StudentLeaderController;
use App\Http\Controllers\Admin\RegionalAdminManagementController;
use App\Http\Controllers\Admin\SchoolManagementController;
use App\Http\Controllers\Admin\CommunityDirectoryController;
use App\Http\Controllers\Admin\NetworkAwardsAdminController;
use App\Http\Controllers\Admin\WorkspaceBoardController;
use App\Http\Controllers\Admin\WorkspaceController;
use App\Http\Controllers\Admin\WorkspaceKanbanController;
use App\Http\Controllers\Admin\CarouselController;
use App\Http\Controllers\Admin\EventPhotoController;
use App\Http\Controllers\Admin\EventCalendarController;
use App\Http\Controllers\Admin\MslEventController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\FooterController;
use App\Http\Controllers\Admin\ShareLinkController;
use App\Http\Controllers\Auth\RegisteredUserController;
use App\Http\Controllers\CampusTournamentController;
use App\Http\Controllers\CampusTournamentReportController;
use App\Http\Controllers\TournamentRegistrationController;
use App\Http\Controllers\NetworkAwardsController;
use App\Http\Controllers\NewsController;
use App\Http\Controllers\PortalWorkspaceController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\ShortLinkController;
use App\Http\Controllers\ComingSoonController;
use App\Http\Controllers\Student\StudentPortalController;
use App\Http\Controllers\StudentVerificationController;
use App\Models\Faq;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Str;
use Inertia\Inertia;

// Admin Subdomain Routing (e.g. admin.moontonslph.org)
$adminDomain = config('app.admin_domain') ?: env('ADMIN_DOMAIN');
if (!empty($adminDomain)) {
    Route::domain($adminDomain)->group(function () {
        Route::get('/', function () {
            if (auth()->guard('admin')->check()) {
                return redirect()->route('admin.dashboard');
            }
            return redirect()->route('admin.login');
        });

        Route::get('/admin', function () {
            return redirect('/');
        });

        Route::middleware('guest:admin')->group(function () {
            Route::get('/Login', [AdminAuthController::class, 'showLogin']);
            Route::post('/Login', [AdminAuthController::class, 'login'])
                ->middleware('throttle:10,1');
        });
    });
}

Route::get('/', function () {
    $heroSlides = \App\Models\Carousel::query()
        ->scheduledActive()
        ->ordered()
        ->get();

    $statMode = \App\Models\Setting::getValue('homepage_stat_mode', 'live');
    $liveStats = \App\Http\Controllers\Admin\HomePageController::getLiveStatistics();

    if ($statMode === 'custom') {
        $statistics = [
            [
                'icon' => 'user',
                'value' => \App\Models\Setting::getValue('homepage_stat_student_gamers', $liveStats['student_gamers']),
                'label' => \App\Models\Setting::getValue('homepage_stat_student_gamers_label', 'STUDENT GAMERS'),
            ],
            [
                'icon' => 'building',
                'value' => \App\Models\Setting::getValue('homepage_stat_campus_communities', $liveStats['campus_communities']),
                'label' => \App\Models\Setting::getValue('homepage_stat_campus_communities_label', 'CAMPUS COMMUNITIES'),
            ],
            [
                'icon' => 'trophy',
                'value' => \App\Models\Setting::getValue('homepage_stat_events_sponsored', $liveStats['events_sponsored']),
                'label' => \App\Models\Setting::getValue('homepage_stat_events_sponsored_label', 'EVENTS SPONSORED'),
            ],
            [
                'icon' => 'users',
                'value' => \App\Models\Setting::getValue('homepage_stat_student_leaders', $liveStats['student_leaders']),
                'label' => \App\Models\Setting::getValue('homepage_stat_student_leaders_label', 'STUDENT LEADERS'),
            ],
        ];
    } else {
        $statistics = [
            [
                'icon' => 'user',
                'value' => $liveStats['student_gamers'],
                'label' => \App\Models\Setting::getValue('homepage_stat_student_gamers_label', 'STUDENT GAMERS'),
            ],
            [
                'icon' => 'building',
                'value' => $liveStats['campus_communities'],
                'label' => \App\Models\Setting::getValue('homepage_stat_campus_communities_label', 'CAMPUS COMMUNITIES'),
            ],
            [
                'icon' => 'trophy',
                'value' => $liveStats['events_sponsored'],
                'label' => \App\Models\Setting::getValue('homepage_stat_events_sponsored_label', 'EVENTS SPONSORED'),
            ],
            [
                'icon' => 'users',
                'value' => $liveStats['student_leaders'],
                'label' => \App\Models\Setting::getValue('homepage_stat_student_leaders_label', 'STUDENT LEADERS'),
            ],
        ];
    }

    $announcements = \App\Models\News::query()
        ->orderByDesc('news_published')
        ->orderByDesc('id')
        ->take(5)
        ->get()
        ->map(fn (\App\Models\News $item) => [
            'id' => (string) $item->id,
            'title' => $item->news_state ? \Illuminate\Support\Str::finish($item->news_state, ':') : 'Latest News:',
            'description' => $item->news_title,
            'linkLabel' => 'See More',
            'href' => '/News/' . ($item->news_canonical ?: $item->id),
        ])
        ->values();

    return Inertia::render('Home/Index', [
        'announcements' => $announcements,
        'pinnedFaqs' => Faq::query()
            ->where('is_active', true)
            ->where('is_pinned', true)
            ->orderBy('id')
            ->take(5)
            ->get(['id', 'question', 'answer']),
        'heroSlides' => $heroSlides->map(fn (\App\Models\Carousel $slide) => [
            'id' => (string) $slide->id,
            'badge' => $slide->label ?: 'FEATURED',
            'title' => $slide->title ?: 'MSL Event',
            'description' => $slide->subtitle ?: '',
            'date' => $slide->start_date ? $slide->start_date->format('M d, Y') : '',
            'href' => $slide->link ?: '/events',
            'image' => $slide->image_path ? (\Illuminate\Support\Str::startsWith($slide->image_path, '/') ? $slide->image_path : \Illuminate\Support\Facades\Storage::disk('public')->url('carousel/' . $slide->image_path)) : '/champ poster.jpg',
        ])->values(),
        'statistics' => $statistics,
        'networkLogos' => \App\Models\NetworkOrganization::publicLogos(),
        'bookmarkedPrograms' => \Illuminate\Support\Facades\Schema::hasTable('programs')
            ? \App\Models\Program::query()
                ->where('is_active', true)
                ->where('is_bookmarked', true)
                ->orderBy('order')
                ->orderBy('id')
                ->take(5)
                ->get()
                ->map(fn (\App\Models\Program $p) => [
                    'id' => (string) $p->id,
                    'title' => $p->title,
                    'description' => $p->description ?? '',
                    'image' => $p->image_url,
                    'href' => $p->link ?: '/Programs',
                ])
                ->values()
            : null,
        'communityVoices' => \Illuminate\Support\Facades\Schema::hasTable('community_voices')
            ? \App\Models\CommunityVoice::query()
                ->where('is_active', true)
                ->orderBy('order')
                ->orderByDesc('id')
                ->get()
                ->map(fn (\App\Models\CommunityVoice $v) => [
                    'id' => (string) $v->id,
                    'name' => $v->name,
                    'role' => $v->role,
                    'university' => $v->school,
                    'quote' => $v->quote,
                    'image' => $v->image_url,
                ])
                ->values()
            : [],
        'communityVisible' => filter_var(\App\Models\Setting::getValue('homepage_community_voices_visible', '1'), FILTER_VALIDATE_BOOLEAN),
    ]);
});

Route::get('/S/{code}', [ShortLinkController::class, 'redirect'])->name('short-link.redirect');

Route::get('/ComingSoon', ComingSoonController::class)->name('coming-soon');
Route::get('/coming-soon/{feature?}', function (?string $feature = null) {
    return redirect()->route('coming-soon', ['feature' => $feature], 301);
});
Route::inertia('/Careers', 'ComingSoon', ['feature' => 'careers'])->name('careers');
Route::redirect('/careers', '/Careers', 301);

Route::inertia('/PrivacyPolicy', 'PrivacyPolicy')->name('privacy.policy');
Route::inertia('/TermsAndConditions', 'TermsAndConditions')->name('terms.conditions');
Route::redirect('/privacy-policy', '/PrivacyPolicy', 301);
Route::redirect('/terms-of-service', '/TermsAndConditions', 301);


// Dedicated public Network page; Campus and admin routes remain separate.
Route::get('/MSLNetwork', function () {
    return Inertia::render('MSLNetwork', [
        'networkLogos' => \App\Models\NetworkOrganization::publicLogos(),
    ]);
})->name('msl.network');
Route::redirect('/programs/msl-network', '/MSLNetwork', 301);

Route::get('/About', function () {
    return Inertia::render('About');
})->name('about');
Route::redirect('/about', '/About', 301);

Route::get('/ContactUs', [ContactController::class, 'show'])->name('contact');
Route::post('/ContactUs', [ContactController::class, 'store'])
    ->middleware('throttle:5,1')
    ->name('contact.store');
Route::redirect('/contact', '/ContactUs', 301);

Route::get('/FAQ', function () {
    return Inertia::render('FAQ/Index', [
        'faqs' => Faq::query()
            ->where('is_active', true)
            ->orderByDesc('is_pinned')
            ->orderBy('id')
            ->get(['id', 'category', 'question', 'answer']),
    ]);
})->name('faq');
Route::redirect('/faq', '/FAQ', 301);
Route::redirect('/faqs', '/FAQ', 301);
Route::redirect('/contact-us', '/ContactUs', 301);


Route::get('/ReportViolation', function () {
    return Inertia::render('SafeSpaces/ReportViolation');
})->name('report.violation');
Route::redirect('/report-violation', '/ReportViolation', 301);

Route::get('/ContentsAndSocialMedia', function () {
    return Inertia::render('ContentMedia');
})->name('contents.social.media');
Route::redirect('/about/contents-social-media', '/ContentsAndSocialMedia', 301);
Route::redirect('/Contents&SocialMedia', '/ContentsAndSocialMedia', 301);
Route::redirect('/content-media', '/ContentsAndSocialMedia', 301);

Route::get('/News', [NewsController::class, 'index'])->name('news.index');
Route::get('/News/{canonical}', [NewsController::class, 'show'])->name('news.show');
Route::redirect('/news', '/News');

Route::get('/Event', function () {
    return Inertia::render('Events/Index');
})->name('events');
Route::redirect('/Events', '/Event');
Route::redirect('/events', '/Event');

Route::get('/BuffsAndSupport', function () {
    return Inertia::render('Buffs and Support/Index');
})->name('buffs.support');
Route::redirect('/programs/buffs-support', '/BuffsAndSupport', 301);
Route::redirect('/Buffs&Support', '/BuffsAndSupport', 301);

/*
|--------------------------------------------------------------------------
| Network Awards — short /Awards URLs (legacy /NetworkAwards* redirects)
|--------------------------------------------------------------------------
*/
Route::get('/Awards', [NetworkAwardsController::class, 'index'])->name('network.awards');
Route::get('/Awards/Individual', [NetworkAwardsController::class, 'individual'])->name('network.awards.individual');
Route::get('/Awards/Organization', [NetworkAwardsController::class, 'organization'])->name('network.awards.organization');
Route::get('/Awards/Nominate/{category?}', [NetworkAwardsController::class, 'nominate'])->name('network.awards.nominate');

Route::get('/MNA', [NetworkAwardsController::class, 'votingLanding'])->name('network.awards.voting');
Route::get('/MNA/v/Org', [NetworkAwardsController::class, 'voting'])
    ->defaults('category', 'organization-of-the-year')
    ->name('network.awards.voting.organization');
Route::get('/MNA/v/Student', [NetworkAwardsController::class, 'voting'])
    ->defaults('category', 'student-talent-of-the-year')
    ->name('network.awards.voting.student-talent');

// MSL Network Awards API (MLBB verification, nominations, voting)
Route::post('/api/awards/mlbb/send-vc', [NetworkAwardsController::class, 'sendVerificationCode'])->name('api.awards.mlbb.send-vc');
Route::post('/api/awards/mlbb/verify-vc', [NetworkAwardsController::class, 'verifyCode'])->name('api.awards.mlbb.verify-vc');
Route::post('/api/awards/mlbb/clear', [NetworkAwardsController::class, 'clearVerification'])->name('api.awards.mlbb.clear');
Route::post('/api/awards/nominate', [NetworkAwardsController::class, 'storeNomination'])->name('api.awards.nominate');
Route::post('/api/awards/vote', [NetworkAwardsController::class, 'storeVote'])->name('api.awards.vote');

Route::redirect('/MNA/v', '/MNA');
Route::redirect('/Awards/Vote', '/MNA');
Route::redirect('/Awards/Vote/Org', '/MNA/v/Org');
Route::redirect('/Awards/Vote/Student', '/MNA/v/Student');
Route::redirect('/MSLNetworkAwards', '/Awards');
Route::redirect('/MSLNetworkAwards/Individual', '/Awards/Individual');
Route::redirect('/MSLNetworkAwards/Organization', '/Awards/Organization');

// Legacy NetworkAwards URLs
Route::redirect('/NetworkAwards', '/Awards');
Route::redirect('/NetworkAwards/Individual', '/Awards/Individual');
Route::redirect('/NetworkAwards/Organization', '/Awards/Organization');
Route::get('/NetworkAwards/Nominate/{category?}', function (?string $category = null) {
    return redirect('/Awards/Nominate/'.($category ?? 'talent'));
});
Route::redirect('/NetworkAwards/Vote', '/MNA');
Route::redirect('/NetworkAwards/Voting', '/MNA');
Route::redirect('/NetworkAwards/Voting/OrganizationOfTheYear', '/MNA/v/Org');
Route::redirect('/NetworkAwards/Voting/StudentTalentOfTheYear', '/MNA/v/Student');
Route::redirect('/NetworkAwards/Vote/organization-of-the-year', '/MNA/v/Org');
Route::redirect('/NetworkAwards/Vote/student-talent-of-the-year', '/MNA/v/Student');
Route::redirect('/programs/network-awards', '/Awards');
Route::redirect('/programs/network-awards/vote', '/MNA');

Route::get('/Campus', function () {
    return Inertia::render('Campus/Index', [
        'campusMetrics' => [
            'campus_sls' => \App\Models\Setting::getValue('campus_stat_student_leaders', 115),
            'communities' => \App\Models\Setting::getValue('campus_stat_communities', 99),
        ],
        'communityDirectory' => \Illuminate\Support\Facades\Schema::hasTable('community_directory_entries')
            ? \App\Models\CommunityDirectoryEntry::publicEntries()
            : null,
    ]);
})->name('campus');
Route::redirect('/about/campus', '/Campus', 301);

/*
|--------------------------------------------------------------------------
| Campus Tournament UI pages (Evren / Figma rebuild — legacy MSL-1 URLs)
|--------------------------------------------------------------------------
*/
Route::get('/campus-tournament/public', function () {
    return Inertia::render('Programs/CampusTournaments/SlView');
})->name('campus.tournament.public');

Route::middleware(['auth'])->group(function () {
    Route::get('/CampusTournaments', [CampusTournamentController::class, 'redirectByRole'])
        ->name('campus.tournament');

    Route::get('/Tournament/StudentLeader', [CampusTournamentController::class, 'indexSl'])
        ->middleware('campus.tournament.page:student-leader')
        ->name('campus.tournament.sl');

    Route::get('/Tournament/RegionalAdmin', [CampusTournamentController::class, 'indexSl'])
        ->middleware('campus.tournament.page:regional-admin')
        ->name('campus.tournament.regionaladmin');

    Route::get('/Tournament/Organizer', [CampusTournamentController::class, 'indexOrganizer'])
        ->middleware('campus.tournament.page:student-leader')
        ->name('campus.tournament.organizer');

    Route::get('/campus-tournaments/{tournament}/ongoing', [CampusTournamentController::class, 'showOngoing'])
        ->name('campus-tournaments.ongoing');

    Route::post('/campus-tournaments/{tournament}/results', [CampusTournamentReportController::class, 'store'])
        ->name('campus-tournaments.results.store');
    Route::post('/campus-tournaments/{tournament}/result-revisions', [CampusTournamentReportController::class, 'correct'])
        ->name('campus-tournaments.results.correct');
    Route::get('/campus-tournaments/{tournament}/results/export', [CampusTournamentReportController::class, 'export'])
        ->name('campus-tournaments.results.export');

    Route::get('/Tournament/Captain', [TournamentRegistrationController::class, 'showCaptainHub'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.captainregistration');

    Route::get('/Tournament/CaptainRegistration', [TournamentRegistrationController::class, 'showCaptainRegistration'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.teamregistration');

    Route::get('/Tournament/CaptainTeam', [TournamentRegistrationController::class, 'showCaptainTeam'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.team');

    Route::get('/school-players', [TournamentRegistrationController::class, 'searchSchoolPlayers'])
        ->name('campus.school-players');

    Route::get('/Tournament/SoloPlayer', [TournamentRegistrationController::class, 'showSoloMatchmaking'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.tournament.solo.player');

    Route::get('/Tournament/MemberInvite', [TournamentRegistrationController::class, 'showMemberInvitations'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.member.invite');

    Route::get('/Tournament/MemberTeam', [TournamentRegistrationController::class, 'showMemberTeam'])
        ->name('campus.member.team');

    Route::get('/Tournament/MemberJoin', [TournamentRegistrationController::class, 'showMemberJoin'])
        ->middleware('campus.tournament.page:player')
        ->name('campus.member.join');
});

/** Compatibility redirects from earlier /programs/... CT paths */
Route::redirect('/campus-tournament', '/CampusTournaments', 301);
Route::redirect('/programs/campus-tournaments', '/CampusTournaments', 301);
Route::redirect('/programs/campus-tournaments/sl', '/Tournament/StudentLeader');
Route::redirect('/programs/campus-tournaments/captain', '/Tournament/Captain');
Route::redirect('/programs/campus-tournaments/captain/register', '/Tournament/CaptainRegistration');
Route::redirect('/programs/campus-tournaments/captain/team', '/Tournament/CaptainTeam');
Route::redirect('/programs/campus-tournaments/captain/join', '/Tournament/SoloPlayer');
Route::redirect('/programs/campus-tournaments/solo', '/Tournament/SoloPlayer');
Route::redirect('/programs/campus-tournaments/member', '/Tournament/MemberInvite');
Route::redirect('/programs/campus-tournaments/member/join', '/Tournament/MemberJoin');
Route::redirect('/sl/campus-tournament', '/Tournament/StudentLeader');
Route::redirect('/captain/campus-tournament', '/Tournament/Captain');
Route::redirect('/member/campus-tournament', '/Tournament/MemberInvite');

/** Staging campus listing page (separate from CT product UI) */
Route::get('/CampusTournament', function () {
    return Inertia::render('Campus/Index', [
        'communityDirectory' => \Illuminate\Support\Facades\Schema::hasTable('community_directory_entries')
            ? \App\Models\CommunityDirectoryEntry::publicEntries()
            : null,
    ]);
})->name('campus.tournament.listing');

Route::get('/Programs', function () {
    $programs = \Illuminate\Support\Facades\Schema::hasTable('programs')
        ? \App\Models\Program::query()
            ->where('is_active', true)
            ->orderBy('order')
            ->orderBy('id')
            ->get()
            ->map(fn (\App\Models\Program $p) => [
                'id' => (string) $p->id,
                'title' => $p->title,
                'description' => $p->description ?? '',
                'image' => $p->image_url,
                'href' => $p->link ?: '/Programs',
                'icon' => $p->icon ?: 'swords',
                'color' => $p->color ?: '#f2c21a',
            ])
            ->values()
        : null;

    return Inertia::render('Programs/Index', [
        'programs' => $programs,
    ]);
})->name('programs');
Route::redirect('/programs', '/Programs', 301);

Route::get('/Partnerships', function () {
    return Inertia::render('Partnerships');
})->name('partnerships');
Route::redirect('/about/partnerships', '/Partnerships', 301);
Route::redirect('/partner', '/Partnerships', 301);

Route::get('/GeneralAffairs', function () {
    return Inertia::render('GeneralAffairs/Index');
})->name('general.affairs');
Route::redirect('/about/general-affairs', '/GeneralAffairs');

// Admin root redirect (so /admin never 404s)
Route::get('/admin', function () {
    if (auth()->guard('admin')->check()) {
        return redirect()->route('admin.dashboard');
    }
    return redirect()->route('admin.login');
});



Route::get('/Admin/Login', [AdminAuthController::class, 'showLogin'])
    ->name('admin.login');

Route::get('/admin/custom-user-list/login', [AdminAuthController::class, 'showLogin'])
    ->name('admin.custom-user-list.login');

Route::middleware('guest:admin')->group(function () {
    Route::post('/Admin/Login', [AdminAuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('admin.login.submit');

    Route::post('/admin/custom-user-list/login', [AdminAuthController::class, 'login'])
        ->middleware('throttle:10,1')
        ->name('admin.custom-user-list.login.submit');
});

/** Admin CMS pages from Evren branch */
Route::middleware(['auth:admin', 'admin', 'admin.audit'])->group(function () {
    Route::post('/admin/logout', [AdminAuthController::class, 'logout'])->name('admin.logout');
    Route::get('/Admin/CampusTournaments/Reports', [CampusTournamentReportController::class, 'indexCore'])
        ->name('admin.campus-tournaments.reports.index');
    Route::get('/admin/campus-tournaments/reports/{tournament}', [CampusTournamentReportController::class, 'show'])
        ->name('admin.campus-tournaments.reports.show');
    Route::post('/admin/campus-tournaments/reports/{tournament}/corrections', [CampusTournamentReportController::class, 'correct'])
        ->name('admin.campus-tournaments.reports.correct');
    Route::get('/admin/campus-tournaments/reports/{tournament}/export', [CampusTournamentReportController::class, 'export'])
        ->name('admin.campus-tournaments.reports.export');
    Route::get('/Admin/Profile', [AdminProfileController::class, 'index'])->name('admin.profile');
    Route::put('/Admin/Profile', [AdminProfileController::class, 'update'])->name('admin.profile.update');
    Route::put('/admin/profile/password', [AdminProfileController::class, 'updatePassword'])->name('admin.profile.password.update');
    Route::get('/admin/notifications', [AdminNotificationController::class, 'index'])->name('admin.notifications.index');
    Route::post('/admin/notifications/{id}/read', [AdminNotificationController::class, 'markRead'])->name('admin.notifications.read');
    Route::post('/admin/notifications/read-all', [AdminNotificationController::class, 'markAllRead'])->name('admin.notifications.read-all');

    Route::get('/Admin/Schools', function () {
        return Inertia::render('Admin/AccountCreation');
    })->middleware('admin.permission:manage_accounts')->name('admin.account-creation');

    Route::get('/Admin/HomePage', [HomePageController::class, 'index'])
        ->middleware('admin.permission:manage_homepage|manage_carousel|manage_statistics|manage_programs|manage_network_organizations|manage_campus_community')->name('admin.home-page');
    Route::get('/admin/home-page/hero-carousel', [HomePageController::class, 'heroCarousel'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.home-page.hero-carousel');
    Route::get('/admin/home-page/statistics', [HomePageController::class, 'statistics'])
        ->middleware('admin.permission:manage_statistics|manage_homepage')->name('admin.home-page.statistics.index');
    Route::get('/admin/home-page/network-organizations', [HomePageController::class, 'networkOrganizations'])
        ->middleware('admin.permission:manage_network_organizations|manage_homepage')->name('admin.home-page.network-organizations');
    Route::get('/admin/home-page/programs', [HomePageController::class, 'programs'])
        ->middleware('admin.permission:manage_programs|manage_homepage')->name('admin.home-page.programs');
    Route::get('/admin/home-page/community-voice', [HomePageController::class, 'communityVoice'])
        ->middleware('admin.permission:manage_campus_community|manage_homepage')->name('admin.home-page.community-voice');

    Route::post('/admin/home-page/statistics', [HomePageController::class, 'updateStatistics'])
        ->middleware('admin.permission:manage_statistics|manage_homepage')->name('admin.home-page.statistics');
    Route::post('/admin/home-page/network-organizations', [HomePageController::class, 'storeNetworkOrganization'])
        ->middleware('admin.permission:manage_network_organizations|manage_homepage')->name('admin.home-page.network-organizations.store');
    Route::post('/admin/home-page/network-organizations/{networkOrganization}', [HomePageController::class, 'updateNetworkOrganization'])
        ->middleware('admin.permission:manage_network_organizations|manage_homepage')->name('admin.home-page.network-organizations.update');
    Route::delete('/admin/home-page/network-organizations/{networkOrganization}', [HomePageController::class, 'deleteNetworkOrganization'])
        ->middleware('admin.permission:manage_network_organizations|manage_homepage')->name('admin.home-page.network-organizations.delete');

    Route::post('/admin/home-page/programs', [HomePageController::class, 'storeProgram'])
        ->middleware('admin.permission:manage_programs|manage_homepage')->name('admin.home-page.programs.store');
    Route::post('/admin/home-page/programs/{program}', [HomePageController::class, 'updateProgram'])
        ->middleware('admin.permission:manage_programs|manage_homepage')->name('admin.home-page.programs.update');
    Route::patch('/admin/home-page/programs/{program}/bookmark', [HomePageController::class, 'toggleProgramBookmark'])
        ->middleware('admin.permission:manage_programs|manage_homepage')->name('admin.home-page.programs.bookmark');
    Route::delete('/admin/home-page/programs/{program}', [HomePageController::class, 'deleteProgram'])
        ->middleware('admin.permission:manage_programs|manage_homepage')->name('admin.home-page.programs.delete');

    Route::post('/admin/home-page/community-voice', [HomePageController::class, 'storeCommunityVoice'])
        ->middleware('admin.permission:manage_campus_community|manage_homepage')->name('admin.home-page.community-voice.store');
    Route::post('/admin/home-page/community-voice/visibility', [HomePageController::class, 'toggleCommunityVoiceVisibility'])
        ->middleware('admin.permission:manage_campus_community|manage_homepage')->name('admin.home-page.community-voice.visibility');
    Route::post('/admin/home-page/community-voice/{communityVoice}', [HomePageController::class, 'updateCommunityVoice'])
        ->middleware('admin.permission:manage_campus_community|manage_homepage')->name('admin.home-page.community-voice.update');
    Route::delete('/admin/home-page/community-voice/{communityVoice}', [HomePageController::class, 'deleteCommunityVoice'])
        ->middleware('admin.permission:manage_campus_community|manage_homepage')->name('admin.home-page.community-voice.delete');

    Route::get('/admin/community-directory', [CommunityDirectoryController::class, 'index'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.index');
    Route::get('/admin/community-directory/schools', [CommunityDirectoryController::class, 'searchSchools'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.schools');
    Route::post('/admin/community-directory', [CommunityDirectoryController::class, 'store'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.store');
    Route::put('/admin/community-directory/{communityDirectoryEntry}', [CommunityDirectoryController::class, 'update'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.update');
    Route::patch('/admin/community-directory/{communityDirectoryEntry}/toggle', [CommunityDirectoryController::class, 'toggleActive'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.toggle');
    Route::delete('/admin/community-directory/{communityDirectoryEntry}', [CommunityDirectoryController::class, 'destroy'])
        ->middleware('admin.permission:manage_community_directory|manage_schools|manage_homepage')
        ->name('admin.community-directory.delete');

    // MSL Network Awards Admin CMS
    Route::get('/admin/network-awards', [NetworkAwardsAdminController::class, 'index'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.index');
    Route::post('/admin/network-awards/nominees', [NetworkAwardsAdminController::class, 'storeNominee'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.nominees.store');
    Route::post('/admin/network-awards/nominees/{nominee}', [NetworkAwardsAdminController::class, 'updateNominee'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.nominees.update');
    Route::patch('/admin/network-awards/nominees/{nominee}/toggle', [NetworkAwardsAdminController::class, 'toggleNominee'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.nominees.toggle');
    Route::delete('/admin/network-awards/nominees/{nominee}', [NetworkAwardsAdminController::class, 'destroyNominee'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.nominees.destroy');
    Route::delete('/admin/network-awards/nominations/{nomination}', [NetworkAwardsAdminController::class, 'destroyNomination'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.nominations.destroy');
    Route::delete('/admin/network-awards/votes/{vote}', [NetworkAwardsAdminController::class, 'destroyVote'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.votes.destroy');
    Route::get('/admin/network-awards/export/nominations', [NetworkAwardsAdminController::class, 'exportNominations'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.export.nominations');
    Route::get('/admin/network-awards/export/votes', [NetworkAwardsAdminController::class, 'exportVotes'])
        ->middleware('admin.permission:manage_network_awards|manage_homepage')
        ->name('admin.network-awards.export.votes');

    // Trello-style Team Workspace & Kanban Boards
    Route::middleware('admin.permission:access_workspace|manage_workspaces|monitor_workspaces')->group(function () {
        Route::get('/admin/workspaces', [WorkspaceController::class, 'index'])->name('admin.workspaces.index');
        Route::get('/admin/workspaces/search-users', [WorkspaceController::class, 'searchUsers'])->name('admin.workspaces.search-users');
        Route::post('/admin/workspaces/quick-create-user', [WorkspaceController::class, 'quickCreateUser'])->name('admin.workspaces.quick-create-user');
        Route::post('/admin/workspaces', [WorkspaceController::class, 'store'])->name('admin.workspaces.store');
        Route::put('/admin/workspaces/{workspace}', [WorkspaceController::class, 'update'])->name('admin.workspaces.update');
        Route::delete('/admin/workspaces/{workspace}', [WorkspaceController::class, 'destroy'])->name('admin.workspaces.destroy');
        Route::get('/admin/workspaces/{workspace}/export-progress', [WorkspaceController::class, 'exportProgress'])->name('admin.workspaces.export-progress');

        Route::post('/admin/workspaces/{workspace}/team-leader', [WorkspaceController::class, 'assignTeamLeader'])->name('admin.workspaces.team-leader.assign');
        Route::delete('/admin/workspaces/{workspace}/team-leader', [WorkspaceController::class, 'removeTeamLeader'])->name('admin.workspaces.team-leader.remove');

        Route::post('/admin/workspaces/{workspace}/titles', [WorkspaceController::class, 'storeTitle'])->name('admin.workspaces.titles.store');
        Route::delete('/admin/workspaces/{workspace}/titles/{title}', [WorkspaceController::class, 'destroyTitle'])->name('admin.workspaces.titles.destroy');

        Route::post('/admin/workspaces/{workspace}/members', [WorkspaceController::class, 'addMember'])->name('admin.workspaces.members.add');
        Route::patch('/admin/workspaces/{workspace}/members/{member}', [WorkspaceController::class, 'updateMember'])->name('admin.workspaces.members.update');
        Route::delete('/admin/workspaces/{workspace}/members/{member}', [WorkspaceController::class, 'removeMember'])->name('admin.workspaces.members.remove');

        Route::post('/admin/workspaces/{workspace}/boards', [WorkspaceBoardController::class, 'store'])->name('admin.workspaces.boards.store');
        Route::get('/admin/workspaces/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'show'])->name('admin.workspaces.boards.show');
        Route::put('/admin/workspaces/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'update'])->name('admin.workspaces.boards.update');
        Route::patch('/admin/workspaces/{workspace}/boards/{board}/star', [WorkspaceBoardController::class, 'toggleStar'])->name('admin.workspaces.boards.star');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'destroy'])->name('admin.workspaces.boards.destroy');

        Route::post('/admin/workspaces/{workspace}/boards/{board}/members', [WorkspaceBoardController::class, 'addMember'])->name('admin.workspaces.boards.members.add');
        Route::patch('/admin/workspaces/{workspace}/boards/{board}/members/{member}', [WorkspaceBoardController::class, 'updateMember'])->name('admin.workspaces.boards.members.update');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}/members/{member}', [WorkspaceBoardController::class, 'removeMember'])->name('admin.workspaces.boards.members.remove');

        // Kanban JSON APIs (lists, cards, drag-and-drop, checklists, comments)
        Route::post('/admin/workspaces/{workspace}/boards/{board}/lists', [WorkspaceKanbanController::class, 'storeList'])->name('admin.workspaces.lists.store');
        Route::patch('/admin/workspaces/{workspace}/boards/{board}/lists/{list}', [WorkspaceKanbanController::class, 'updateList'])->name('admin.workspaces.lists.update');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/lists/reorder', [WorkspaceKanbanController::class, 'reorderLists'])->name('admin.workspaces.lists.reorder');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}/lists/{list}', [WorkspaceKanbanController::class, 'destroyList'])->name('admin.workspaces.lists.destroy');

        Route::post('/admin/workspaces/{workspace}/boards/{board}/lists/{list}/cards', [WorkspaceKanbanController::class, 'storeCard'])->name('admin.workspaces.cards.store');
        Route::patch('/admin/workspaces/{workspace}/boards/{board}/cards/{card}', [WorkspaceKanbanController::class, 'updateCard'])->name('admin.workspaces.cards.update');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/move', [WorkspaceKanbanController::class, 'moveCard'])->name('admin.workspaces.cards.move');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/approve', [WorkspaceKanbanController::class, 'approveCard'])->name('admin.workspaces.cards.approve');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/reject', [WorkspaceKanbanController::class, 'rejectCard'])->name('admin.workspaces.cards.reject');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/grab', [WorkspaceKanbanController::class, 'grabCard'])->name('admin.workspaces.cards.grab');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/release', [WorkspaceKanbanController::class, 'releaseCard'])->name('admin.workspaces.cards.release');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/reference-files', [WorkspaceKanbanController::class, 'uploadReferenceFiles'])->name('admin.workspaces.cards.reference-files');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/submit-review', [WorkspaceKanbanController::class, 'submitReview'])->name('admin.workspaces.cards.submit-review');
        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/review', [WorkspaceKanbanController::class, 'reviewCard'])->name('admin.workspaces.cards.review');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}/cards/{card}', [WorkspaceKanbanController::class, 'destroyCard'])->name('admin.workspaces.cards.destroy');

        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/checklists', [WorkspaceKanbanController::class, 'storeChecklistItem'])->name('admin.workspaces.checklists.store');
        Route::patch('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/checklists/{checklist}', [WorkspaceKanbanController::class, 'toggleChecklistItem'])->name('admin.workspaces.checklists.toggle');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/checklists/{checklist}', [WorkspaceKanbanController::class, 'destroyChecklistItem'])->name('admin.workspaces.checklists.destroy');

        Route::post('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/comments', [WorkspaceKanbanController::class, 'storeComment'])->name('admin.workspaces.comments.store');
        Route::delete('/admin/workspaces/{workspace}/boards/{board}/cards/{card}/comments/{comment}', [WorkspaceKanbanController::class, 'destroyComment'])->name('admin.workspaces.comments.destroy');
    });

    Route::get('/Admin/FAQs', [FaqController::class, 'index'])
        ->middleware('admin.permission:manage_faq')->name('admin.faq');
    Route::post('/Admin/FAQs', [FaqController::class, 'store'])
        ->middleware('admin.permission:manage_faq')->name('admin.faq.store');
    Route::put('/admin/faq/{faq}', [FaqController::class, 'update'])
        ->middleware('admin.permission:manage_faq')->name('admin.faq.update');
    Route::patch('/admin/faq/{faq}/pin', [FaqController::class, 'updatePin'])
        ->middleware('admin.permission:manage_faq')->name('admin.faq.pin');
    Route::delete('/admin/faq/{faq}', [FaqController::class, 'destroy'])
        ->middleware('admin.permission:manage_faq')->name('admin.faq.delete');

    Route::get('/admin/news-articles', [ModernNewsController::class, 'index'])
        ->middleware('admin.permission:manage_news')->name('admin.news-updates');
    Route::post('/admin/news-articles', [ModernNewsController::class, 'store'])
        ->middleware('admin.permission:manage_news')->name('admin.news-modern.store');
    Route::put('/admin/news-articles/{news}', [ModernNewsController::class, 'update'])
        ->middleware('admin.permission:manage_news')->name('admin.news-modern.update');
    Route::delete('/admin/news-articles/{news}', [ModernNewsController::class, 'destroy'])
        ->middleware('admin.permission:manage_news')->name('admin.news-modern.delete');

    Route::redirect('/admin/account-creation', '/Admin/Schools');
    Route::redirect('/admin/news-updates', '/admin/news-articles');
    Route::get('/admin/registration-management', function () {
       return Inertia::render('Admin/RegistrationManagement');
    })->middleware('admin.permission:manage_accounts')->name('admin.registration-management');

    Route::get('/admin/event-management', function () {
        return Inertia::render('Admin/EventManagement');
    })->middleware('admin.permission:manage_events')->name('admin.event-management');

    Route::get('/admin/regional-admin-assignments', function () {
        return Inertia::render('Admin/RegionalAdmin');
    })->middleware('admin.permission:manage_regional_admins')->name('admin.regional-admin');
    Route::redirect('/admin/regional-admin', '/admin/regional-admin-assignments');
});

Route::redirect('/admin/account-management', '/admin/administrator-accounts');

Route::redirect('/SL-Admin', '/StudentLeader')->name('sl.admin');
Route::redirect('/sl-admin', '/StudentLeader');
Route::redirect('/CampusAdmin', '/StudentLeader')->name('campus.admin');
Route::redirect('/CSMAdmin', '/StudentLeader')->name('csm.admin');
Route::redirect('/GenAdAdmin', '/StudentLeader')->name('genad.admin');
Route::redirect('/MSLNetAdmin', '/StudentLeader')->name('mslnet.admin');

Route::redirect('/dashboard', '/')->name('dashboard');

Route::middleware('auth')->group(function () {
    Route::get('/Profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/Profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/Profile', [ProfileController::class, 'destroy'])->name('profile.destroy');

    Route::get('/Verification', [StudentVerificationController::class, 'index'])->name('verification.index');
    Route::post('/Verification/{user}/approve', [StudentVerificationController::class, 'approve'])->name('verification.approve');
    Route::post('/Verification/{user}/reject', [StudentVerificationController::class, 'reject'])->name('verification.reject');
    Route::post('/Verification/{user}/renew', [StudentVerificationController::class, 'renew'])->name('verification.renew');
    Route::post('/Verification/{user}/block', [StudentVerificationController::class, 'block'])->name('verification.block');
    Route::post('/Verification/{user}/promote', [StudentVerificationController::class, 'promote'])->name('verification.promote');
    Route::post('/Verification/{user}/demote', [StudentVerificationController::class, 'demote'])->name('verification.demote');

    // Portal Team Workspace (for assigned Team Leaders & Department Members)
    Route::get('/team-workspace', [PortalWorkspaceController::class, 'index'])->name('portal.workspaces.index');
    Route::get('/team-workspace/{workspace}/export-progress', [WorkspaceController::class, 'exportProgress'])->name('portal.workspaces.export-progress');
    Route::get('/team-workspace/search-users', [WorkspaceController::class, 'searchUsers'])->name('portal.workspaces.search-users');
    Route::post('/team-workspace/quick-create-user', [WorkspaceController::class, 'quickCreateUser'])->name('portal.workspaces.quick-create-user');
    Route::post('/team-workspace/{workspace}/titles', [WorkspaceController::class, 'storeTitle'])->name('portal.workspaces.titles.store');
    Route::delete('/team-workspace/{workspace}/titles/{title}', [WorkspaceController::class, 'destroyTitle'])->name('portal.workspaces.titles.destroy');
    Route::post('/team-workspace/{workspace}/members', [WorkspaceController::class, 'addMember'])->name('portal.workspaces.members.add');
    Route::patch('/team-workspace/{workspace}/members/{member}', [WorkspaceController::class, 'updateMember'])->name('portal.workspaces.members.update');
    Route::delete('/team-workspace/{workspace}/members/{member}', [WorkspaceController::class, 'removeMember'])->name('portal.workspaces.members.remove');

    Route::get('/team-workspace/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'show'])->name('portal.workspaces.boards.show');
    Route::put('/team-workspace/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'update'])->name('portal.workspaces.boards.update');
    Route::patch('/team-workspace/{workspace}/boards/{board}/star', [WorkspaceBoardController::class, 'toggleStar'])->name('portal.workspaces.boards.star');
    Route::delete('/team-workspace/{workspace}/boards/{board}', [WorkspaceBoardController::class, 'destroy'])->name('portal.workspaces.boards.destroy');
    Route::post('/team-workspace/{workspace}/boards/{board}/members', [WorkspaceBoardController::class, 'addMember'])->name('portal.workspaces.boards.members.add');
    Route::patch('/team-workspace/{workspace}/boards/{board}/members/{member}', [WorkspaceBoardController::class, 'updateMember'])->name('portal.workspaces.boards.members.update');
    Route::delete('/team-workspace/{workspace}/boards/{board}/members/{member}', [WorkspaceBoardController::class, 'removeMember'])->name('portal.workspaces.boards.members.remove');

    Route::post('/team-workspace/{workspace}/boards/{board}/lists', [WorkspaceKanbanController::class, 'storeList'])->name('portal.workspaces.lists.store');
    Route::patch('/team-workspace/{workspace}/boards/{board}/lists/{list}', [WorkspaceKanbanController::class, 'updateList'])->name('portal.workspaces.lists.update');
    Route::post('/team-workspace/{workspace}/boards/{board}/lists/reorder', [WorkspaceKanbanController::class, 'reorderLists'])->name('portal.workspaces.lists.reorder');
    Route::delete('/team-workspace/{workspace}/boards/{board}/lists/{list}', [WorkspaceKanbanController::class, 'destroyList'])->name('portal.workspaces.lists.destroy');

    Route::post('/team-workspace/{workspace}/boards/{board}/lists/{list}/cards', [WorkspaceKanbanController::class, 'storeCard'])->name('portal.workspaces.cards.store');
    Route::patch('/team-workspace/{workspace}/boards/{board}/cards/{card}', [WorkspaceKanbanController::class, 'updateCard'])->name('portal.workspaces.cards.update');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/move', [WorkspaceKanbanController::class, 'moveCard'])->name('portal.workspaces.cards.move');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/approve', [WorkspaceKanbanController::class, 'approveCard'])->name('portal.workspaces.cards.approve');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/reject', [WorkspaceKanbanController::class, 'rejectCard'])->name('portal.workspaces.cards.reject');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/grab', [WorkspaceKanbanController::class, 'grabCard'])->name('portal.workspaces.cards.grab');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/release', [WorkspaceKanbanController::class, 'releaseCard'])->name('portal.workspaces.cards.release');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/reference-files', [WorkspaceKanbanController::class, 'uploadReferenceFiles'])->name('portal.workspaces.cards.reference-files');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/submit-review', [WorkspaceKanbanController::class, 'submitReview'])->name('portal.workspaces.cards.submit-review');
    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/review', [WorkspaceKanbanController::class, 'reviewCard'])->name('portal.workspaces.cards.review');
    Route::delete('/team-workspace/{workspace}/boards/{board}/cards/{card}', [WorkspaceKanbanController::class, 'destroyCard'])->name('portal.workspaces.cards.destroy');

    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/checklists', [WorkspaceKanbanController::class, 'storeChecklistItem'])->name('portal.workspaces.checklists.store');
    Route::patch('/team-workspace/{workspace}/boards/{board}/cards/{card}/checklists/{checklist}', [WorkspaceKanbanController::class, 'toggleChecklistItem'])->name('portal.workspaces.checklists.toggle');
    Route::delete('/team-workspace/{workspace}/boards/{board}/cards/{card}/checklists/{checklist}', [WorkspaceKanbanController::class, 'destroyChecklistItem'])->name('portal.workspaces.checklists.destroy');

    Route::post('/team-workspace/{workspace}/boards/{board}/cards/{card}/comments', [WorkspaceKanbanController::class, 'storeComment'])->name('portal.workspaces.comments.store');
    Route::delete('/team-workspace/{workspace}/boards/{board}/cards/{card}/comments/{comment}', [WorkspaceKanbanController::class, 'destroyComment'])->name('portal.workspaces.comments.destroy');

    Route::post('/campus-tournaments', [CampusTournamentController::class, 'store'])
        ->name('campus-tournaments.store');
    Route::put('/campus-tournaments/{tournament}/resubmit', [CampusTournamentController::class, 'resubmit'])
        ->name('campus-tournaments.resubmit');
    Route::post('/campus-tournaments/{tournament}/approve', [CampusTournamentController::class, 'approve'])
        ->name('campus-tournaments.approve');
    Route::post('/campus-tournaments/{tournament}/reject', [CampusTournamentController::class, 'reject'])
        ->name('campus-tournaments.reject');
    Route::delete('/campus-tournaments/{tournament}', [CampusTournamentController::class, 'destroy'])
        ->name('campus-tournaments.destroy');

    // Tournament team registration
    Route::post('/campus-tournaments/{tournament}/teams', [TournamentRegistrationController::class, 'store'])
        ->name('tournament.teams.store');
    Route::post('/campus-tournaments/{tournament}/participants', [TournamentRegistrationController::class, 'storeSolo'])
        ->name('tournament.participants.store');
    Route::get('/campus-tournaments/{tournament}/solo-teams', [TournamentRegistrationController::class, 'indexSoloTeams'])
        ->name('tournament.solo-teams.index');
    Route::post('/tournament-teams/{team}/invitations', [TournamentRegistrationController::class, 'storeInvitation'])
        ->name('tournament.invitations.store');
    Route::post('/tournament-teams/{team}/solo-participants', [TournamentRegistrationController::class, 'joinSoloTeam'])
        ->name('tournament.solo-teams.join');
    Route::post('/tournament-invitations/{invitation}/respond', [TournamentRegistrationController::class, 'respond'])
        ->name('tournament.invitations.respond');
    Route::delete('/tournament-invitations/{invitation}', [TournamentRegistrationController::class, 'destroyInvitation'])
        ->name('tournament.invitations.destroy');
    Route::delete('/tournament-participants/{participant}', [TournamentRegistrationController::class, 'destroy'])
        ->name('tournament.participants.destroy');
});

// Protect the student portal with active student checks
Route::middleware(['auth', 'active.student'])->group(function () {
    Route::get('/StudentPortal', [StudentPortalController::class, 'index'])->name('student.portal');
    Route::post('/studentportal/profile', [StudentPortalController::class, 'updateProfile'])->name('student.profile.update');
    Route::post('/studentportal/mlbb/send-vc', [StudentPortalController::class, 'sendMlbbSyncCode'])->name('student.mlbb.send-vc');
    Route::post('/studentportal/mlbb/sync', [StudentPortalController::class, 'syncMlbbProfile'])->name('student.mlbb.sync');
    Route::post('/studentportal/renewal-approval/acknowledge', [StudentPortalController::class, 'acknowledgeRenewalApproval'])->name('student.renewal.approval.acknowledge');

    Route::post('/studentportal/renew', function (Request $request) {
        $request->validate([
            'studentId' => 'required|string|max:255',
            'proofOfEnrollment' => 'required|file|mimes:jpeg,jpg,png,pdf|max:2048',
            'school' => 'nullable|string|max:255',
            'course' => 'nullable|string|max:255',
            'yearLevel' => 'nullable|string|max:255',
            'firstName' => 'nullable|string|max:255',
            'lastName' => 'nullable|string|max:255',
        ]);

        $user = Auth::user();
        $oldProofPath = $user->proofOfEnrollment;
        $newProofPath = null;

        try {
            $file = $request->file('proofOfEnrollment');
            $filename = Str::uuid() . '.' . $file->getClientOriginalExtension();
            $destinationPath = public_path('uploads/proofs');
            File::ensureDirectoryExists($destinationPath);
            $file->move($destinationPath, $filename);
            $newProofPath = '/uploads/proofs/' . $filename;
            $user->proofOfEnrollment = $newProofPath;

            $user->studentId = $request->input('studentId');
            $user->university = $request->input('school', $user->university);
            $user->course = $request->input('course', $user->course);
            $user->year_level = $request->input('yearLevel', $user->year_level);
            $user->first_name = $request->input('firstName', $user->first_name);
            $user->surname = $request->input('lastName', $user->surname);
            $user->status = 'pending-review';

            if (!$user->renewal_requested_at) {
                $user->renewal_requested_at = now()->subDays(1);
            }
            $user->renewal_submitted_at = now();
            $user->save();

            if ($oldProofPath && $oldProofPath !== $newProofPath) {
                $oldAbsolutePath = public_path(ltrim($oldProofPath, '/'));

                if (File::exists($oldAbsolutePath)) {
                    File::delete($oldAbsolutePath);
                }
            }
        } catch (\Throwable $exception) {
            if ($newProofPath) {
                $newAbsolutePath = public_path(ltrim($newProofPath, '/'));

                if (File::exists($newAbsolutePath)) {
                    File::delete($newAbsolutePath);
                }
            }

            throw $exception;
        }

        return redirect()->back()->with('status', 'Renewal submitted successfully.');
    })->name('student.portal.renew');
});

Route::get('/RenewalReview', function () {
    $user = Auth::user();

    abort_unless($user?->user_type === 'Student', 404);

    if ($user->status === 'active') {
        return redirect()->route('student.portal');
    }

    abort_unless($user->status === 'pending-review', 404);

    return Inertia::render('Auth/RenewalReview');
})->middleware('auth')->name('renewal.review');

// Verification status pages
Route::middleware(['auth', 'redirect.status'])->group(function () {

    Route::get('/PendingVerification', function () {
        return Inertia::render('Auth/PendingVerification', [
            'userData' => Auth::user(),
        ]);
    })->name('pending.verification');

    Route::get('/RejectedVerification', function () {
        return Inertia::render('Auth/RejectedVerification', [
            'rejectionReason' => Auth::user()->rejection_reason,
            'rejectionChecklist' => Auth::user()->rejection_checklist ?? [],
            'userData' => Auth::user(),
        ]);
    })->name('rejected.verification');
});

// Re-apply route for rejected student
Route::post('/reapply', [RegisteredUserController::class, 'reapply'])
    ->middleware('auth')
    ->name('reapply');

// Admin actions (protected by auth and custom permissions)
Route::middleware(['auth:admin', 'admin', 'admin.audit'])->group(function () {
    Route::get('/Admin/Dashboard', [AdminDashboardController::class, 'index'])
        ->middleware('admin.permission:access_admin_dashboard')
        ->name('admin.dashboard');
    Route::get('/api/analytics/real-time', function () {
        $analyticsService = app(\App\Services\AnalyticsService::class);
        return response()->json($analyticsService->getRealTimeData());
    })->name('admin.analytics.real-time');
    Route::post('/admin/users/{id}/approve', [AdminDashboardController::class, 'approve'])
        ->middleware('admin.permission:approve_students')
        ->name('admin.users.approve');

    Route::post('/admin/users/{id}/reject', [AdminDashboardController::class, 'reject'])
        ->middleware('admin.permission:reject_students')
        ->name('admin.users.reject');

    Route::post('/admin/users/{id}/renewal', [AdminDashboardController::class, 'markRenewal'])
        ->middleware('admin.permission:renew_students')
        ->name('admin.users.renewal');

    Route::post('/admin/users/{id}/block', [AdminDashboardController::class, 'block'])
        ->middleware('admin.permission:block_students')
        ->name('admin.users.block');

    Route::post('/admin/users/{id}/promote', [AdminDashboardController::class, 'promote'])
        ->middleware('admin.permission:promote_students')
        ->name('admin.users.promote');

    // Admin Management Page
    Route::get('/Admin/AccountRolesAndPermissions', [AdminManagementController::class, 'index'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.management');

    Route::post('/admin/users/{id}/permissions', [AdminManagementController::class, 'updatePermissions'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.users.permissions.update');

    Route::put('/admin/users/{id}/role', [AdminManagementController::class, 'updateRole'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.users.role.update');

    // Admin Roles Management
    Route::post('/admin/roles', [AdminRoleController::class, 'store'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.roles.store');
    Route::put('/admin/roles/{id}', [AdminRoleController::class, 'update'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.roles.update');
    Route::delete('/admin/roles/{id}', [AdminRoleController::class, 'destroy'])
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.roles.destroy');

    Route::get('/admin/administrator-accounts', [AdminAccountController::class, 'index'])
        ->middleware('admin.permission:manage_admin_accounts')
        ->name('admin.accounts.index');
    Route::post('/admin/administrator-accounts', [AdminAccountController::class, 'store'])
        ->middleware('admin.permission:manage_admin_accounts')
        ->name('admin.accounts.store');
    Route::delete('/admin/administrator-accounts/{id}', [AdminAccountController::class, 'destroy'])
        ->middleware('admin.permission:manage_admin_accounts')
        ->name('admin.accounts.destroy');

    Route::redirect('/admin/permissions', '/Admin/AccountRolesAndPermissions')
        ->middleware('admin.permission:access_admin_management')
        ->name('admin.permissions.index');
    Route::put('/admin/permissions/{id}', [AdminPermissionController::class, 'update'])
        ->middleware('admin.permission:manage_admin_permissions')
        ->name('admin.permissions.update');

    Route::get('/admin/audit-logs', [AdminAuditLogController::class, 'index'])
        ->middleware('admin.permission:manage_audit_logs')
        ->name('admin.audit-logs.index');

    // Legacy MSL-1 admin modules adapted to MSLv2026.
    Route::get('/admin/pending-account-approvals', [PendingUserController::class, 'index'])
        ->middleware('admin.permission:manage_accounts')->name('admin.users.pending');
    Route::post('/admin/users/{user}/verify', [PendingUserController::class, 'verify'])
        ->middleware('admin.permission:manage_accounts')->name('admin.users.verify');
    Route::post('/admin/users/{user}/pending-approve', [PendingUserController::class, 'approve'])
        ->middleware('admin.permission:manage_accounts')->name('admin.users.pending-approve');
    Route::post('/admin/users/{user}/pending-reject', [PendingUserController::class, 'reject'])
        ->middleware('admin.permission:manage_accounts')->name('admin.users.pending-reject');

    Route::get('/admin/legacy-news', [LegacyContentController::class, 'news'])
        ->middleware('admin.permission:manage_news')->name('admin.news');
    Route::get('/admin/legacy-news/create', [LegacyContentController::class, 'createNews'])
        ->middleware('admin.permission:manage_news')->name('admin.news.create');
    Route::post('/admin/legacy-news', [LegacyContentController::class, 'storeNews'])
        ->middleware('admin.permission:manage_news')->name('admin.news.store');
    Route::get('/admin/legacy-news/{news}/edit', [LegacyContentController::class, 'editNews'])
        ->middleware('admin.permission:manage_news')->name('admin.news.edit');
    Route::put('/admin/legacy-news/{news}', [LegacyContentController::class, 'updateNews'])
        ->middleware('admin.permission:manage_news')->name('admin.news.update');
    Route::delete('/admin/legacy-news/{news}', [LegacyContentController::class, 'deleteNews'])
        ->middleware('admin.permission:manage_news')->name('admin.news.delete');

    Route::get('/admin/carousel', fn () => redirect()->route('admin.home-page.hero-carousel'))->name('admin.carousel');
    Route::post('/admin/carousel', [CarouselController::class, 'store'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.carousel.store');
    Route::put('/admin/carousel/{carousel}', [CarouselController::class, 'update'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.carousel.update');
    Route::delete('/admin/carousel/{carousel}', [CarouselController::class, 'destroy'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.carousel.delete');
    Route::post('/admin/carousel/reorder', [CarouselController::class, 'reorder'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.carousel.reorder');
    Route::post('/admin/carousel/load-placeholders', [CarouselController::class, 'loadPlaceholders'])
        ->middleware('admin.permission:manage_carousel|manage_homepage')->name('admin.carousel.load-placeholders');

    Route::get('/admin/event-photos', [EventPhotoController::class, 'index'])
        ->middleware('admin.permission:manage_event_photos')->name('admin.event-photos');
    Route::get('/admin/event-photos/create', [EventPhotoController::class, 'create'])
        ->middleware('admin.permission:manage_event_photos')->name('admin.event-photos.create');
    Route::post('/admin/event-photos', [EventPhotoController::class, 'store'])
        ->middleware('admin.permission:manage_event_photos')->name('admin.event-photos.store');
    Route::put('/admin/event-photos/{eventPhoto}', [EventPhotoController::class, 'update'])
        ->middleware('admin.permission:manage_event_photos')->name('admin.event-photos.update');
    Route::delete('/admin/event-photos/{eventPhoto}', [EventPhotoController::class, 'destroy'])
        ->middleware('admin.permission:manage_event_photos')->name('admin.event-photos.delete');

    Route::get('/admin/scheduled-events', [EventCalendarController::class, 'index'])
        ->middleware('admin.permission:manage_events')->name('admin.events');
    Route::get('/admin/scheduled-events/create', [EventCalendarController::class, 'create'])
        ->middleware('admin.permission:manage_events')->name('admin.events.create');
    Route::post('/admin/scheduled-events', [EventCalendarController::class, 'store'])
        ->middleware('admin.permission:manage_events')->name('admin.events.store');
    Route::get('/admin/scheduled-events/{event}/edit', [EventCalendarController::class, 'edit'])
        ->middleware('admin.permission:manage_events')->name('admin.events.edit');
    Route::put('/admin/scheduled-events/{event}', [EventCalendarController::class, 'update'])
        ->middleware('admin.permission:manage_events')->name('admin.events.update');
    Route::delete('/admin/scheduled-events/{event}', [EventCalendarController::class, 'destroy'])
        ->middleware('admin.permission:manage_events')->name('admin.events.delete');

    Route::get('/admin/public-msl-events', [MslEventController::class, 'index'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.index');
    Route::get('/admin/public-msl-events/create', [MslEventController::class, 'create'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.create');
    Route::post('/admin/public-msl-events', [MslEventController::class, 'store'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.store');
    Route::get('/admin/public-msl-events/{mslEvent}/edit', [MslEventController::class, 'edit'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.edit');
    Route::put('/admin/public-msl-events/{mslEvent}', [MslEventController::class, 'update'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.update');
    Route::put('/admin/public-msl-events/{mslEvent}/status', [MslEventController::class, 'updateStatus'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.update-status');
    Route::delete('/admin/public-msl-events/{mslEvent}', [MslEventController::class, 'destroy'])
        ->middleware('admin.permission:manage_msl_events')->name('admin.msl-events.destroy');

    Route::get('/Admin/WebsiteSettings', [SettingsController::class, 'index'])
        ->middleware('admin.permission:manage_settings')->name('admin.settings');
    Route::post('/Admin/WebsiteSettings', [SettingsController::class, 'update'])
        ->middleware('admin.permission:manage_settings')->name('admin.settings.update');
    Route::get('/admin/footer-content', [FooterController::class, 'index'])
        ->middleware('admin.permission:manage_footer')->name('admin.footer');
    Route::post('/admin/footer-content', [FooterController::class, 'update'])
        ->middleware('admin.permission:manage_footer')->name('admin.footer.update');

    Route::get('/Admin/ShareLinks', [ShareLinkController::class, 'index'])
        ->middleware('admin.permission:manage_share_links')->name('admin.share-links.index');
    Route::post('/Admin/ShareLinks', [ShareLinkController::class, 'store'])
        ->middleware('admin.permission:manage_share_links')->name('admin.share-links.store');
    Route::put('/admin/share-links/{shortLink}', [ShareLinkController::class, 'update'])
        ->middleware('admin.permission:manage_share_links')->name('admin.share-links.update');
    Route::delete('/admin/share-links/{shortLink}', [ShareLinkController::class, 'destroy'])
        ->middleware('admin.permission:manage_share_links')->name('admin.share-links.destroy');

    Route::get('/admin/duplicate-usernames/check', [LegacyContentController::class, 'duplicateUsernames'])
        ->middleware('admin.permission:manage_accounts')->name('admin.duplicate-usernames.check');
    Route::get('/admin/faulty-username', [LegacyContentController::class, 'faultyUsernames'])
        ->middleware('admin.permission:manage_accounts')->name('admin.faulty-username.index');
    Route::post('/admin/faulty-username/send-email/{userId}', [LegacyContentController::class, 'faultyUsernameEmail'])
        ->middleware('admin.permission:manage_accounts')->name('admin.faulty-username.send-email');
    Route::post('/admin/faulty-username/send-selected', [LegacyContentController::class, 'faultyUsernameSelected'])
        ->middleware('admin.permission:manage_accounts')->name('admin.faulty-username.send-selected');
    Route::post('/admin/faulty-username/send-all', [LegacyContentController::class, 'faultyUsernameSelected'])
        ->middleware('admin.permission:manage_accounts')->name('admin.faulty-username.send-all');
    Route::get('/admin/faulty-username/stats', [LegacyContentController::class, 'faultyUsernameStats'])
        ->middleware('admin.permission:manage_accounts')->name('admin.faulty-username.stats');

    Route::get('/Change-Username/{user_id?}', [LegacyContentController::class, 'duplicateUsernameForm'])
        ->middleware('admin.permission:manage_accounts')->name('admin.duplicate-usernames.form');
    Route::post('/Change-Username/{user_id}', [LegacyContentController::class, 'updateUsername'])
        ->middleware('admin.permission:manage_accounts')->name('admin.duplicate-usernames.update');
    Route::get('/Admin/UserRegions', [LegacyContentController::class, 'userRegions'])
        ->middleware('admin.permission:manage_accounts')->name('admin.user-regions');

    Route::get('/admin/student-leaders', [StudentLeaderController::class, 'index'])
        ->middleware('admin.permission:manage_sl')->name('admin.sl-management');
    Route::redirect('/admin/account-management', '/admin/student-leaders');
    Route::post('/admin/users/{user}/update-role', [StudentLeaderController::class, 'updateRole'])
        ->middleware('admin.permission:manage_sl')->name('admin.users.update-role');
    Route::post('/admin/users/{user}/promote-sl', [StudentLeaderController::class, 'promote'])
        ->middleware('admin.permission:manage_sl')->name('admin.users.promote-sl');
    Route::post('/admin/users/{user}/demote-sl', [StudentLeaderController::class, 'demote'])
        ->middleware('admin.permission:manage_sl')->name('admin.users.demote-sl');
    Route::get('/Admin/RegionalAdminAccounts', [RegionalAdminManagementController::class, 'index'])
        ->middleware('admin.permission:manage_regional_admins')->name('admin.regional-admin-management');
    Route::get('/admin/regional-admin-accounts/search-students', [RegionalAdminManagementController::class, 'searchStudents'])
        ->middleware('admin.permission:manage_regional_admins')->name('admin.regional-admins.search-students');
    Route::post('/admin/users/{user}/promote-regional-admin', [RegionalAdminManagementController::class, 'promote'])
        ->middleware('admin.permission:manage_regional_admins')->name('admin.users.promote-regional-admin');
    Route::post('/admin/users/{user}/regional-admin-schools', [RegionalAdminManagementController::class, 'updateSchools'])
        ->middleware('admin.permission:manage_regional_admins')->name('admin.users.regional-admin-schools');
    Route::post('/admin/users/{user}/demote-regional-admin', [RegionalAdminManagementController::class, 'demote'])
        ->middleware('admin.permission:manage_regional_admins')->name('admin.users.demote-regional-admin');

    // School Management
    Route::get('/Admin/SchoolManagement', [SchoolManagementController::class, 'index'])
        ->middleware('admin.permission:manage_schools')->name('admin.school-management');
    Route::post('/Admin/SchoolManagement', [SchoolManagementController::class, 'store'])
        ->middleware('admin.permission:manage_schools')->name('admin.schools.store');
    Route::put('/admin/school-management/{id}', [SchoolManagementController::class, 'update'])
        ->middleware('admin.permission:manage_schools')->name('admin.schools.update');
    Route::post('/admin/school-management/{id}/toggle-status', [SchoolManagementController::class, 'toggleStatus'])
        ->middleware('admin.permission:manage_schools')->name('admin.schools.toggle-status');

    Route::get('/admin/violation-reports', [ViolationReportAdminController::class, 'index'])
        ->middleware('admin.permission:manage_violation_reports')->name('admin.violation-reports.index');
    Route::put('/admin/violation-reports/{report}', [ViolationReportAdminController::class, 'update'])
        ->middleware('admin.permission:manage_violation_reports')->name('admin.violation-reports.update');

    Route::get('/admin/analytics', [AnalyticsController::class, 'index'])
        ->middleware('admin.permission:access_admin_dashboard')->name('admin.analytics');

    Route::post('/admin/custom-user-list/logout', [AdminAuthController::class, 'logout'])
        ->middleware('admin')->name('admin.custom-user-list.logout');
    Route::get('/admin/custom-user-list', [LegacyContentController::class, 'customUserList'])
        ->middleware('admin.permission:manage_accounts')->name('admin.custom-user-list');
    Route::post('/admin/custom-user-list/email', [LegacyContentController::class, 'customUserListEmail'])
        ->middleware('admin.permission:manage_accounts');
    Route::post('/admin/custom-user-list/delete', [LegacyContentController::class, 'customUserListDelete'])
        ->middleware('admin.permission:manage_accounts');

    Route::resource('/admin/mcc-seasons', MCCSeasonController::class)->names([
        'index' => 'admin.mcc-seasons.index', 'create' => 'admin.mcc-seasons.create', 'store' => 'admin.mcc-seasons.store',
        'show' => 'admin.mcc-seasons.show', 'edit' => 'admin.mcc-seasons.edit', 'update' => 'admin.mcc-seasons.update',
        'destroy' => 'admin.mcc-seasons.destroy',
    ])->middleware('admin.permission:manage_mcc_seasons');
    Route::post('/admin/mcc-seasons/{id}/toggle-active', [MCCSeasonController::class, 'toggleActive'])
        ->middleware('admin.permission:manage_mcc_seasons')->name('admin.mcc-seasons.toggle-active');
    Route::post('/admin/mcc-seasons/upload-image', [MCCSeasonController::class, 'uploadImage'])
        ->middleware('admin.permission:manage_mcc_seasons')->name('admin.mcc-seasons.upload-image');
    Route::post('/admin/mcc-seasons/{id}/content', [MCCSeasonController::class, 'updateContent'])
        ->middleware('admin.permission:manage_mcc_seasons')->name('admin.mcc-seasons.update-content');
    Route::delete('/admin/mcc-seasons/{seasonId}/content/{contentId}', [MCCSeasonController::class, 'deleteContent'])
        ->middleware('admin.permission:manage_mcc_seasons')->name('admin.mcc-seasons.delete-content');

    // Legacy URLs redirect to the renamed admin pages.
    Route::redirect('/admin/management', '/Admin/AccountRolesAndPermissions');
    Route::redirect('/admin/accounts', '/admin/administrator-accounts');
    Route::redirect('/Admin/Users/Pending', '/admin/pending-account-approvals');
    Route::redirect('/admin/news', '/admin/legacy-news');
    Route::get('/admin/news/create', fn () => redirect()->route('admin.news.create'));
    Route::get('/admin/news/{news}/edit', fn ($news) => redirect()->route('admin.news.edit', $news))->whereNumber('news');
    Route::redirect('/admin/events', '/admin/scheduled-events');
    Route::get('/admin/events/create', fn () => redirect()->route('admin.events.create'));
    Route::get('/admin/events/{event}/edit', fn ($event) => redirect()->route('admin.events.edit', $event))->whereNumber('event');
    Route::redirect('/admin/msl-events', '/admin/public-msl-events');
    Route::get('/admin/msl-events/create', fn () => redirect()->route('admin.msl-events.create'));
    Route::get('/admin/msl-events/{mslEvent}/edit', fn ($mslEvent) => redirect()->route('admin.msl-events.edit', $mslEvent))->whereNumber('mslEvent');
    Route::redirect('/admin/settings', '/Admin/WebsiteSettings');
    Route::redirect('/admin/footer', '/admin/footer-content');
    Route::redirect('/admin/sl-management', '/admin/student-leaders');
    Route::redirect('/admin/regional-admin-management', '/Admin/RegionalAdminAccounts');

    Route::get('/Oppo-settings', [OppoSettingsController::class, 'index'])
        ->middleware('admin.permission:manage_oppo_settings')->name('admin.oppo-settings.index');
    Route::post('/Oppo-settings', [OppoSettingsController::class, 'store'])
        ->middleware('admin.permission:manage_oppo_settings')->name('admin.oppo-settings.store');
    Route::delete('/Oppo-settings/{id}', [OppoSettingsController::class, 'destroy'])
        ->middleware('admin.permission:manage_oppo_settings')->name('admin.oppo-settings.destroy');
    Route::post('/Oppo-settings/dates', [OppoSettingsController::class, 'storeDate'])
        ->middleware('admin.permission:manage_oppo_settings')->name('admin.oppo-settings.dates.store');
    Route::delete('/Oppo-settings/dates/{id}', [OppoSettingsController::class, 'destroyDate'])
        ->middleware('admin.permission:manage_oppo_settings')->name('admin.oppo-settings.dates.destroy');
});

Route::get('/api/oppo-roadshow/schools', [OppoSettingsController::class, 'getRoadshowSchools'])->name('oppo.roadshow.schools');
Route::get('/api/oppo-roadshow/data', [OppoSettingsController::class, 'getRoadshowData'])->name('oppo.roadshow.data');

require __DIR__.'/auth.php';

Route::get('/StudentLeader', [\App\Http\Controllers\StudentLeaderDirectoryController::class, 'index'])
    ->middleware('auth')
    ->name('student.leader');

Route::get('/RegionalAdmin', [\App\Http\Controllers\Admin\RegionalAdminController::class, 'index'])
    ->middleware('auth')
    ->name('regional.admin');

Route::post('/RegionalAdmin/background', [\App\Http\Controllers\Admin\RegionalAdminController::class, 'updateBackground'])
    ->middleware('auth')
    ->name('regional.admin.background');

Route::get('/CoreAdmin', function () {
    $user = Auth::user();
    abort_unless($user && in_array($user->user_type, ['Core Admin', 'Super Admin'], true), 403, 'Unauthorized access.');

    return Inertia::render('VerificationPages/CoreAdmin');
})->middleware('auth')->name('core.admin');

// TEST PAGE ROUTES
Route::get('/Testpage', function () {
    return Inertia::render('Testpage');
})->name('Testpage');

// FORGOT PASSWORD / USERNAME + ACCOUNT CREATION (staging paths + Evren aliases)


Route::get('/ForgotUsername', function () {
    return Inertia::render('Login/components/ForgotUsername');
})->name('forgot.username');
Route::redirect('/forgot-username', '/ForgotUsername');

Route::get('/AccountCreation/SHS', function () {
    return Inertia::render('AccountCreation/SHSRegister');
})->middleware('guest')->name('shs.register');
Route::redirect('/register/shs', '/AccountCreation/SHS');

Route::get('/AccountCreation/College', function () {
    return Inertia::render('AccountCreation/CollegeRegister');
})->middleware('guest')->name('college.register');
Route::redirect('/register/college', '/AccountCreation/College');

// Public routes to fetch news data
Route::get('/api/news/articles', [NewsController::class, 'getArticles']);
Route::get('/api/news/highlights', [NewsController::class, 'getHighlights']);
Route::get('/api/news/related', [NewsController::class, 'getRelatedArticles']);

// Public school search routes for registration autocomplete
Route::get('/api/schools/college', [\App\Http\Controllers\Api\SchoolSearchController::class, 'searchCollege'])->name('schools.search.college');
Route::get('/api/schools/shs', [\App\Http\Controllers\Api\SchoolSearchController::class, 'searchSHS'])->name('schools.search.shs');


// Register legacy page redirects after the canonical routes.
require __DIR__.'/legacy-pages.php';
