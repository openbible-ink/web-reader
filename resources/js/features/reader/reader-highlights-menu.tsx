import {
    type PendingHighlight,
    type ReaderProps,
    type HighlightColor,
    type ScriptureHighlight,
} from '@/features/reader/types';
import { type Dispatch, type SetStateAction } from 'react';
import { X, Trash2 } from 'lucide-react';
import { highlightColors } from '@/features/reader/highlight-colors';

interface ReaderHighlightsMenuProps {
    studyPanelClass: string;
    readerDivider: string;
    pendingHighlight: PendingHighlight | undefined;
    readerMutedText: string;
    book: ReaderProps['book'];
    chapter: string;
    setHighlightOpen: Dispatch<SetStateAction<boolean>>;
    readerControl: string;
    highlightProcessing: boolean;
    saveHighlight: (color: HighlightColor) => void;
    highlightLabel: (colour: HighlightColor) => string;
    highlights: ScriptureHighlight[];
    outlineItemHover: string;
    highlightLabels: Record<HighlightColor, string>;
    updateHighlightColor: (
        highlight: ScriptureHighlight,
        color: HighlightColor,
    ) => void;
    removeHighlight: (highlight: ScriptureHighlight) => void;
}

export default function ReaderHighlightsMenu({
    studyPanelClass,
    readerDivider,
    pendingHighlight,
    readerMutedText,
    book,
    chapter,
    setHighlightOpen,
    readerControl,
    highlightProcessing,
    saveHighlight,
    highlightLabel,
    highlights,
    outlineItemHover,
    highlightLabels,
    updateHighlightColor,
    removeHighlight,
}: ReaderHighlightsMenuProps) {
    return (
        <section
            aria-labelledby="highlights-panel-title"
            className={`${studyPanelClass} sm:w-[25rem]`}
        >
            <div
                className={`flex items-start justify-between border-b px-5 py-4 ${readerDivider}`}
            >
                <div>
                    <h2
                        id="highlights-panel-title"
                        className="font-serif text-xl font-semibold"
                    >
                        {pendingHighlight
                            ? 'Highlight selection'
                            : 'Highlights'}
                    </h2>
                    <p className={`mt-1 text-xs ${readerMutedText}`}>
                        {book.name} · Chapter {chapter}
                    </p>
                </div>
                <button
                    type="button"
                    aria-label="Close highlights"
                    onClick={() => setHighlightOpen(false)}
                    className={`grid size-9 cursor-pointer place-items-center rounded-full ${readerControl}`}
                >
                    <X className="size-4" />
                </button>
            </div>

            {pendingHighlight && (
                <div className={`border-b p-5 ${readerDivider}`}>
                    <p className="line-clamp-3 font-serif text-sm italic">
                        “{pendingHighlight.selectedText}”
                    </p>
                    <p
                        className={`mt-4 text-xs font-semibold tracking-[0.16em] uppercase ${readerMutedText}`}
                    >
                        Choose a colour to save
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                        {highlightColors.map((color) => (
                            <button
                                key={color.value}
                                type="button"
                                disabled={highlightProcessing}
                                onPointerDown={(event) =>
                                    event.preventDefault()
                                }
                                onClick={() => saveHighlight(color.value)}
                                aria-label={`Save as ${highlightLabel(color.value)}`}
                                className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] disabled:opacity-50 ${readerDivider}`}
                            >
                                <span
                                    aria-hidden="true"
                                    className={`size-6 shrink-0 rounded-full border-2 border-white shadow-sm ring-1 ring-black/20 ${color.className}`}
                                />
                                <span className="truncate">
                                    {highlightLabel(color.value)}
                                </span>
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <div className="max-h-[min(27rem,55vh)] overflow-y-auto p-2">
                {highlights.length ? (
                    highlights.map((highlight) => {
                        const first = highlight.segments[0];
                        const last = highlight.segments.at(-1);
                        const reference =
                            first?.verse === last?.verse
                                ? `${book.name} ${chapter}:${first?.verse}`
                                : `${book.name} ${chapter}:${first?.verse}–${last?.verse}`;

                        return (
                            <article
                                key={highlight.id}
                                className={`rounded-xl p-3 ${outlineItemHover}`}
                            >
                                <p className="line-clamp-2 font-serif text-sm leading-relaxed">
                                    “{highlight.selectedText}”
                                </p>
                                {highlightLabels[highlight.color]?.trim() && (
                                    <span
                                        className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold ${readerDivider}`}
                                    >
                                        {highlightLabel(highlight.color)}
                                    </span>
                                )}
                                <div className="mt-3 flex items-center gap-2">
                                    <span
                                        className={`mr-auto text-xs ${readerMutedText}`}
                                    >
                                        {reference}
                                    </span>
                                    {highlightColors.map((color) => (
                                        <button
                                            key={color.value}
                                            type="button"
                                            onClick={() =>
                                                updateHighlightColor(
                                                    highlight,
                                                    color.value,
                                                )
                                            }
                                            aria-label={`Change to ${highlightLabel(color.value)}`}
                                            title={highlightLabel(color.value)}
                                            aria-pressed={
                                                highlight.color === color.value
                                            }
                                            className={`size-5 rounded-full ${color.className} ${highlight.color === color.value ? 'ring-2 ring-[var(--reader-accent)] ring-offset-2' : 'ring-1 ring-black/20'}`}
                                        />
                                    ))}
                                    <button
                                        type="button"
                                        onClick={() =>
                                            removeHighlight(highlight)
                                        }
                                        aria-label={`Remove highlight: ${highlight.selectedText}`}
                                        className="ml-1 grid size-7 place-items-center rounded-full text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50"
                                    >
                                        <Trash2 className="size-3.5" />
                                    </button>
                                </div>
                            </article>
                        );
                    })
                ) : (
                    <p
                        className={`px-3 py-6 text-center text-sm leading-6 ${readerMutedText}`}
                    >
                        Select words in the reading text, then choose a colour
                        to save your first highlight.
                    </p>
                )}
            </div>
        </section>
    );
}
