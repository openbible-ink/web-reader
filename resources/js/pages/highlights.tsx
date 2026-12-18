import { Head, Link, router } from '@inertiajs/react';
import {
    ChevronLeft,
    ChevronRight,
    Highlighter,
    Palette,
    Trash2,
} from 'lucide-react';
import SavedItemsPageShell from '@/components/saved-items-page-shell';

const colours = {
    yellow: { label: 'Gold', swatch: '#d9a441', wash: '#f6e7ac' },
    green: { label: 'Sage', swatch: '#6d8b68', wash: '#dce8d5' },
    blue: { label: 'Blue', swatch: '#5f85a8', wash: '#d9e7f1' },
    rose: { label: 'Rose', swatch: '#ae6f72', wash: '#f1dadd' },
} as const;

type HighlightColour = keyof typeof colours;

interface HighlightItem {
    id: string;
    color: HighlightColour;
    selectedText: string;
    reference: string;
    readerUrl: string;
    edition: { name: string; abbreviation: string };
}

interface PaginatedHighlights {
    data: HighlightItem[];
    currentPage: number;
    lastPage: number;
    perPage: number;
    total: number;
    from: number | null;
    to: number | null;
}

export default function Highlights({
    highlights,
    highlightLabels,
    colourCounts,
    activeColour,
}: {
    highlights: PaginatedHighlights;
    highlightLabels: Record<HighlightColour, string>;
    colourCounts: Record<HighlightColour, number>;
    activeColour: HighlightColour | null;
}) {
    const totalHighlights = Object.values(colourCounts).reduce(
        (total, count) => total + count,
        0,
    );
    const highlightLabel = (colour: HighlightColour) =>
        highlightLabels[colour]?.trim() || colours[colour].label;
    const loadHighlights = (colour: HighlightColour | null, page = 1) => {
        router.get(
            '/highlights',
            {
                ...(colour ? { colour } : {}),
                ...(page > 1 ? { page } : {}),
            },
            {
                preserveScroll: true,
                preserveState: true,
                replace: true,
                only: ['highlights', 'colourCounts', 'activeColour'],
            },
        );
    };
    const recolour = (highlight: HighlightItem, color: HighlightColour) => {
        if (color === highlight.color) return;
        router.patch(
            `/highlights/${highlight.id}`,
            { color },
            { preserveScroll: true },
        );
    };

    const remove = (highlight: HighlightItem) => {
        if (!window.confirm(`Remove the highlight at ${highlight.reference}?`))
            return;
        router.delete(`/highlights/${highlight.id}`, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Highlights" />
            <SavedItemsPageShell active="highlights">
                <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
                    <div className="flex flex-col items-start justify-between gap-5 sm:flex-row">
                        <div>
                            <h1 className="font-serif text-5xl font-black tracking-[-0.045em] sm:text-6xl">
                                Highlights
                            </h1>
                            <p className="mt-3 font-serif text-lg text-[var(--ob-muted-soft)]">
                                Words and passages that stood out to you.
                            </p>
                            <p className="mt-1.5 font-serif text-sm text-[var(--ob-muted-soft)]">
                                ({totalHighlights}{' '}
                                {totalHighlights === 1
                                    ? 'highlight'
                                    : 'highlights'}
                                )
                            </p>
                        </div>
                        <Link
                            href="/dashboard?focus=highlight-labels#preferences"
                            className="inline-flex shrink-0 items-center gap-2 rounded-full border border-[#d6c9b9] bg-[var(--ob-panel)] px-5 py-3 font-serif text-sm text-[#5f4930] shadow-[0_8px_22px_rgba(75,55,31,0.08)] transition hover:border-[#bea98e] hover:bg-[var(--ob-panel)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] dark:border-stone-600 dark:text-[#e3a06f] dark:hover:border-[#b9906c] dark:hover:bg-[var(--ob-soft)] dark:hover:text-[#f2c09a]"
                        >
                            <Palette className="size-4" strokeWidth={1.7} />
                            Edit colour labels
                        </Link>
                    </div>

                    <nav
                        aria-label="Filter highlights by colour"
                        className="mt-8 flex flex-wrap gap-2"
                    >
                        <button
                            type="button"
                            onClick={() => loadHighlights(null)}
                            aria-pressed={activeColour === null}
                            className={`cursor-pointer rounded-full border px-4 py-2 font-serif text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] ${activeColour === null ? 'border-[#2d2b26] bg-[#2d2b26] text-[#fffaf1]' : 'border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/65 hover:bg-[var(--ob-panel)]'}`}
                        >
                            All{' '}
                            <span className="opacity-65">
                                ({totalHighlights})
                            </span>
                        </button>
                        {(Object.keys(colours) as HighlightColour[]).map(
                            (colour) => {
                                const selected = activeColour === colour;
                                return (
                                    <button
                                        key={colour}
                                        type="button"
                                        onClick={() => loadHighlights(colour)}
                                        aria-pressed={selected}
                                        className={`flex cursor-pointer items-center gap-2 rounded-full border px-3 py-2 font-serif text-sm transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] ${selected ? 'border-[#2d2b26] bg-[var(--ob-panel)] shadow-sm' : 'border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/65 hover:bg-[var(--ob-panel)]'}`}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className="size-4 rounded-full ring-1 ring-black/10"
                                            style={{
                                                backgroundColor:
                                                    colours[colour].swatch,
                                            }}
                                        />
                                        <span>{highlightLabel(colour)}</span>
                                        <span className="opacity-55">
                                            ({colourCounts[colour]})
                                        </span>
                                    </button>
                                );
                            },
                        )}
                    </nav>

                    {highlights.data.length ? (
                        <div className="mt-9 grid gap-4 lg:gap-0 lg:overflow-hidden lg:rounded-2xl lg:border lg:border-[var(--ob-border)] lg:bg-[var(--ob-panel)]/80">
                            {highlights.data.map((highlight) => {
                                const colour = colours[highlight.color];
                                return (
                                    <article
                                        key={highlight.id}
                                        className="overflow-hidden rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-panel)]/80 lg:rounded-none lg:border-0 lg:border-b lg:bg-transparent lg:last:border-b-0"
                                    >
                                        <div className="flex items-start gap-4 p-5 sm:p-6">
                                            <span
                                                className="mt-0.5 flex size-11 shrink-0 items-center justify-center rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        colour.swatch,
                                                    color: '#fffdf8',
                                                }}
                                            >
                                                <Highlighter
                                                    className="size-5"
                                                    strokeWidth={1.8}
                                                />
                                            </span>
                                            <div className="flex min-w-0 flex-1 items-start justify-between gap-4">
                                                <Link
                                                    href={highlight.readerUrl}
                                                    className="min-w-0 flex-1 rounded focus-visible:outline-2 focus-visible:outline-[#a95624]"
                                                >
                                                    <h2 className="font-serif text-xl">
                                                        {highlight.reference}
                                                    </h2>
                                                    <blockquote className="mt-1 line-clamp-2 font-serif text-base leading-6 text-[#5d564d] dark:text-[var(--ob-muted)] sm:text-lg sm:leading-7">
                                                        “
                                                        {highlight.selectedText}
                                                        ”
                                                    </blockquote>
                                                </Link>
                                                <span
                                                    className="shrink-0 rounded-full border border-[var(--ob-border)] bg-[#f6f0e7] px-3 py-1 font-sans text-[0.68rem] font-semibold tracking-[0.08em] text-[#6e655a] uppercase dark:bg-[var(--ob-soft)] dark:text-stone-300"
                                                    title={
                                                        highlight.edition.name
                                                    }
                                                >
                                                    {
                                                        highlight.edition
                                                            .abbreviation
                                                    }
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e6ded2] bg-[#f7f1e8]/65 px-5 py-3 dark:border-[var(--ob-border)] dark:bg-[#1d1c19] sm:px-6">
                                            <fieldset className="flex items-center gap-2">
                                                <legend className="sr-only">
                                                    Highlight colour
                                                </legend>
                                                {Object.entries(colours).map(
                                                    ([key, option]) => (
                                                        <button
                                                            key={key}
                                                            type="button"
                                                            onClick={() =>
                                                                recolour(
                                                                    highlight,
                                                                    key as HighlightColour,
                                                                )
                                                            }
                                                            className="size-7 cursor-pointer rounded-full border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#211f1b]"
                                                            style={{
                                                                backgroundColor:
                                                                    option.wash,
                                                                borderColor:
                                                                    key ===
                                                                    highlight.color
                                                                        ? option.swatch
                                                                        : 'transparent',
                                                            }}
                                                            aria-label={`Change ${highlight.reference} highlight to ${highlightLabel(key as HighlightColour)}`}
                                                            title={highlightLabel(
                                                                key as HighlightColour,
                                                            )}
                                                            aria-pressed={
                                                                key ===
                                                                highlight.color
                                                            }
                                                        />
                                                    ),
                                                )}
                                            </fieldset>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    remove(highlight)
                                                }
                                                className="inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 font-serif text-sm text-[#9b3f29] hover:bg-[#f5e6df] focus-visible:outline-2 focus-visible:outline-[#9b3f29] dark:text-[#ef9a84] dark:hover:bg-[#4a2822] dark:hover:text-[#ffd0c3] dark:focus-visible:outline-[#ef9a84]"
                                                aria-label={`Remove highlight at ${highlight.reference}`}
                                            >
                                                <Trash2 className="size-4" />{' '}
                                                Remove
                                            </button>
                                        </div>
                                    </article>
                                );
                            })}
                            {highlights.lastPage > 1 && (
                                <nav
                                    aria-label="Highlights pagination"
                                    className="flex items-center justify-between border-t border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/70 p-5"
                                >
                                    <button
                                        type="button"
                                        disabled={highlights.currentPage <= 1}
                                        onClick={() =>
                                            loadHighlights(
                                                activeColour,
                                                highlights.currentPage - 1,
                                            )
                                        }
                                        className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/65 px-4 py-2 font-serif text-sm transition hover:bg-[var(--ob-panel)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        <ChevronLeft className="size-4" />
                                        Previous
                                    </button>
                                    <span className="font-serif text-sm text-[var(--ob-muted-soft)]">
                                        Page {highlights.currentPage} of{' '}
                                        {highlights.lastPage}
                                    </span>
                                    <button
                                        type="button"
                                        disabled={
                                            highlights.currentPage >=
                                            highlights.lastPage
                                        }
                                        onClick={() =>
                                            loadHighlights(
                                                activeColour,
                                                highlights.currentPage + 1,
                                            )
                                        }
                                        className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/65 px-4 py-2 font-serif text-sm transition hover:bg-[var(--ob-panel)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d] disabled:cursor-not-allowed disabled:opacity-40"
                                    >
                                        Next
                                        <ChevronRight className="size-4" />
                                    </button>
                                </nav>
                            )}
                        </div>
                    ) : (
                        <section className="mt-9 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/70 px-6 text-center">
                            <Highlighter className="size-10 stroke-[#927651] stroke-[1.25]" />
                            <h2 className="mt-4 font-serif text-2xl">
                                {activeColour
                                    ? `No ${highlightLabel(activeColour)} highlights yet`
                                    : 'No highlights yet'}
                            </h2>
                            <p className="mt-2 max-w-md font-serif leading-7 text-[var(--ob-muted-soft)]">
                                {activeColour
                                    ? 'Choose another colour above, or add one from the reader.'
                                    : 'Select some text in the reader, then choose a colour to save your first highlight.'}
                            </p>
                            <Link
                                href="/read/JHN/1"
                                className="mt-6 rounded-full bg-[#1e1f1b] px-6 py-3 font-serif text-sm text-[#fffaf1] hover:bg-black"
                            >
                                Start reading
                            </Link>
                        </section>
                    )}
                </main>
            </SavedItemsPageShell>
        </>
    );
}
