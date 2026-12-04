export const eventFilters = [
    { key: 'all', label: 'All' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'registration-open', label: 'Registration Open' },
    { key: 'ongoing', label: 'Ongoing' },
    { key: 'ended', label: 'Ended' },
];

export const events = [
    {
        id: 'campus-tournament-visayas',
        title: 'Campus Tournament',
        description:
            'MSL PH Open Tournament is an online event exclusively for MSL PH students, held for the month of September.',
        date: 'Sept 27, 2026',
        location: 'Visayas',
        status: 'registration-open',
        statusLabel: 'Registration Open',
        action: 'Register Now',
        image: '/profile-background.jpg',
    },
    {
        id: 'campus-tournament-mindanao',
        title: 'Campus Tournament',
        description:
            'MSL PH Open Tournament is an online event exclusively for MSL PH students, held for the month of September.',
        date: 'Jan 27, 2026',
        location: 'Mindanao',
        status: 'ended',
        statusLabel: 'Ended',
        action: 'Event Ended',
        image: '/announcement sample 1.png',
    },
];
