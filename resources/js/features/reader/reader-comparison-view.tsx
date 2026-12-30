import {
    type ReaderProps,
    type FocusedPassage,
    type ScriptureNote,
} from '@/features/reader/types';
import {
    type BibleDocument,
    type InlineNode,
    type NoteNode,
} from '@open-bible/usfm-parser';
import { ReaderTextSkeleton, NoteMarker } from '@/features/reader/reader-ui';
import {
    type ComparisonRow,
    isMajorHeading,
    type ReadingItem,
} from '@/features/reader/scripture-content';
import { type ReactNode } from 'react';
import { type ParallelPassage } from '@/features/reader/parallel-passage';

interface ReaderComparisonViewProps {
    comparison: NonNullable<ReaderProps['comparison']>;
    comparisonLoadError: string | undefined;
    document: BibleDocument | undefined;
    comparisonDocument: BibleDocument | undefined;
    comparisonScrollingLinked: boolean;
    focusedPassage: FocusedPassage | null | undefined;
    chapter: string;
    alignedComparisonRows: ComparisonRow[];
    edition: ReaderProps['edition'];
    mobileComparisonSide: 'comparison' | 'primary';
    readerMutedText: string;
    renderInlineSequence: (
        nodes: InlineNode[],
        onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
        onStrongWordClick?: (
            strong: string,
            surface: string,
            trigger: HTMLElement,
        ) => void,
    ) => ReactNode;
    openFootnote: (note: NoteNode, trigger: HTMLButtonElement) => void;
    parallelReferences: (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
        translation?: ParallelPassage['edition'],
    ) => ReactNode;
    notesForSection: (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
    ) => ScriptureNote[];
    openNotesForSection: (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
    ) => void;
    renderStyledVerseContent: (
        verse: Extract<ReadingItem, { kind: 'verse' }>,
        onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
        onStrongWordClick?: (
            strong: string,
            surface: string,
            trigger: HTMLElement,
        ) => void,
    ) => ReactNode;
    originalLanguageToolsEnabled: boolean;
    openWordStudy: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void;
    notesForVerse: (verse: string) => ScriptureNote[];
    openNotesAt: (verse: string) => void;
    readerDividerBackground: 'before:bg-stone-700' | 'before:bg-stone-200';
    renderIndependentComparisonColumn: (
        side: 'primary' | 'comparison',
    ) => ReactNode;
}

