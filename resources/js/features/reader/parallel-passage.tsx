import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    ScriptureDrawer,
    type PassageVerse,
} from '@/components/scripture-drawer';
import { loadScriptureChapter } from '@/lib/scripture-chapter-cache';
import {
    chapterContent,
    inlinePlainText,
    readingItems,
} from './scripture-content';
import type { ReaderProps } from './types';

type Book = ReaderProps['libraryBooks'][number];
type Edition = Pick<ReaderProps['edition'], 'slug' | 'name' | 'abbreviation'>;
type Passage = {
    label: string;
    book: string;
    chapter: string;
    endChapter: string;
    verse?: string;
    endVerse?: string;
};

function resolvePassage(label: string, books: Book[]): Passage | undefined {
    const parts =
        /^(.+?)\s+(\d+)(?::(\d+[a-z]?))?(?:\s*[-–—]\s*(?:(\d+):)?(\d+[a-z]?))?$/iu.exec(
            label,
        );
    if (!parts) return;
    const [, name, chapter, verse, rangeChapter, rangeEnd] = parts;
    const aliases: Record<string, string> = { song: 'SNG', psalm: 'PSA' };
    const book = books.find(
        (item) =>
            item.name.toLowerCase() === name.toLowerCase() ||
            item.code === aliases[name.toLowerCase()],
    );
    const endChapter =
        rangeChapter ?? (verse ? chapter : (rangeEnd ?? chapter));
    if (
        !book ||
        Number(chapter) < 1 ||
        Number(endChapter) < Number(chapter) ||
        Number(endChapter) > book.chapterCount
    )
        return;
    return {
        label,
        book: book.code,
        chapter,
        endChapter,
        verse,
        endVerse: verse ? (rangeEnd ?? verse) : undefined,
    };
}

export function ParallelPassageLinks({
    references,
    books,
    onOpen,
    className,
}: {
    references?: string[];
    books: Book[];
    onOpen: (passages: Passage[], index: number, trigger: HTMLElement) => void;
    className?: string;
}) {
    if (!references?.length) return null;

    const rows = references.map((reference) => {
        const parenthesized =
            reference.startsWith('(') && reference.endsWith(')');
        const labels = (
            parenthesized ? reference.slice(1, -1) : reference
        ).split(/\s*;\s*/u);
        return {
            parenthesized,
            entries: labels.map((label) => ({
                label,
                passage: resolvePassage(label.trim(), books),
            })),
        };
    });
    const passages = rows.flatMap(({ entries }) =>
        entries.flatMap(({ passage }) => (passage ? [passage] : [])),
    );

    return (
        <div className={className}>
            {rows.map(({ parenthesized, entries }, row) => {
                return (
                    <p
                        key={row}
                        className="mt-1 font-serif text-sm leading-snug"
                    >
                        {parenthesized && '('}
                        {entries.map(({ label, passage }, index) => {
                            return (
                                <span key={index}>
                                    {index > 0 && '; '}
                                    {passage ? (
                                        <button
                                            type="button"
                                            aria-haspopup="dialog"
                                            className="cursor-pointer rounded-sm text-left underline decoration-current/40 underline-offset-2 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                                            onClick={(event) =>
                                                onOpen(
                                                    passages,
                                                    passages.indexOf(passage),
                                                    event.currentTarget,
                                                )
                                            }
                                        >
                                            {label}
                                        </button>
                                    ) : (
                                        label
                                    )}
                                </span>
                            );
                        })}
                        {parenthesized && ')'}
                    </p>
                );
            })}
        </div>
    );
}

export type ParallelPassage = {
    passages: Passage[];
    index: number;
    edition: Edition;
    trigger: HTMLElement;
};

const navigationButton =
    'grid size-11 place-items-center rounded-full border border-[var(--ob-border)] cursor-pointer hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent';

export function ParallelPassageDrawer({
    target,
    open,
    onClose,
    onNavigate,
}: {
    target: ParallelPassage;
    open: boolean;
    onClose: () => void;
    onNavigate: (index: number) => void;
}) {
    const { passages, index, edition, trigger } = target;
    const passage = passages[index];
    const [result, setResult] = useState<{
        passage: Passage;
        verses: PassageVerse[];
    }>();
    const currentResult = result?.passage === passage ? result : undefined;
    useEffect(() => {
        let active = true;
        const chapters = Array.from(
            {
                length:
                    Number(passage.endChapter) - Number(passage.chapter) + 1,
            },
            (_, index) => String(Number(passage.chapter) + index),
        );
        Promise.all(
            chapters.map(async (chapter) => {
                const { document } = await loadScriptureChapter(
                    '/api/v1/editions/' +
                        edition.slug +
                        '/books/' +
                        passage.book +
                        '/chapters/' +
                        chapter,
                );
                return readingItems(chapterContent(document, chapter)).flatMap(
                    (item) => {
                        if (item.kind !== 'verse') return [];
                        const beforeStart =
                            chapter === passage.chapter &&
                            passage.verse &&
                            item.number.localeCompare(
                                passage.verse,
                                undefined,
                                { numeric: true },
                            ) < 0;
                        const afterEnd =
                            chapter === passage.endChapter &&
                            passage.endVerse &&
                            item.number.localeCompare(
                                passage.endVerse,
                                undefined,
                                { numeric: true },
                            ) > 0;
                        return beforeStart || afterEnd
                            ? []
                            : [
                                  {
                                      chapter,
                                      number: item.number,
                                      text: inlinePlainText(item.content),
                                  },
                              ];
                    },
                );
            }),
        )
            .then((results) => {
                if (!active) return;
                setResult({ passage, verses: results.flat() });
            })
            .catch(() => {
                if (active) setResult({ passage, verses: [] });
            });
        return () => {
            active = false;
        };
    }, [edition.slug, passage]);

    const readerUrl =
        '/read/' +
        passage.book +
        '/' +
        passage.chapter +
        '?translation=' +
        edition.slug +
        (passage.verse ? '#verse-' + passage.verse : '');
    return (
        <ScriptureDrawer
            open={open}
            label={passage.label}
            context={'Parallel passage · ' + edition.abbreviation}
            readerUrl={readerUrl}
            verses={currentResult?.verses ?? []}
            error={currentResult?.verses.length === 0}
            passageKey={index}
            navigation={
                passages.length > 1 && (
                    <nav
                        aria-label="Related passages"
                        className="flex items-center justify-between gap-3 border-b border-[var(--ob-border)] px-6 py-2 sm:px-9"
                    >
                        <button
                            type="button"
                            aria-label="Previous related passage"
                            aria-disabled={index === 0}
                            onClick={() => {
                                if (index > 0) onNavigate(index - 1);
                            }}
                            className={navigationButton}
                        >
                            <ArrowLeft aria-hidden="true" className="size-4" />
                        </button>
                        <p
                            aria-live="polite"
                            aria-atomic="true"
                            className="text-sm tabular-nums text-[var(--ob-muted)]"
                        >
                            {index + 1} of {passages.length}
                            <span className="sr-only"> · {passage.label}</span>
                        </p>
                        <button
                            type="button"
                            aria-label="Next related passage"
                            aria-disabled={index === passages.length - 1}
                            onClick={() => {
                                if (index < passages.length - 1)
                                    onNavigate(index + 1);
                            }}
                            className={navigationButton}
                        >
                            <ArrowRight aria-hidden="true" className="size-4" />
                        </button>
                    </nav>
                )
            }
            showChapters={passage.chapter !== passage.endChapter}
            returnFocus={trigger}
            onClose={onClose}
        />
    );
}
