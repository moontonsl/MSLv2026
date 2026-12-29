export const BOARD_COVER_THEMES = {
    'gold-obsidian': {
        label: 'Gold Obsidian',
        cardClass: 'bg-gradient-to-br from-[#2a2109] via-[#17140d] to-[#0d0d10] border-amber-500/30',
        bannerClass: 'bg-gradient-to-r from-[#2c2208] via-[#1b160b] to-[#111114]',
        swatch: 'from-amber-500 to-yellow-800',
    },
    'emerald-night': {
        label: 'Emerald Night',
        cardClass: 'bg-gradient-to-br from-[#072b20] via-[#0b1c17] to-[#0c0e10] border-emerald-500/30',
        bannerClass: 'bg-gradient-to-r from-[#072b20] via-[#0c1e18] to-[#101214]',
        swatch: 'from-emerald-500 to-teal-900',
    },
    'sapphire-dusk': {
        label: 'Sapphire Dusk',
        cardClass: 'bg-gradient-to-br from-[#0b2342] via-[#0d1729] to-[#0b0d12] border-sky-500/30',
        bannerClass: 'bg-gradient-to-r from-[#0b2447] via-[#0e1a30] to-[#0f1117]',
        swatch: 'from-sky-500 to-blue-900',
    },
    'violet-nebula': {
        label: 'Violet Nebula',
        cardClass: 'bg-gradient-to-br from-[#261242] via-[#181029] to-[#0e0c14] border-violet-500/30',
        bannerClass: 'bg-gradient-to-r from-[#2a144a] via-[#1a112c] to-[#100f15]',
        swatch: 'from-violet-500 to-purple-900',
    },
    'crimson-ember': {
        label: 'Crimson Ember',
        cardClass: 'bg-gradient-to-br from-[#3b1019] via-[#210d12] to-[#100c0e] border-rose-500/30',
        bannerClass: 'bg-gradient-to-r from-[#3f111c] via-[#240e14] to-[#120e10]',
        swatch: 'from-rose-500 to-red-900',
    },
    'cyan-matrix': {
        label: 'Cyan Matrix',
        cardClass: 'bg-gradient-to-br from-[#082d36] via-[#0a1d24] to-[#0b0f12] border-cyan-500/30',
        bannerClass: 'bg-gradient-to-r from-[#08303a] via-[#0b1f26] to-[#0e1215]',
        swatch: 'from-cyan-400 to-teal-900',
    },
    'slate-carbon': {
        label: 'Slate Carbon',
        cardClass: 'bg-gradient-to-br from-[#27272a] via-[#18181b] to-[#0f0f12] border-zinc-600/40',
        bannerClass: 'bg-gradient-to-r from-[#27272a] via-[#1a1a1f] to-[#111114]',
        swatch: 'from-zinc-400 to-zinc-800',
    },
    'sunset-amber': {
        label: 'Sunset Amber',
        cardClass: 'bg-gradient-to-br from-[#431c09] via-[#26120a] to-[#110d0b] border-orange-500/30',
        bannerClass: 'bg-gradient-to-r from-[#471f0a] via-[#29130a] to-[#120e0c]',
        swatch: 'from-orange-500 to-amber-900',
    },
};

export const TITLE_COLOR_STYLES = {
    amber: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    emerald: 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    sky: 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    violet: 'border-violet-400/40 bg-violet-500/15 text-violet-300',
    pink: 'border-pink-400/40 bg-pink-500/15 text-pink-300',
    rose: 'border-rose-400/40 bg-rose-500/15 text-rose-300',
    cyan: 'border-cyan-400/40 bg-cyan-500/15 text-cyan-300',
    orange: 'border-orange-400/40 bg-orange-500/15 text-orange-300',
    zinc: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300',
};

export const TITLE_COLOR_DOTS = {
    amber: 'bg-amber-400',
    emerald: 'bg-emerald-400',
    sky: 'bg-sky-400',
    violet: 'bg-violet-400',
    pink: 'bg-pink-400',
    rose: 'bg-rose-400',
    cyan: 'bg-cyan-400',
    orange: 'bg-orange-400',
    zinc: 'bg-zinc-400',
};

export const TEAM_ROLE_STYLES = {
    'Super Admin': 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    Admin: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    'Team Leader': 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    'Team Lead': 'border-amber-400/50 bg-amber-500/20 text-amber-200',
    'Backend Dev': 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300',
    'Frontend Dev': 'border-sky-400/40 bg-sky-500/15 text-sky-300',
    'UI/UX Designer': 'border-pink-400/40 bg-pink-500/15 text-pink-300',
};

export function getTitleBadgeClass(roleName = '', customTitles = []) {
    if (!roleName) return TITLE_COLOR_STYLES.zinc;
    const matched = (customTitles || []).find(
        (t) => String(t.name).toLowerCase() === String(roleName).toLowerCase(),
    );
    if (matched && TITLE_COLOR_STYLES[matched.color]) {
        return TITLE_COLOR_STYLES[matched.color];
    }
    if (TEAM_ROLE_STYLES[roleName]) {
        return TEAM_ROLE_STYLES[roleName];
    }
    // Deterministic fallback palette for arbitrary custom titles
    const palette = ['sky', 'emerald', 'violet', 'pink', 'cyan', 'orange', 'amber', 'rose'];
    let hash = 0;
    for (let i = 0; i < roleName.length; i += 1) {
        hash = (hash * 31 + roleName.charCodeAt(i)) % palette.length;
    }
    return TITLE_COLOR_STYLES[palette[Math.abs(hash) % palette.length]];
}