export default function ReaderComparisonView({
    comparison,
    comparisonLoadError,
    document,
    comparisonDocument,
    comparisonScrollingLinked,
    focusedPassage,
    chapter,
    alignedComparisonRows,
    edition,
    mobileComparisonSide,
    readerMutedText,
    renderInlineSequence,
    openFootnote,
    parallelReferences,
    notesForSection,
    openNotesForSection,
    renderStyledVerseContent,
    originalLanguageToolsEnabled,
    openWordStudy,
    notesForVerse,
    openNotesAt,
    readerDividerBackground,
    renderIndependentComparisonColumn,
}: ReaderComparisonViewProps) {
    return (
        <div
            className={
                comparison.mode === 'passage' ? 'h-full min-h-0' : undefined
            }
        >
            {comparisonLoadError && (
                <p className="mb-5 rounded-xl bg-red-50 p-4 font-sans text-sm text-red-800">
                    {comparisonLoadError}
                </p>
            )}
            {document && !comparisonDocument && !comparisonLoadError && (
                <ReaderTextSkeleton comparison />
            )}
            {comparisonDocument &&
                (comparisonScrollingLinked ? (
                    <div className="relative">
                        {comparison.mode === 'translation' && (
                            <div
                                data-comparison-chapter-number
                                className={`pointer-events-none sticky z-10 hidden h-0 w-16 md:block ${focusedPassage ? 'top-[20.75rem] sm:top-[17.65rem]' : 'top-[13.4rem]'}`}
                            >
                                <span
                                    className={`-mt-1 block font-serif leading-none text-[var(--reader-accent)] ${chapter.length >= 3 ? 'text-xl sm:text-[2.75rem]' : 'text-3xl sm:text-[3.5rem]'}`}
                                >
                                    {chapter}
                                </span>
                            </div>
                        )}
                        <div className="md:mr-[2.25rem] md:ml-[4.5rem]">
                            {alignedComparisonRows.map((row, rowIndex) => (
                                <div
                                    key={row.number}
                                    data-comparison-aligned-row={row.number}
                                    className="grid gap-0 py-4 md:grid-cols-2 md:gap-8"
                                    style={
                                        rowIndex > 0
                                            ? {
                                                  borderTop:
                                                      '1px dashed color-mix(in srgb, var(--reader-accent) 24%, transparent)',
                                              }
                                            : undefined
                                    }
                                >
                                    <div
                                        lang={edition.language}
                                        dir={
                                            edition.language === 'ar'
                                                ? 'rtl'
                                                : 'ltr'
                                        }
                                        className={`${mobileComparisonSide === 'primary' ? 'block' : 'hidden'} md:block`}
                                        style={{
                                            viewTransitionName: `comparison-left-${rowIndex}`,
                                        }}
                                    >
                                        {row.primaryHeadings.map((heading) => (
                                            <div
                                                key={heading.key}
                                                id={`section-${heading.key}`}
                                                className={`group/section ms-[1.625rem] flex items-center gap-3 scroll-mt-[9rem] ${isMajorHeading(heading) ? 'mt-1 mb-2' : 'mb-4'}`}
                                            >
                                                <div className="min-w-0">
                                                    <h2
                                                        data-heading-style={
                                                            heading.style
                                                        }
                                                        className={
                                                            heading.style ===
                                                            'd'
                                                                ? `font-serif text-sm italic ${readerMutedText}`
                                                                : heading.style ===
                                                                    'sp'
                                                                  ? 'font-serif text-xs font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase'
                                                                  : isMajorHeading(
                                                                          heading,
                                                                      )
                                                                    ? 'font-serif text-lg leading-tight font-semibold'
                                                                    : `font-sans text-[0.68rem] font-semibold tracking-[0.24em] uppercase ${readerMutedText}`
                                                        }
                                                    >
                                                        {renderInlineSequence(
                                                            heading.content,
                                                            openFootnote,
                                                        )}
                                                    </h2>
                                                    {parallelReferences(
                                                        heading,
                                                    )}
                                                </div>
                                                {notesForSection(heading)
                                                    .length > 0 && (
                                                    <NoteMarker
                                                        notes={notesForSection(
                                                            heading,
                                                        )}
                                                        variant="section"
                                                        onClick={() =>
                                                            openNotesForSection(
                                                                heading,
                                                            )
                                                        }
                                                    />
                                                )}
                                            </div>
                                        ))}
                                        <div className="group/verse grid grid-cols-[1.25rem_minmax(0,1fr)_2rem] items-start gap-x-1.5">
                                            <span
                                                className={`pt-1 text-end font-sans text-sm tabular-nums ${readerMutedText}`}
                                            >
                                                {row.number}
                                            </span>
                                            <p
                                                data-verse-number={row.number}
                                                data-edition={edition.slug}
                                            >
                                                {row.primary
                                                    ? renderStyledVerseContent(
                                                          row.primary,
                                                          openFootnote,
                                                          originalLanguageToolsEnabled &&
                                                              edition
                                                                  .capabilities
                                                                  .originalLanguageTools
                                                              ? openWordStudy
                                                              : undefined,
                                                      )
                                                    : '—'}
                                            </p>
                                            <NoteMarker
                                                notes={notesForVerse(
                                                    row.number,
                                                )}
                                                onClick={() =>
                                                    openNotesAt(row.number)
                                                }
                                            />
                                        </div>
                                    </div>
                                    <div
                                        data-comparison-readonly
                                        lang={comparison.edition.language}
                                        dir={
                                            comparison.edition.language === 'ar'
                                                ? 'rtl'
                                                : 'ltr'
                                        }
                                        className={`${mobileComparisonSide === 'comparison' ? 'block' : 'hidden'} md:block`}
                                        style={{
                                            viewTransitionName: `comparison-right-${rowIndex}`,
                                        }}
                                    >
                                        {row.secondaryHeadings.map(
                                            (heading) => (
                                                <div className="min-w-0">
                                                    <h2
                                                        key={heading.key}
                                                        data-heading-style={
                                                            heading.style
                                                        }
                                                        className={`ms-[1.625rem] ${heading.style === 'd' ? `mb-4 font-serif text-sm italic ${readerMutedText}` : heading.style === 'sp' ? 'mb-3 font-serif text-xs font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase' : isMajorHeading(heading) ? 'mt-1 mb-2 font-serif text-lg leading-tight font-semibold' : `mb-4 font-sans text-[0.68rem] font-semibold tracking-[0.24em] uppercase ${readerMutedText}`}`}
                                                    >
                                                        {renderInlineSequence(
                                                            heading.content,
                                                            openFootnote,
                                                        )}
                                                    </h2>
                                                    <div className="ms-[1.625rem]">
                                                        {parallelReferences(
                                                            heading,
                                                            comparison.edition,
                                                        )}
                                                    </div>
                                                </div>
                                            ),
                                        )}
                                        <div className="group/verse grid grid-cols-[1.25rem_minmax(0,1fr)_2rem] items-start gap-x-1.5">
                                            <span
                                                className={`pt-1 text-end font-sans text-sm tabular-nums ${readerMutedText}`}
                                            >
                                                {row.number}
                                            </span>
                                            <p
                                                data-verse-number={row.number}
                                                data-edition={
                                                    comparison.edition.slug
                                                }
                                            >
                                                {row.secondary
                                                    ? renderStyledVerseContent(
                                                          row.secondary,
                                                          openFootnote,
                                                          originalLanguageToolsEnabled &&
                                                              comparison.edition
                                                                  .capabilities
                                                                  .originalLanguageTools
                                                              ? openWordStudy
                                                              : undefined,
                                                      )
                                                    : '—'}
                                            </p>
                                            <NoteMarker
                                                notes={notesForVerse(
                                                    row.number,
                                                ).filter(
                                                    (note) =>
                                                        note.anchorType !==
                                                        'selection',
                                                )}
                                                onClick={() =>
                                                    openNotesAt(row.number)
                                                }
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                ) : (
                    <div
                        className={
                            comparison.mode === 'passage'
                                ? 'relative h-full min-h-0'
                                : 'relative'
                        }
                    >
                        {comparison.mode === 'translation' && (
                            <div
                                data-comparison-chapter-number
                                className="pointer-events-none absolute top-4 z-10 hidden h-0 w-16 md:block"
                            >
                                <span
                                    className={`-mt-1 block font-serif leading-none text-[var(--reader-accent)] ${chapter.length >= 3 ? 'text-xl sm:text-[2.75rem]' : 'text-3xl sm:text-[3.5rem]'}`}
                                >
                                    {chapter}
                                </span>
                            </div>
                        )}
                        <div
                            className={`relative grid gap-8 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:hidden before:w-px before:-translate-x-1/2 md:mr-[2.25rem] md:ml-[4.5rem] md:grid-cols-2 md:before:block ${comparison.mode === 'passage' ? 'h-full min-h-0 grid-rows-[minmax(0,1fr)]' : '-mt-1'} ${readerDividerBackground}`}
                        >
                            {renderIndependentComparisonColumn('primary')}
                            {renderIndependentComparisonColumn('comparison')}
                        </div>
                    </div>
                ))}
        </div>
    );
}
