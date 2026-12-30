import {
    type ReaderProps,
    type ChapterBookmark,
    type TypographyPreferences,
} from '@/features/reader/types';
import { type Dispatch, type SetStateAction } from 'react';
import { X, Pencil, Trash2, Plus } from 'lucide-react';
import { Link } from '@inertiajs/react';
import CustomSelect from '@/components/custom-select';

interface ReaderBookmarksMenuProps {
    studyPanelClass: string;
    readerDivider: string;
    bookmarkMode: 'list' | 'create' | 'edit';
    book: ReaderProps['book'];
    chapter: string;
    readerMutedText: string;
    setBookmarkOpen: Dispatch<SetStateAction<boolean>>;
    readerControl: string;
    bookmarks: ChapterBookmark[];
    bookmarkReference: (bookmark: ChapterBookmark) => string;
    beginEditBookmark: (bookmark: ChapterBookmark) => void;
    outlineItemHover: string;
    removeBookmark: (bookmark: ChapterBookmark) => void;
    beginCreateBookmark: () => void;
    bookmarkTitle: string;
    setBookmarkTitle: Dispatch<SetStateAction<string>>;
    bookmarkVerseStart: string;
    setBookmarkVerseStart: Dispatch<SetStateAction<string>>;
    setBookmarkVerseEnd: Dispatch<SetStateAction<string>>;
    bookmarkVerseEnd: string;
    verseNumbers: string[];
    typography: TypographyPreferences;
    bookmarkError: string | undefined;
    bookmarkProcessing: boolean;
    saveBookmark: () => void;
    setBookmarkMode: Dispatch<SetStateAction<'list' | 'create' | 'edit'>>;
    editingBookmark: ChapterBookmark | undefined;
}