export const ACCESS_ROLE_STYLES = {
    owner: 'border-amber-400/40 bg-amber-500/15 text-amber-300',
    member: 'border-sky-400/30 bg-sky-500/10 text-sky-300',
    viewer: 'border-zinc-500/40 bg-zinc-500/15 text-zinc-300',
    monitor: 'border-violet-400/40 bg-violet-500/15 text-violet-300',
};

export const PRIORITY_STYLES = {
    low: { label: 'Low', badge: 'border-zinc-600/50 bg-zinc-700/30 text-zinc-300' },
    medium: { label: 'Medium', badge: 'border-sky-500/40 bg-sky-500/15 text-sky-300' },
    high: { label: 'High', badge: 'border-amber-500/40 bg-amber-500/15 text-amber-300' },
    urgent: { label: 'Urgent', badge: 'border-rose-500/50 bg-rose-500/20 text-rose-300' },
};

export const LABEL_PRESETS = [
    { name: 'Backend', color: 'emerald' },
    { name: 'Frontend', color: 'sky' },
    { name: 'UI/UX', color: 'pink' },
    { name: 'Bug', color: 'rose' },
    { name: 'Feature', color: 'amber' },
    { name: 'Sprint', color: 'violet' },
];

export const LABEL_COLOR_CLASSES = {
    emerald: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    sky: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
    pink: 'bg-pink-500/20 text-pink-300 border-pink-500/40',
    rose: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    amber: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    violet: 'bg-violet-500/20 text-violet-300 border-violet-500/40',
};

export const DELIVERABLE_OPTIONS = [
    {
        id: 'link',
        label: 'Link / URL',
        hint: 'e.g. Figma, GitHub PR, Staging/Live URL, Google Drive, Canva, Social Post',
    },
    {
        id: 'attachment',
        label: 'Attachment / Proof File',
        hint: 'e.g. Screenshot, PDF, Poster, Video, Sheet, Signed Form',
    },
    {
        id: 'notes',
        label: 'Summary / Output Notes',
        hint: 'e.g. Written update, metrics, event recap, or handoff notes',
    },
];

export const WORKSPACE_ACCENTS = [
    { id: 'amber', label: 'Gold', dot: 'bg-amber-400' },
    { id: 'emerald', label: 'Emerald', dot: 'bg-emerald-400' },
    { id: 'sky', label: 'Sky', dot: 'bg-sky-400' },
    { id: 'violet', label: 'Violet', dot: 'bg-violet-400' },
    { id: 'rose', label: 'Rose', dot: 'bg-rose-400' },
];

export function getInitials(name = '') {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return '?';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function formatActivityMessage(activity) {
    const meta = activity.meta || {};
    switch (activity.action) {
        case 'created_workspace':
            return `created department "${meta.name || ''}"`;
        case 'assigned_team_leader':
            return `assigned ${meta.member_name || 'a user'} as Team Leader`;
        case 'removed_team_leader':
            return `removed ${meta.member_name || 'the Team Leader'} as Team Leader`;
        case 'added_workspace_member':
            return `added ${meta.member_name || 'a member'} as ${meta.team_role || 'Member'} (${meta.access_role || 'member'})`;
        case 'created_board':
            return `created project "${meta.title || ''}"`;
        case 'added_board_member':
            return `added ${meta.member_name || 'a member'} to this project as ${meta.team_role || 'Member'}`;
        case 'created_list':
            return `added list "${meta.title || ''}"`;
        case 'deleted_list':
            return `removed list "${meta.title || ''}"`;
        case 'created_card':
            return `created task "${meta.title || ''}" in ${meta.list || 'a list'}`;
        case 'proposed_card':
            return `proposed task "${meta.title || ''}" (pending approval)`;
        case 'approved_card':
            return `approved task "${meta.title || ''}" into ${meta.list || 'Task'}`;
        case 'rejected_card':
            return `declined proposed task "${meta.title || ''}"`;
        case 'grabbed_card':
            return `grabbed task "${meta.title || ''}" → ${meta.to || 'In Progress'}`;
        case 'released_card':
            return `returned "${meta.title || ''}" back to Task`;
        case 'submitted_for_review':
            return `submitted "${meta.title || ''}" for Team Leader checking`;
        case 'approved_review':
            return `reviewed & marked "${meta.title || ''}" as Done`;
        case 'returned_for_revision':
            return `returned "${meta.title || ''}" to Backlog / Revision`;
        case 'updated_card':
            return `updated task "${meta.title || ''}"`;
        case 'moved_card':
            return `moved "${meta.title || ''}" from ${meta.from || '?'} → ${meta.to || '?'}`;
        case 'deleted_card':
            return `deleted task "${meta.title || ''}"`;
        case 'commented_card':
            return `commented on "${meta.title || ''}"`;
        default:
            return activity.action.replace(/_/g, ' ');
    }
}
