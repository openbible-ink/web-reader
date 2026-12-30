import { Link } from '@inertiajs/react';
import {
    type ReaderProps,
    type TypographyPreferences,
} from '@/features/reader/types';
import { Check } from 'lucide-react';
import { type Auth } from '@/types';

interface ReaderTranslationMenuProps {
    outlineSurface: string;
    readerDivider: string;
    readerMutedText: string;
    availableEditions: ReaderProps['availableEditions'];
    edition: ReaderProps['edition'];
    switchTranslation: (slug: string) => void;
    typography: TypographyPreferences;
    outlineItemHover: string;
    defaultEditionSlug: string;
    auth: Auth;
    makeDefaultTranslation: (slug: string) => void;
}

export default function ReaderTranslationMenu({
    outlineSurface,
    readerDivider,
    readerMutedText,
    availableEditions,
    edition,
    switchTranslation,
    typography,
    outlineItemHover,
    defaultEditionSlug,
    auth,
    makeDefaultTranslation,
}: ReaderTranslationMenuProps) {
    return (
        <section
            role="dialog"
            aria-label="Choose translation"
            className={`fixed top-[5rem] right-4 left-4 z-50 overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] sm:absolute sm:top-12 sm:right-auto sm:left-0 sm:w-[23rem] ${outlineSurface}`}
        >
            <div className={`border-b px-5 py-4 ${readerDivider}`}>
                <div className="flex items-center justify-between gap-3">
                    <h2 className="font-serif text-xl font-semibold">
                        Bible translation
                    </h2>
                    <Link
                        href="/translations"
                        aria-label="See all Bible translations"
                        className="shrink-0 rounded-sm text-xs font-semibold text-[var(--reader-accent)] underline decoration-current/45 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
                    >
                        See all
                    </Link>
                </div>
                <p className={`mt-1 text-xs ${readerMutedText}`}>
                    Switch this reading session without changing your default.
                </p>
            </div>
            <div className="grid gap-1 p-2">
                {availableEditions.map((available) => {
                    const selected = available.slug === edition.slug;
                    return (
                        <button
                            key={available.slug}
                            type="button"
                            onClick={() => switchTranslation(available.slug)}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--reader-accent)] ${selected ? (typography.theme === 'dark' ? 'bg-white/10' : 'bg-[#f4eadc]') : outlineItemHover}`}
                        >
                            <span className="grid h-8 w-16 shrink-0 place-items-center rounded-lg border border-current/15 px-2 font-serif text-xs font-bold whitespace-nowrap">
                                {available.abbreviation}
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block font-serif text-sm font-semibold">
                                    {available.name}
                                </span>
                                <span
                                    className={`mt-0.5 block text-[0.68rem] ${readerMutedText}`}
                                >
                                    {available.language}
                                    {available.slug === defaultEditionSlug
                                        ? ' · Default'
                                        : ''}
                                </span>
                            </span>
                            {selected && <Check className="size-4 shrink-0" />}
                        </button>
                    );
                })}
            </div>
            {auth.user && edition.slug !== defaultEditionSlug && (
                <div className={`border-t px-4 py-3 ${readerDivider}`}>
                    <button
                        type="button"
                        onClick={() => makeDefaultTranslation(edition.slug)}
                        className="w-full cursor-pointer rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--reader-accent)] transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
                    >
                        Make {edition.abbreviation} my default translation
                    </button>
                </div>
            )}
        </section>
    );
}
