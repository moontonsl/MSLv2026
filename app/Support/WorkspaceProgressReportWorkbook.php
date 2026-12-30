<?php

namespace App\Support;

use App\Models\AdminUser;
use App\Models\Workspace;
use App\Models\WorkspaceBoard;
use App\Models\WorkspaceCard;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Border;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class WorkspaceProgressReportWorkbook
{
    public function download(
        Workspace $workspace,
        AdminUser $actor,
        ?WorkspaceBoard $board = null,
    ): StreamedResponse {
        $spreadsheet = $this->build($workspace, $actor, $board);

        $deptSlug = Str::of($workspace->name)->ascii()->slug('_')->limit(40, '')->toString() ?: 'department';
        $scopePart = $board
            ? '_'.(Str::of($board->title)->ascii()->slug('_')->limit(35, '')->toString() ?: 'project')
            : '';
        $date = now('Asia/Manila')->format('Y-m-d');
        $filename = "Team_Progress_Report_{$deptSlug}{$scopePart}_{$date}.xlsx";

        return response()->streamDownload(function () use ($spreadsheet): void {
            (new Xlsx($spreadsheet))->save('php://output');
            $spreadsheet->disconnectWorksheets();
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    public function build(
        Workspace $workspace,
        AdminUser $actor,
        ?WorkspaceBoard $onlyBoard = null,
    ): Spreadsheet {
        $workspace->load([
            'members.adminUser:id,name,email,role',
            'boards' => function ($q) use ($onlyBoard) {
                $q->where('is_archived', false)->orderBy('title');
                if ($onlyBoard) {
                    $q->where('id', $onlyBoard->id);
                }
                $q->with([
                    'members.adminUser:id,name,email,role',
                    'lists' => fn ($lq) => $lq->orderBy('position')->orderBy('id'),
                    'lists.cards' => fn ($cq) => $cq
                        ->where('is_archived', false)
                        ->where(function ($sub) {
                            $sub->whereNull('approval_status')
                                ->orWhere('approval_status', WorkspaceCard::APPROVAL_APPROVED);
                        })
                        ->with(['checklists', 'submitter:id,name'])
                        ->orderBy('position')
                        ->orderBy('id'),
                ]);
            },
        ]);

        $teamLeader = $workspace->teamLeader();
        $boards = $workspace->boards;
        $todayStart = now('Asia/Manila')->startOfDay();

        // Build roster excluding Super Admins
        $memberRoster = [];
        foreach ($workspace->members as $wm) {
            if (! $wm->adminUser || $wm->adminUser->isSuperAdmin()) {
                continue;
            }
            $memberRoster[(int) $wm->admin_user_id] = [
                'name' => $wm->adminUser->name,
                'email' => $wm->adminUser->email,
                'role' => $wm->is_team_leader ? Workspace::TEAM_LEADER_TITLE : ($wm->team_role ?: 'Member'),
                'total' => 0,
                'pending' => 0,
                'in_progress' => 0,
                'in_review' => 0,
                'completed' => 0,
                'overdue' => 0,
            ];
        }
        foreach ($boards as $board) {
            foreach ($board->members as $bm) {
                if (! $bm->adminUser || $bm->adminUser->isSuperAdmin()) {
                    continue;
                }
                $uid = (int) $bm->admin_user_id;
                if (! isset($memberRoster[$uid])) {
                    $memberRoster[$uid] = [
                        'name' => $bm->adminUser->name,
                        'email' => $bm->adminUser->email,
                        'role' => $bm->team_role ?: 'Member',
                        'total' => 0,
                        'pending' => 0,
                        'in_progress' => 0,
                        'in_review' => 0,
                        'completed' => 0,
                        'overdue' => 0,
                    ];
                }
            }
        }

        // Aggregate metrics across projects, members, and individual tasks
        $totals = [
            'projects' => $boards->count(),
            'members' => count($memberRoster),
            'tasks' => 0,
            'revision' => 0,
            'task' => 0,
            'in_progress' => 0,
            'in_review' => 0,
            'done' => 0,
            'overdue' => 0,
            'unassigned' => 0,
        ];

        $projectRows = [];
        $taskRows = [];

        foreach ($boards as $board) {
            $pStats = [
                'title' => $board->title,
                'total' => 0,
                'revision' => 0,
                'task' => 0,
                'in_progress' => 0,
                'in_review' => 0,
                'done' => 0,
                'overdue' => 0,
            ];

            foreach ($board->lists as $list) {
                $stage = $this->classifyStage($list->title);

                foreach ($list->cards as $card) {
                    $totals['tasks']++;
                    $pStats['total']++;
                    $totals[$stage]++;
                    $pStats[$stage]++;

                    $isOverdue = $stage !== 'done'
                        && $card->due_date !== null
                        && $card->due_date->lt($todayStart);

                    if ($isOverdue) {
                        $totals['overdue']++;
                        $pStats['overdue']++;
                    }

                    $assigneeIds = array_values(array_filter(array_map(
                        'intval',
                        is_array($card->assignee_ids) ? $card->assignee_ids : []
                    )));

                    if (empty($assigneeIds)) {
                        $totals['unassigned']++;
                    }

                    $assigneeNames = [];
                    foreach ($assigneeIds as $uid) {
                        if (isset($memberRoster[$uid])) {
                            $assigneeNames[] = $memberRoster[$uid]['name'];
                            $memberRoster[$uid]['total']++;
                            if ($stage === 'done') {
                                $memberRoster[$uid]['completed']++;
                            } elseif ($stage === 'in_review') {
                                $memberRoster[$uid]['in_review']++;
                            } elseif ($stage === 'in_progress') {
                                $memberRoster[$uid]['in_progress']++;
                            } else {
                                $memberRoster[$uid]['pending']++;
                            }
                            if ($isOverdue) {
                                $memberRoster[$uid]['overdue']++;
                            }
                        }
                    }

                    $checkTotal = $card->checklists->count();
                    $checkDone = $card->checklists->where('is_completed', true)->count();
                    $checklistText = $checkTotal > 0 ? "{$checkDone}/{$checkTotal}" : '—';

                    $proofParts = [];
                    $subLinks = is_array($card->submission_links) ? $card->submission_links : [];
                    $subAtts = is_array($card->submission_attachments) ? $card->submission_attachments : [];
                    if (count($subLinks) > 0) {
                        $proofParts[] = count($subLinks).' link(s): '.collect($subLinks)->pluck('url')->filter()->implode(', ');
                    }
                    if (count($subAtts) > 0) {
                        $proofParts[] = count($subAtts).' file(s): '.collect($subAtts)->pluck('name')->filter()->implode(', ');
                    }
                    if (trim((string) $card->submission_notes) !== '') {
                        $proofParts[] = trim((string) $card->submission_notes);
                    }

                    $taskRows[] = [
                        'project' => $board->title,
                        'stage' => $list->title,
                        'stage_key' => $stage,
                        'title' => $card->title,
                        'priority' => ucfirst((string) ($card->priority ?: 'medium')),
                        'assignees' => ! empty($assigneeNames) ? implode(', ', $assigneeNames) : 'Unassigned (Open)',
                        'due_date' => $card->due_date?->format('Y-m-d') ?? '—',
                        'overdue' => $isOverdue ? 'Yes' : 'No',
                        'checklist' => $checklistText,
                        'proof' => ! empty($proofParts) ? implode(' | ', $proofParts) : '—',
                        'revision_note' => trim((string) $card->revision_note) !== '' ? trim((string) $card->revision_note) : '—',
                        'updated_at' => $card->updated_at?->timezone('Asia/Manila')->format('Y-m-d g:i A') ?? '—',
                    ];
                }
            }

            $projectRows[] = $pStats;
        }

        $spreadsheet = new Spreadsheet;
        $spreadsheet->getProperties()
            ->setCreator('MSL Philippines')
            ->setTitle($workspace->name.' Team Progress Report')
            ->setSubject('Department Team Progress Report');

        $this->buildSummarySheet($spreadsheet, $workspace, $actor, $onlyBoard, $teamLeader?->adminUser?->name, $totals, $projectRows);
        $this->buildTeamMembersSheet($spreadsheet, array_values($memberRoster));
        $this->buildTaskDetailsSheet($spreadsheet, $taskRows);

        $spreadsheet->setActiveSheetIndex(0);

        return $spreadsheet;
    }

    private function classifyStage(?string $listTitle): string
    {
        $t = mb_strtolower(trim((string) $listTitle));
        if (str_contains($t, 'done') || str_contains($t, 'complete') || str_contains($t, 'finish')) {
            return 'done';
        }
        if (str_contains($t, 'review') || str_contains($t, 'checking')) {
            return 'in_review';
        }
        if (str_contains($t, 'progress') || str_contains($t, 'ongoing') || str_contains($t, 'doing')) {
            return 'in_progress';
        }
        if (str_contains($t, 'backlog') || str_contains($t, 'revision')) {
            return 'revision';
        }

        return 'task';
    }

    private function formatRate(int $completed, int $total): string
    {
        if ($total <= 0) {
            return '0%';
        }

        return round(($completed / $total) * 100, 1).'%';
    }

    /**
     * @param  array<string, int>  $totals
     * @param  array<int, array<string, mixed>>  $projectRows
     */
    private function buildSummarySheet(
        Spreadsheet $spreadsheet,
        Workspace $workspace,
        AdminUser $actor,
        ?WorkspaceBoard $onlyBoard,
        ?string $teamLeaderName,
        array $totals,
        array $projectRows,
    ): void {
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Summary');

        // Title Banner
        $sheet->setCellValue('A1', 'MSL PHILIPPINES — TEAM PROGRESS REPORT');
        $sheet->mergeCells('A1:I1');
        $sheet->getStyle('A1:I1')->applyFromArray([
            'font' => ['bold' => true, 'size' => 14, 'color' => ['rgb' => '111111']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FBBF24']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_LEFT, 'vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $sheet->getRowDimension(1)->setRowHeight(30);

        $metadata = [
            ['Department', $workspace->name],
            ['Report Scope', $onlyBoard ? "Project: {$onlyBoard->title}" : 'All Department Projects'],
            ['Team Leader', $teamLeaderName ?: 'Unassigned'],
            ['Generated By', $actor->name],
            ['Generated At', now('Asia/Manila')->format('F j, Y g:i A').' (PHT)'],
        ];

        foreach ($metadata as $idx => [$label, $value]) {
            $r = $idx + 2;
            $sheet->setCellValue("A{$r}", $label);
            $sheet->setCellValueExplicit("B{$r}", (string) $value, DataType::TYPE_STRING);
            $sheet->mergeCells("B{$r}:I{$r}");
            $sheet->getStyle("A{$r}")->getFont()->setBold(true);
            $sheet->getStyle("A{$r}:I{$r}")->applyFromArray([
                'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'E5E7EB']]],
            ]);
            $sheet->getStyle("A{$r}")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('F3F4F6');
        }

        // Overall KPI Section
        $kpiTitleRow = 8;
        $sheet->setCellValue("A{$kpiTitleRow}", 'OVERALL TEAM SNAPSHOT');
        $sheet->mergeCells("A{$kpiTitleRow}:I{$kpiTitleRow}");
        $this->styleSectionHeader($sheet, "A{$kpiTitleRow}:I{$kpiTitleRow}");

        $kpiHeaders = ['Active Projects', 'Team Members', 'Total Tasks', 'Completed (Done)', 'In Progress', 'In Review', 'Pending / Revision', 'Overdue', 'Completion Rate'];
        $kpiValues = [
            $totals['projects'],
            $totals['members'],
            $totals['tasks'],
            $totals['done'],
            $totals['in_progress'],
            $totals['in_review'],
            $totals['task'] + $totals['revision'],
            $totals['overdue'],
            $this->formatRate($totals['done'], $totals['tasks']),
        ];

        $kpiHeaderRow = 9;
        $kpiValueRow = 10;
        foreach ($kpiHeaders as $i => $h) {
            $col = Coordinate::stringFromColumnIndex($i + 1);
            $sheet->setCellValue("{$col}{$kpiHeaderRow}", $h);
            $sheet->setCellValue("{$col}{$kpiValueRow}", $kpiValues[$i]);
        }
        $this->styleTableHeader($sheet, "A{$kpiHeaderRow}:I{$kpiHeaderRow}");
        $sheet->getStyle("A{$kpiValueRow}:I{$kpiValueRow}")->applyFromArray([
            'font' => ['bold' => true, 'size' => 12],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'D1D5DB']]],
        ]);
        $sheet->getRowDimension($kpiValueRow)->setRowHeight(24);
        if ($totals['overdue'] > 0) {
            $sheet->getStyle("H{$kpiValueRow}")->getFont()->getColor()->setRGB('DC2626');
        }
        $sheet->getStyle("D{$kpiValueRow}")->getFont()->getColor()->setRGB('059669');

        // Project Breakdown Section
        $projTitleRow = 12;
        $sheet->setCellValue("A{$projTitleRow}", 'PROJECT PROGRESS BREAKDOWN');
        $sheet->mergeCells("A{$projTitleRow}:I{$projTitleRow}");
        $this->styleSectionHeader($sheet, "A{$projTitleRow}:I{$projTitleRow}");

        $projHeaderRow = 13;
        $projHeaders = ['Project', 'Total Tasks', 'Backlog / Revision', 'Task', 'In Progress', 'In Review', 'Done', 'Overdue', 'Completion %'];
        foreach ($projHeaders as $i => $h) {
            $sheet->setCellValue([$i + 1, $projHeaderRow], $h);
        }
        $this->styleTableHeader($sheet, "A{$projHeaderRow}:I{$projHeaderRow}");

        $row = $projHeaderRow + 1;
        if (empty($projectRows)) {
            $sheet->setCellValue("A{$row}", 'No active projects yet.');
            $sheet->mergeCells("A{$row}:I{$row}");
            $row++;
        } else {
            foreach ($projectRows as $p) {
                $sheet->setCellValueExplicit("A{$row}", (string) $p['title'], DataType::TYPE_STRING);
                $sheet->setCellValue("B{$row}", $p['total']);
                $sheet->setCellValue("C{$row}", $p['revision']);
                $sheet->setCellValue("D{$row}", $p['task']);
                $sheet->setCellValue("E{$row}", $p['in_progress']);
                $sheet->setCellValue("F{$row}", $p['in_review']);
                $sheet->setCellValue("G{$row}", $p['done']);
                $sheet->setCellValue("H{$row}", $p['overdue']);
                $sheet->setCellValue("I{$row}", $this->formatRate($p['done'], $p['total']));

                $sheet->getStyle("B{$row}:I{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
                $sheet->getStyle("A{$row}:I{$row}")->applyFromArray([
                    'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'E5E7EB']]],
                ]);
                if ($p['overdue'] > 0) {
                    $sheet->getStyle("H{$row}")->getFont()->setBold(true)->getColor()->setRGB('DC2626');
                }
                $row++;
            }
        }

        $this->autoSizeColumns($sheet, 9, [1 => 30]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $members
     */
    private function buildTeamMembersSheet(Spreadsheet $spreadsheet, array $members): void
    {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Team Members');

        $headers = [
            'Member Name',
            'Email',
            'Job Description',
            'Total Assigned',
            'Pending / Revision',
            'In Progress',
            'In Review',
            'Completed (Done)',
            'Overdue',
            'Completion %',
        ];

        foreach ($headers as $i => $h) {
            $sheet->setCellValue([$i + 1, 1], $h);
        }
        $this->styleTableHeader($sheet, 'A1:J1');
        $sheet->freezePane('A2');

        usort($members, fn (array $a, array $b) => strcmp($a['name'], $b['name']));

        $row = 2;
        $sumTotal = $sumPending = $sumProg = $sumRev = $sumDone = $sumOverdue = 0;

        foreach ($members as $m) {
            $sumTotal += $m['total'];
            $sumPending += $m['pending'];
            $sumProg += $m['in_progress'];
            $sumRev += $m['in_review'];
            $sumDone += $m['completed'];
            $sumOverdue += $m['overdue'];

            $sheet->setCellValueExplicit("A{$row}", (string) $m['name'], DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("B{$row}", (string) $m['email'], DataType::TYPE_STRING);
            $sheet->setCellValueExplicit("C{$row}", (string) $m['role'], DataType::TYPE_STRING);
            $sheet->setCellValue("D{$row}", $m['total']);
            $sheet->setCellValue("E{$row}", $m['pending']);
            $sheet->setCellValue("F{$row}", $m['in_progress']);
            $sheet->setCellValue("G{$row}", $m['in_review']);
            $sheet->setCellValue("H{$row}", $m['completed']);
            $sheet->setCellValue("I{$row}", $m['overdue']);
            $sheet->setCellValue("J{$row}", $this->formatRate($m['completed'], $m['total']));

            $sheet->getStyle("D{$row}:J{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
            $sheet->getStyle("A{$row}:J{$row}")->applyFromArray([
                'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'E5E7EB']]],
            ]);
            if ($m['overdue'] > 0) {
                $sheet->getStyle("I{$row}")->getFont()->setBold(true)->getColor()->setRGB('DC2626');
            }
            $row++;
        }

        // Totals Row
        $sheet->setCellValue("A{$row}", 'TOTAL');
        $sheet->setCellValue("D{$row}", $sumTotal);
        $sheet->setCellValue("E{$row}", $sumPending);
        $sheet->setCellValue("F{$row}", $sumProg);
        $sheet->setCellValue("G{$row}", $sumRev);
        $sheet->setCellValue("H{$row}", $sumDone);
        $sheet->setCellValue("I{$row}", $sumOverdue);
        $sheet->setCellValue("J{$row}", $this->formatRate($sumDone, $sumTotal));
        $sheet->getStyle("A{$row}:J{$row}")->applyFromArray([
            'font' => ['bold' => true],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FEF3C7']],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'D97706']]],
        ]);
        $sheet->getStyle("D{$row}:J{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

        $this->autoSizeColumns($sheet, 10, [1 => 24, 2 => 28, 3 => 20]);
    }

    /**
     * @param  array<int, array<string, mixed>>  $taskRows
     */
    private function buildTaskDetailsSheet(Spreadsheet $spreadsheet, array $taskRows): void
    {
        $sheet = $spreadsheet->createSheet();
        $sheet->setTitle('Task Details');

        $headers = [
            'Project',
            'Column / Status',
            'Task Title',
            'Priority',
            'Assignees',
            'Due Date',
            'Overdue',
            'Checklist',
            'Submitted Output / Proof',
            'Revision Note',
            'Last Updated',
        ];

        foreach ($headers as $i => $h) {
            $sheet->setCellValue([$i + 1, 1], $h);
        }
        $this->styleTableHeader($sheet, 'A1:K1');
        $sheet->freezePane('A2');

        $row = 2;
        foreach ($taskRows as $t) {
            $values = [
                $t['project'],
                $t['stage'],
                $t['title'],
                $t['priority'],
                $t['assignees'],
                $t['due_date'],
                $t['overdue'],
                $t['checklist'],
                $t['proof'],
                $t['revision_note'],
                $t['updated_at'],
            ];

            foreach ($values as $idx => $val) {
                $sheet->setCellValueExplicit([$idx + 1, $row], (string) $val, DataType::TYPE_STRING);
            }

            $sheet->getStyle("A{$row}:K{$row}")->applyFromArray([
                'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => 'E5E7EB']]],
                'alignment' => ['vertical' => Alignment::VERTICAL_TOP, 'wrapText' => true],
            ]);
            $sheet->getStyle("D{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);
            $sheet->getStyle("F{$row}:H{$row}")->getAlignment()->setHorizontal(Alignment::HORIZONTAL_CENTER);

            if ($t['overdue'] === 'Yes') {
                $sheet->getStyle("G{$row}")->applyFromArray([
                    'font' => ['bold' => true, 'color' => ['rgb' => 'DC2626']],
                    'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FEE2E2']],
                ]);
            }
            if ($t['stage_key'] === 'done') {
                $sheet->getStyle("B{$row}")->applyFromArray([
                    'font' => ['bold' => true, 'color' => ['rgb' => '065F46']],
                    'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'D1FAE5']],
                ]);
            }

            $row++;
        }

        $this->autoSizeColumns($sheet, 11, [1 => 22, 2 => 18, 3 => 32, 5 => 26, 9 => 38, 10 => 28, 11 => 20]);
    }

    private function styleSectionHeader($sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'size' => 11, 'color' => ['rgb' => '92400E']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'FEF3C7']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_LEFT, 'vertical' => Alignment::VERTICAL_CENTER],
        ]);
        $firstRow = (int) preg_replace('/[^0-9]/', '', explode(':', $range)[0]);
        $sheet->getRowDimension($firstRow)->setRowHeight(22);
    }

    private function styleTableHeader($sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '18181B']],
            'alignment' => ['horizontal' => Alignment::HORIZONTAL_CENTER, 'vertical' => Alignment::VERTICAL_CENTER],
            'borders' => ['allBorders' => ['borderStyle' => Border::BORDER_THIN, 'color' => ['rgb' => '3F3F46']]],
        ]);
        $firstRow = (int) preg_replace('/[^0-9]/', '', explode(':', $range)[0]);
        $sheet->getRowDimension($firstRow)->setRowHeight(24);
    }

    /**
     * @param  array<int, int>  $fixedWidths
     */
    private function autoSizeColumns($sheet, int $count, array $fixedWidths = []): void
    {
        for ($i = 1; $i <= $count; $i++) {
            $col = Coordinate::stringFromColumnIndex($i);
            if (isset($fixedWidths[$i])) {
                $sheet->getColumnDimension($col)->setWidth($fixedWidths[$i]);
            } else {
                $sheet->getColumnDimension($col)->setAutoSize(true);
            }
        }
    }
}
