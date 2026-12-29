<?php

namespace App\Http\Controllers;

use App\Support\WorkspaceActorResolver;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PortalWorkspaceController extends Controller
{
    public function index(Request $request): Response
    {
        $actor = WorkspaceActorResolver::resolve($request);
        abort_unless($actor !== null, 403, 'You are not assigned to any Team Workspace project yet.');

        $payload = WorkspaceActorResolver::buildHubPayload($actor);

        return Inertia::render('Portal/TeamWorkspace', [
            'workspaces' => $payload['workspaces'],
            'starredBoards' => $payload['starredBoards'],
            'overview' => $payload['overview'],
            'actorRole' => $payload['actorRole'],
            'actorName' => $actor->name,
            'projectUrlPrefix' => '/team-workspace',
        ]);
    }
}
