import { Head, Link, router } from '@inertiajs/react';
import { Bookmark, Trash2 } from 'lucide-react';
import SavedItemsPageShell from '@/components/saved-items-page-shell';

interface BookmarkItem {
    id: string;
    title?: string | null;
    reference: string;
    readerUrl: string;
    edition: {
        name: string;
        abbreviation: string;
    };
}

export default function Bookmarks({
    bookmarks,
}: {
    bookmarks: BookmarkItem[];
}) {
    const remove = (bookmark: BookmarkItem) => {
        if (
            !window.confirm(`Remove “${bookmark.title || bookmark.reference}”?`)
        ) {
            return;
        }

        router.delete(`/bookmarks/${bookmark.id}`, { preserveScroll: true });
    };

    return (
        <>
            <Head title="Bookmarks" />
            <SavedItemsPageShell active="bookmarks">
                <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
                    <div className="flex items-start justify-between gap-5">
                        <div>
                            <h1 className="font-serif text-5xl font-black tracking-[-0.045em] sm:text-6xl">
                                Bookmarks
                            </h1>
                            <p className="mt-3 font-serif text-lg text-[var(--ob-muted-soft)]">
                                Passages you want to return to.
                            </p>
                            <p className="mt-1.5 font-serif text-sm text-[var(--ob-muted-soft)]">
                                ({bookmarks.length}{' '}
                                {bookmarks.length === 1
                                    ? 'bookmark'
                                    : 'bookmarks'}
                                )
                            </p>
                        </div>
                    </div>

                    {bookmarks.length ? (
                        <div className="mt-9 overflow-hidden rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-panel)]/80 shadow-[0_12px_35px_rgba(69,52,31,0.05)]">
                            {bookmarks.map((bookmark) => (
                                <article
                                    key={bookmark.id}
                                    className="flex items-center gap-4 border-b border-[var(--ob-border)] p-5 last:border-b-0 sm:p-6"
                                >
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-[var(--ob-soft)] text-[#775d35] dark:bg-[#4a3b27] dark:text-[#f2c27b]">
                                        <Bookmark className="size-5 fill-current stroke-[1.4]" />
                                    </span>
                                    <Link
                                        href={bookmark.readerUrl}
                                        className="min-w-0 flex-1 rounded focus-visible:outline-2 focus-visible:outline-[#a95624]"
                                    >
                                        <h2 className="truncate font-serif text-xl">
                                            {bookmark.title ||
                                                bookmark.reference}
                                        </h2>
                                        <p className="mt-1 font-serif text-sm text-[#7e776d] dark:text-stone-300">
                                            {bookmark.reference} ·{' '}
                                            {bookmark.edition.abbreviation}
                                        </p>
                                    </Link>
                                    <button
                                        type="button"
                                        onClick={() => remove(bookmark)}
                                        className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full text-[#9b3f29] hover:bg-[#f5e6df] focus-visible:outline-2 focus-visible:outline-[#9b3f29] dark:text-[#ef9a84] dark:hover:bg-[#4a2822] dark:hover:text-[#ffd0c3] dark:focus-visible:outline-[#ef9a84]"
                                        aria-label={`Remove ${bookmark.title || bookmark.reference}`}
                                    >
                                        <Trash2 className="size-4" />
                                    </button>
                                </article>
                            ))}
                        </div>
                    ) : (
                        <section className="mt-9 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/70 px-6 text-center">
                            <Bookmark className="size-10 stroke-[#927651] stroke-[1.25]" />
                            <h2 className="mt-4 font-serif text-2xl">
                                No bookmarks yet
                            </h2>
                            <p className="mt-2 max-w-md font-serif leading-7 text-[var(--ob-muted-soft)]">
                                Use the bookmark button in the reader to save a
                                chapter, section, or verse range.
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
