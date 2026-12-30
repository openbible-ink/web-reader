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
