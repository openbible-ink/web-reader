import {
    type ReaderProps,
    type TypographyPreferences,
} from '@/features/reader/types';
import { X } from 'lucide-react';
import { type Dispatch, type SetStateAction } from 'react';

interface ReaderComparisonMenuProps {
    outlineSurface: string;
    readerDivider: string;
    readerMutedText: string;
    comparison: ReaderProps['comparison'];
    closeComparison: () => void;
    outlineItemHover: string;
    typography: TypographyPreferences;
    setComparisonTab: Dispatch<SetStateAction<'translation' | 'passage'>>;
    comparisonTab: 'translation' | 'passage';
    availableEditions: ReaderProps['availableEditions'];
    edition: ReaderProps['edition'];
    startComparison: (slug: string) => void;
    startPassageComparison: () => void;
    comparisonPassageInput: string;
    setComparisonPassageInput: Dispatch<SetStateAction<string>>;
    setComparisonPassageError: Dispatch<SetStateAction<string | undefined>>;
    comparisonPassageError: string | undefined;
}

export default function ReaderComparisonMenu({
    outlineSurface,
    readerDivider,
    readerMutedText,
    comparison,
    closeComparison,
    outlineItemHover,
    typography,
    setComparisonTab,
    comparisonTab,
    availableEditions,
    edition,
    startComparison,
    startPassageComparison,
    comparisonPassageInput,
    setComparisonPassageInput,
    setComparisonPassageError,
    comparisonPassageError,
}: ReaderComparisonMenuProps) {
    return (
        <section
            role="dialog"
            aria-labelledby="comparison-title"
            className={`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-12 sm:left-0 sm:w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] ${outlineSurface}`}
        >
            <div
                className={`flex items-start justify-between gap-3 border-b px-5 py-4 ${readerDivider}`}
            >
                <div>
                    <h2
                        id="comparison-title"
                        className="font-serif text-xl font-semibold"
                    >
                        Compare
                    </h2>
                    <p className={`mt-1 text-xs leading-5 ${readerMutedText}`}>
                        Read another translation or passage beside this one.
                    </p>
                </div>
                {comparison && (
                    <button
                        type="button"
                        onClick={closeComparison}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[var(--reader-accent)] focus-visible:outline-2 focus-visible:outline-[#805a36] ${outlineItemHover}`}
                    >
                        <X className="size-3.5" />
                        Close
                    </button>
                )}
            </div>
            <div className="p-3">
                <div
                    className={`grid grid-cols-2 rounded-full p-1 ${typography.theme === 'dark' ? 'bg-white/8' : 'bg-[#eee4d6]'}`}
                >
                    {(
                        [
                            ['translation', 'Translation'],
                            ['passage', 'Passage'],
                        ] as const
                    ).map(([value, label]) => (
                        <button
                            key={value}
                            type="button"
                            onClick={() => setComparisonTab(value)}
                            className={`cursor-pointer rounded-full px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#805a36] ${comparisonTab === value ? (typography.theme === 'dark' ? 'bg-white/12 text-stone-100 shadow-sm' : 'bg-[#fffdf9] shadow-sm') : typography.theme === 'dark' ? 'text-stone-400 hover:text-stone-100' : 'text-stone-600 hover:text-stone-950'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>

                {comparisonTab === 'translation' ? (
                    <div className="mt-3 grid gap-1">
                        {availableEditions
                            .filter(
                                (available) => available.slug !== edition.slug,
                            )
                            .map((available) => (
                                <button
                                    key={available.slug}
                                    type="button"
                                    onClick={() =>
                                        startComparison(available.slug)
                                    }
                                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#805a36] ${outlineItemHover}`}
                                >
                                    <span className="grid h-9 w-16 shrink-0 place-items-center rounded-lg border border-stone-300 px-2 font-serif text-xs font-bold whitespace-nowrap">
                                        {available.abbreviation}
                                    </span>
                                    <span>
                                        <span className="block font-serif text-sm font-semibold">
                                            {available.name}
                                        </span>
                                        <span
                                            className={`text-xs ${readerMutedText}`}
                                        >
                                            {available.language}
                                        </span>
                                    </span>
                                </button>
                            ))}
                        {availableEditions.length <= 1 && (
                            <p className="px-3 py-4 text-sm text-stone-500">
                                No other translation contains this passage.
                            </p>
                        )}
                    </div>
                ) : (
                    <form
                        className="mt-4"
                        onSubmit={(event) => {
                            event.preventDefault();
                            startPassageComparison();
                        }}
                    >
                        <label
                            htmlFor="comparison-passage"
                            className="text-xs font-semibold tracking-[0.16em] text-stone-500 uppercase"
                        >
                            Passage
                        </label>
                        <div className="mt-2 flex gap-2">
                            <input
                                id="comparison-passage"
                                value={comparisonPassageInput}
                                onChange={(event) => {
                                    setComparisonPassageInput(
                                        event.target.value,
                                    );
                                    setComparisonPassageError(undefined);
                                }}
                                placeholder="Genesis 1"
                                className={`min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-sm focus:border-[#805a36] focus:outline-none ${typography.theme === 'dark' ? 'border-stone-600 bg-black/20 text-stone-100 placeholder:text-stone-500' : 'border-stone-300 bg-white'}`}
                            />
                            <button
                                type="submit"
                                className="cursor-pointer rounded-xl bg-[#9a5428] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7f4320] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36]"
                            >
                                Compare
                            </button>
                        </div>
                        {comparisonPassageError && (
                            <p
                                role="alert"
                                className="mt-2 text-xs text-red-700"
                            >
                                {comparisonPassageError}
                            </p>
                        )}
                    </form>
                )}
            </div>
        </section>
    );
}
