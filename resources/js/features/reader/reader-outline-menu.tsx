import { type ReaderProps } from '@/features/reader/types';
import { type Dispatch, type SetStateAction } from 'react';
import { X } from 'lucide-react';
import { type OutlineItem } from '@/features/reader/scripture-content';

interface ReaderOutlineMenuProps {
    outlineSurface: string;
    readerDivider: string;
    readerMutedText: string;
    book: ReaderProps['book'];
    chapter: string;
    setOutlineOpen: Dispatch<SetStateAction<boolean>>;
    readerControl: string;
    outline: OutlineItem[];
    navigateToSection: (section: OutlineItem) => void;
    outlineItemHover: string;
}

export default function ReaderOutlineMenu({
    outlineSurface,
    readerDivider,
    readerMutedText,
    book,
    chapter,
    setOutlineOpen,
    readerControl,
    outline,
    navigateToSection,
    outlineItemHover,
}: ReaderOutlineMenuProps) {
    return (
        <section
            aria-labelledby="chapter-outline-title"
            className={`absolute top-full right-0 z-50 w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] sm:top-12 ${outlineSurface}`}
        >
            <div
                className={`flex items-start justify-between border-b px-5 py-4 ${readerDivider}`}
            >
                <div>
                    <h2
                        id="chapter-outline-title"
                        className="font-serif text-xl font-semibold"
                    >
                        Chapter outline
                    </h2>
                    <p className={`mt-1 text-xs ${readerMutedText}`}>
                        {book.name} · Chapter {chapter}
                    </p>
                </div>
                <button
                    type="button"
                    aria-label="Close chapter outline"
                    onClick={() => setOutlineOpen(false)}
                    className={`grid size-9 cursor-pointer place-items-center rounded-full ${readerControl}`}
                >
                    <X className="size-4" />
                </button>
            </div>
            <div className="max-h-[min(30rem,60vh)] overflow-y-auto p-2">
                {outline.length ? (
                    outline.map((section) => {
                        const verseRange =
                            section.verseStart && section.verseEnd
                                ? section.verseStart === section.verseEnd
                                    ? section.verseStart
                                    : `${section.verseStart}–${section.verseEnd}`
                                : undefined;

                        return (
                            <button
                                key={section.key}
                                type="button"
                                onClick={() => navigateToSection(section)}
                                data-heading-style={section.style}
                                className={`grid w-full cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 rounded-xl px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--reader-accent)] ${section.style.startsWith('ms') ? 'mt-1 py-3.5' : 'py-3 pl-5'} ${outlineItemHover}`}
                            >
                                <span
                                    className={`pt-0.5 text-xs tabular-nums ${readerMutedText}`}
                                >
                                    {section.style.startsWith('ms')
                                        ? 'DIVISION'
                                        : verseRange
                                          ? `vv. ${verseRange}`
                                          : '—'}
                                </span>
                                <span
                                    className={`font-serif leading-snug font-semibold ${section.style.startsWith('ms') ? 'text-lg' : 'text-base'}`}
                                >
                                    {section.title}
                                </span>
                            </button>
                        );
                    })
                ) : (
                    <p className={`px-3 py-6 text-sm ${readerMutedText}`}>
                        No section headings are available for this chapter.
                    </p>
                )}
            </div>
        </section>
    );
}
