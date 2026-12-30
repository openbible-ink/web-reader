import {
    type RefObject,
    type Dispatch,
    type SetStateAction,
    type ReactNode,
} from 'react';
import { type WordStudyPreview } from '@/features/reader/types';
import { X, Search, ArrowLeft, ArrowRight } from 'lucide-react';

interface ReaderWordStudyDrawerProps {
    wordStudyClosing: boolean;
    closeWordStudy: () => void;
    wordStudyRef: RefObject<HTMLDivElement | null>;
    wordStudyPreview: WordStudyPreview;
    wordStudyOccurrencesRef: RefObject<HTMLDivElement | null>;
    loadWordStudyOccurrencePage: (page: number) => void;
    wordStudyOccurrenceQuery: string;
    setWordStudyOccurrenceQuery: Dispatch<SetStateAction<string>>;
    wordStudyOccurrencesLoading: boolean;
    renderOccurrenceText: (text: string, matches: string[]) => ReactNode;
}

export default function ReaderWordStudyDrawer({
    wordStudyClosing,
    closeWordStudy,
    wordStudyRef,
    wordStudyPreview,
    wordStudyOccurrencesRef,
    loadWordStudyOccurrencePage,
    wordStudyOccurrenceQuery,
    setWordStudyOccurrenceQuery,
    wordStudyOccurrencesLoading,
    renderOccurrenceText,
}: ReaderWordStudyDrawerProps) {
    return (
        <div
            className={`fixed inset-0 z-[73] bg-stone-950/25 backdrop-blur-[2px] transition-[opacity,backdrop-filter] duration-300 motion-reduce:transition-none ${wordStudyClosing ? 'opacity-0 backdrop-blur-none' : 'animate-in fade-in opacity-100'}`}
        >
            <button
                type="button"
                className="absolute inset-0 cursor-default"
                aria-label="Close word study"
                onClick={closeWordStudy}
            />
            <aside
                ref={wordStudyRef}
                role="dialog"
                aria-modal="true"
                aria-label={`Word study for ${wordStudyPreview.surface}`}
                className={`absolute inset-y-0 right-0 flex w-[min(32rem,94vw)] flex-col border-l border-[#d9cbbb] bg-[#fffdf9] text-stone-800 shadow-[-24px_0_70px_rgba(41,37,36,0.24)] transition-transform duration-300 ease-out motion-reduce:transition-none ${wordStudyClosing ? 'translate-x-full' : 'animate-in slide-in-from-right translate-x-0'}`}
            >
                <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e6ddd1] bg-[#fffdf9]/95 px-6 py-5 backdrop-blur-sm sm:px-8">
                    <div>
                        <p className="font-sans text-[0.62rem] font-semibold tracking-[0.18em] text-[#9a5428] uppercase">
                            Original-language study
                        </p>
                        <p className="mt-1 font-sans text-xs text-stone-500">
                            {wordStudyPreview.strong}
                            {wordStudyPreview.entry
                                ? ` · ${wordStudyPreview.entry.language}`
                                : ''}
                        </p>
                    </div>
                    <button
                        type="button"
                        aria-label="Close word study"
                        onClick={closeWordStudy}
                        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#ddd0bf] text-stone-500 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                    >
                        <X className="size-4" />
                    </button>
                </div>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                    {wordStudyPreview.loading && (
                        <div className="space-y-4 px-5 py-5" aria-live="polite">
                            <span className="sr-only">
                                Loading word-study details
                            </span>
                            <div className="h-9 w-2/3 animate-pulse rounded-lg bg-stone-200" />
                            <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
                            <div className="space-y-2">
                                <div className="h-3 w-full animate-pulse rounded bg-stone-200" />
                                <div className="h-3 w-5/6 animate-pulse rounded bg-stone-200" />
                            </div>
                        </div>
                    )}
                    {wordStudyPreview.error && (
                        <p className="px-5 py-5 font-serif text-sm text-[#8f302b]">
                            {wordStudyPreview.error}
                        </p>
                    )}
                    {wordStudyPreview.entry && (
                        <div className="px-6 py-6 sm:px-8 sm:py-8">
                            <p
                                className="font-serif text-4xl leading-tight font-semibold"
                                lang={
                                    wordStudyPreview.entry.language === 'Hebrew'
                                        ? 'he'
                                        : 'grc'
                                }
                                dir={
                                    wordStudyPreview.entry.language === 'Hebrew'
                                        ? 'rtl'
                                        : 'ltr'
                                }
                            >
                                {wordStudyPreview.entry.lemma}
                            </p>
                            <p className="mt-1 font-sans text-sm text-stone-500">
                                {wordStudyPreview.entry.transliteration}
                                {wordStudyPreview.entry.pronunciation
                                    ? ` · ${wordStudyPreview.entry.pronunciation}`
                                    : ''}
                            </p>
                            <p className="mt-4 font-serif text-base leading-6">
                                {wordStudyPreview.entry.definition ||
                                    wordStudyPreview.entry.usage}
                            </p>
                            {wordStudyPreview.entry.usage && (
                                <p className="mt-2 font-sans text-xs leading-5 text-stone-500">
                                    Traditionally rendered:{' '}
                                    {wordStudyPreview.entry.usage}
                                </p>
                            )}
                            <div
                                ref={wordStudyOccurrencesRef}
                                className="mt-5 scroll-mt-4 border-t border-[#e6ddd1] pt-4"
                            >
                                <div className="flex items-baseline justify-between gap-3">
                                    <h3 className="font-serif text-base font-semibold">
                                        Occurrences
                                    </h3>
                                    <span className="font-sans text-xs text-stone-500">
                                        {wordStudyPreview.entry.occurrenceCount}{' '}
                                        {wordStudyPreview.entry
                                            .occurrenceCount === 1
                                            ? 'verse'
                                            : 'verses'}{' '}
                                        in WEB
                                    </span>
                                </div>
                                <form
                                    className="mt-3 flex gap-2"
                                    onSubmit={(event) => {
                                        event.preventDefault();
                                        loadWordStudyOccurrencePage(1);
                                    }}
                                >
                                    <label className="min-w-0 flex-1">
                                        <span className="sr-only">
                                            Filter occurrences by reference or
                                            verse text
                                        </span>
                                        <input
                                            type="search"
                                            value={wordStudyOccurrenceQuery}
                                            onChange={(event) =>
                                                setWordStudyOccurrenceQuery(
                                                    event.target.value,
                                                )
                                            }
                                            placeholder="Filter by reference or verse text"
                                            className="h-10 w-full rounded-xl border border-[#d8cab8] bg-white px-3 font-serif text-sm outline-none placeholder:text-stone-400 focus:border-[#9a5428] focus:ring-2 focus:ring-[#9a5428]/15"
                                        />
                                    </label>
                                    <button
                                        type="submit"
                                        disabled={wordStudyOccurrencesLoading}
                                        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-[#805a36] text-white transition hover:bg-[#684629] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36] disabled:cursor-wait disabled:opacity-60"
                                        aria-label="Filter occurrences"
                                    >
                                        <Search className="size-4" />
                                    </button>
                                </form>
                                <div className="mt-2 divide-y divide-[#ece4d9]">
                                    {wordStudyPreview.entry.occurrences.map(
                                        (occurrence) => (
                                            <a
                                                key={`${wordStudyPreview.strong}-${occurrence.reference}`}
                                                href={occurrence.url}
                                                className="block py-3 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                            >
                                                <span className="font-sans text-xs font-semibold text-[#9a5428]">
                                                    {occurrence.reference}
                                                </span>
                                                <span className="mt-1 line-clamp-2 block font-serif text-sm leading-5 text-stone-600">
                                                    {renderOccurrenceText(
                                                        occurrence.text,
                                                        occurrence.matches,
                                                    )}
                                                </span>
                                            </a>
                                        ),
                                    )}
                                    {wordStudyPreview.entry.occurrences
                                        .length === 0 && (
                                        <p className="py-6 text-center font-serif text-sm text-stone-500">
                                            No other matching occurrences found.
                                        </p>
                                    )}
                                </div>
                            </div>
                            <p className="mt-4 border-t border-[#e6ddd1] pt-3 font-sans text-[0.65rem] leading-4 text-stone-400">
                                {wordStudyPreview.entry.attribution} Definitions
                                are concise study aids, not a substitute for a
                                modern scholarly lexicon.
                            </p>
                        </div>
                    )}
                </div>
                {wordStudyPreview.entry && (
                    <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-[#e1d6c8] bg-[#faf4ea] px-6 py-4 shadow-[0_-10px_28px_rgba(61,45,28,0.07)] sm:px-8">
                        <p
                            className="font-sans text-xs text-stone-500"
                            aria-live="polite"
                        >
                            {wordStudyOccurrencesLoading
                                ? 'Loading occurrences…'
                                : `Showing ${wordStudyPreview.entry.occurrencePagination.from ?? 0}–${wordStudyPreview.entry.occurrencePagination.to ?? 0} of ${wordStudyPreview.entry.occurrenceCount}`}
                        </p>
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() =>
                                    loadWordStudyOccurrencePage(
                                        wordStudyPreview.entry!
                                            .occurrencePagination.currentPage -
                                            1,
                                    )
                                }
                                disabled={
                                    wordStudyOccurrencesLoading ||
                                    wordStudyPreview.entry.occurrencePagination
                                        .currentPage <= 1
                                }
                                className="grid size-9 cursor-pointer place-items-center rounded-full border border-[#d8cab8] text-stone-700 transition hover:bg-[#f2e8da] focus-visible:outline-2 focus-visible:outline-[#9a5428] disabled:cursor-not-allowed disabled:opacity-35"
                                aria-label="Previous occurrences"
                            >
                                <ArrowLeft className="size-4" />
                            </button>
                            <span className="min-w-16 text-center font-sans text-xs text-stone-500">
                                Page{' '}
                                {
                                    wordStudyPreview.entry.occurrencePagination
                                        .currentPage
                                }{' '}
                                of{' '}
                                {
                                    wordStudyPreview.entry.occurrencePagination
                                        .lastPage
                                }
                            </span>
                            <button
                                type="button"
                                onClick={() =>
                                    loadWordStudyOccurrencePage(
                                        wordStudyPreview.entry!
                                            .occurrencePagination.currentPage +
                                            1,
                                    )
                                }
                                disabled={
                                    wordStudyOccurrencesLoading ||
                                    wordStudyPreview.entry.occurrencePagination
                                        .currentPage >=
                                        wordStudyPreview.entry
                                            .occurrencePagination.lastPage
                                }
                                className="grid size-9 cursor-pointer place-items-center rounded-full border border-[#d8cab8] text-stone-700 transition hover:bg-[#f2e8da] focus-visible:outline-2 focus-visible:outline-[#9a5428] disabled:cursor-not-allowed disabled:opacity-35"
                                aria-label="Next occurrences"
                            >
                                <ArrowRight className="size-4" />
                            </button>
                        </div>
                    </footer>
                )}
            </aside>
        </div>
    );
}