export default function ReaderBookmarksMenu({
    studyPanelClass,
    readerDivider,
    bookmarkMode,
    book,
    chapter,
    readerMutedText,
    setBookmarkOpen,
    readerControl,
    bookmarks,
    bookmarkReference,
    beginEditBookmark,
    outlineItemHover,
    removeBookmark,
    beginCreateBookmark,
    bookmarkTitle,
    setBookmarkTitle,
    bookmarkVerseStart,
    setBookmarkVerseStart,
    setBookmarkVerseEnd,
    bookmarkVerseEnd,
    verseNumbers,
    typography,
    bookmarkError,
    bookmarkProcessing,
    saveBookmark,
    setBookmarkMode,
    editingBookmark,
}: ReaderBookmarksMenuProps) {
    return (
        <section
            aria-labelledby="bookmark-panel-title"
            className={`${studyPanelClass} sm:w-[26rem]`}
        >
            <div
                className={`flex items-start justify-between border-b px-5 py-4 ${readerDivider}`}
            >
                <div>
                    <h2
                        id="bookmark-panel-title"
                        className="font-serif text-xl font-semibold"
                    >
                        {bookmarkMode === 'list'
                            ? `Bookmarks in ${book.name} ${chapter}`
                            : bookmarkMode === 'edit'
                              ? 'Edit bookmark'
                              : 'Save passage'}
                    </h2>
                    {bookmarkMode !== 'list' && (
                        <p className={`mt-1 text-xs ${readerMutedText}`}>
                            {book.name} · Chapter {chapter}
                        </p>
                    )}
                </div>
                <button
                    type="button"
                    aria-label="Close bookmarks"
                    onClick={() => setBookmarkOpen(false)}
                    className={`grid size-9 shrink-0 place-items-center rounded-full ${readerControl}`}
                >
                    <X className="size-4" />
                </button>
            </div>

            {bookmarkMode === 'list' ? (
                <div className="max-h-[min(30rem,65vh)] overflow-y-auto p-3">
                    <div className="grid gap-2">
                        {bookmarks.map((bookmark) => (
                            <article
                                key={bookmark.id}
                                className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${readerDivider}`}
                            >
                                <div className="min-w-0">
                                    <p className="font-serif text-base font-semibold">
                                        {bookmark.title ||
                                            bookmarkReference(bookmark)}
                                    </p>
                                    <p
                                        className={`mt-1 text-xs ${readerMutedText}`}
                                    >
                                        {bookmarkReference(bookmark)}
                                    </p>
                                </div>
                                <div className="flex shrink-0 gap-1">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            beginEditBookmark(bookmark)
                                        }
                                        aria-label="Edit bookmark"
                                        className={`inline-flex min-h-10 items-center gap-1 rounded-lg border px-2 text-xs font-semibold ${readerDivider} ${outlineItemHover}`}
                                    >
                                        <Pencil className="size-4" />{' '}
                                        <span className="hidden sm:inline">
                                            Edit
                                        </span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => removeBookmark(bookmark)}
                                        aria-label="Remove bookmark"
                                        className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-current px-2 text-xs font-semibold text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950"
                                    >
                                        <Trash2 className="size-4" />{' '}
                                        <span className="hidden sm:inline">
                                            Remove
                                        </span>
                                    </button>
                                </div>
                            </article>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={beginCreateBookmark}
                        className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-positive px-4 py-3 text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive"
                    >
                        <Plus className="size-4" />
                        Save another passage
                    </button>
                    <Link
                        href="/bookmarks"
                        className={`mt-2 block rounded-lg py-2 text-center text-xs font-semibold ${readerMutedText}`}
                    >
                        View all bookmarks
                    </Link>
                </div>
            ) : (
                <div className="grid gap-4 p-5">
                    <label className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                        <span className={readerMutedText}>
                            Title{' '}
                            <span className="normal-case">(optional)</span>
                        </span>
                        <input
                            value={bookmarkTitle}
                            onChange={(event) =>
                                setBookmarkTitle(event.target.value)
                            }
                            maxLength={120}
                            placeholder={`${book.name} ${chapter}`}
                            className={`rounded-xl border bg-transparent px-3 py-2.5 text-sm font-normal tracking-normal normal-case outline-none focus:border-[var(--reader-accent)] focus:ring-2 focus:ring-[var(--reader-accent)]/20 ${readerDivider}`}
                        />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                        <div className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                            <span className={readerMutedText}>From verse</span>
                            <CustomSelect
                                label="From verse"
                                value={bookmarkVerseStart}
                                onChange={(value) => {
                                    setBookmarkVerseStart(value);
                                    if (!value) setBookmarkVerseEnd('');
                                    else if (!bookmarkVerseEnd)
                                        setBookmarkVerseEnd(value);
                                }}
                                options={[
                                    {
                                        value: '',
                                        label: 'Whole chapter',
                                    },
                                    ...verseNumbers.map((verse) => ({
                                        value: verse,
                                        label: verse,
                                    })),
                                ]}
                                theme={typography.theme}
                                triggerClassName="text-sm font-normal tracking-normal normal-case"
                            />
                        </div>
                        <div className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                            <span className={readerMutedText}>To verse</span>
                            <CustomSelect
                                label="To verse"
                                value={bookmarkVerseEnd}
                                disabled={!bookmarkVerseStart}
                                onChange={(value) => setBookmarkVerseEnd(value)}
                                options={verseNumbers.map((verse) => ({
                                    value: verse,
                                    label: verse,
                                }))}
                                theme={typography.theme}
                                triggerClassName="text-sm font-normal tracking-normal normal-case"
                            />
                        </div>
                    </div>
                    {bookmarkError && (
                        <p role="alert" className="text-sm text-red-700">
                            {bookmarkError}
                        </p>
                    )}
                    <div className="flex gap-2">
                        <button
                            type="button"
                            disabled={bookmarkProcessing}
                            onClick={saveBookmark}
                            className="flex-1 rounded-xl bg-positive px-4 py-3 text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive disabled:opacity-60"
                        >
                            {bookmarkProcessing
                                ? 'Saving…'
                                : bookmarkMode === 'edit'
                                  ? 'Save changes'
                                  : 'Save bookmark'}
                        </button>
                        <button
                            type="button"
                            onClick={() =>
                                bookmarks.length > 1
                                    ? setBookmarkMode('list')
                                    : setBookmarkOpen(false)
                            }
                            className={`rounded-xl px-4 py-3 text-sm font-semibold ${outlineItemHover}`}
                        >
                            Cancel
                        </button>
                    </div>
                    {bookmarkMode === 'edit' && editingBookmark && (
                        <div className="grid gap-2 border-t border-[var(--reader-border)] pt-4 sm:grid-cols-2">
                            <button
                                type="button"
                                onClick={beginCreateBookmark}
                                className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${outlineItemHover}`}
                            >
                                <Plus className="size-4" />
                                Save another passage
                            </button>
                            <button
                                type="button"
                                onClick={() => removeBookmark(editingBookmark)}
                                className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:text-red-300 dark:hover:bg-red-950/50"
                            >
                                <Trash2 className="size-4" />
                                Remove bookmark
                            </button>
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
