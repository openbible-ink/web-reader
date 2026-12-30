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
import type { ParallelPassage } from './parallel-passage';

const navigationButton =
    'grid size-11 place-items-center rounded-full border border-[var(--ob-border)] cursor-pointer hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent';

export default function ParallelPassageDrawer({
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
        passage: ParallelPassage['passages'][number];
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
