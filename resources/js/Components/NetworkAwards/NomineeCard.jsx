import { Building2, Check, MapPin } from 'lucide-react';

/**
 * MSL Network Awards nominee card (Figma voting: org campus + individual portrait).
 *
 * @param {{
 *   nominee: { id: string; name: string; school: string; image: string };
 *   type?: 'organization' | 'individual';
 *   selected?: boolean;
 *   dimmed?: boolean;
 *   onSelect?: () => void;
 *   className?: string;
 * }} props
 */
export default function NomineeCard({
    nominee,
    type = 'organization',
    selected = false,
    dimmed = false,
    onSelect,
    className = '',
}) {
    const SchoolIcon = type === 'individual' ? MapPin : Building2;

    return (
        <button
            type="button"
            onClick={onSelect}
            aria-pressed={selected}
            className={`group w-full overflow-hidden rounded-xl text-center transition ${
                selected
                    ? 'border-2 border-[#FBBF24] bg-[#141414]'
                    : 'border border-neutral-800 bg-[#141414] hover:border-neutral-600'
            } ${dimmed ? 'opacity-40 grayscale' : 'opacity-100'} ${className}`}
        >
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-900">
                <img
                    src={nominee.image}
                    alt={nominee.name}
                    className="h-full w-full object-cover"
                />
                <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-[#141414] to-transparent"
                    aria-hidden="true"
                />
                {selected ? (
                    <span className="absolute right-2.5 top-2.5 inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 text-white shadow">
                        <Check className="h-3.5 w-3.5" strokeWidth={3} />
                    </span>
                ) : null}
            </div>

            <div className="space-y-1 px-3 pb-4 pt-2.5">
                <p
                    className={`truncate text-sm font-bold sm:text-base ${
                        selected
                            ? 'text-[#FBBF24]'
                            : dimmed
                              ? 'text-gray-500'
                              : 'text-white'
                    }`}
                >
                    {nominee.name}
                </p>
                <p
                    className={`flex items-center justify-center gap-1 truncate text-xs ${
                        dimmed ? 'text-gray-600' : 'text-gray-400'
                    }`}
                >
                    <SchoolIcon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{nominee.school}</span>
                </p>
            </div>
        </button>
    );
}
