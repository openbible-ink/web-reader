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
    onOpen: (passage: Passage, trigger: HTMLElement) => void;
    className?: string;
}) {
    if (!references?.length) return null;

    return (
        <div className={className}>
            {references.map((reference, row) => {
                const parenthesized =
                    reference.startsWith('(') && reference.endsWith(')');
                const labels = (
                    parenthesized ? reference.slice(1, -1) : reference
                ).split(/\s*;\s*/u);
                return (
                    <p
                        key={row}
                        className="mt-1 font-serif text-sm leading-snug"
                    >
                        {parenthesized && '('}
                        {labels.map((label, index) => {
                            const passage = resolvePassage(label.trim(), books);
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
                                                    passage,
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
    passage: Passage;
    edition: Edition;
    trigger: HTMLElement;
};

export function ParallelPassageDrawer({
    target,
    open,
    onClose,
}: {
    target: ParallelPassage;
    open: boolean;
    onClose: () => void;
}) {
    const { passage, edition, trigger } = target;
    const [verses, setVerses] = useState<PassageVerse[]>([]);
    const [error, setError] = useState(false);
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
                const content = results.flat();
                setVerses(content);
                setError(content.length === 0);
            })
            .catch(() => {
                if (active) setError(true);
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
            verses={verses}
            error={error}
            showChapters={passage.chapter !== passage.endChapter}
            returnFocus={trigger}
            onClose={onClose}
        />
    );
}
