import { Head, Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { ChevronLeft, ChevronRight, Clock3 } from 'lucide-react';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { getBookGradient } from '@/lib/book-gradients';

interface HistoryItem {
    id: string;
    bookCode: string;
    reference: string;
    detail: string;
    readerUrl: string;
    lastViewedAt: string | null;
    lastViewedAtIso: string | null;
    visitCount: number;
}

interface HistoryPage {
    data: HistoryItem[];
    currentPage: number;
    lastPage: number;
    perPage: number;
    total: number;
    from: number | null;
    to: number | null;
}

export default function History({
    history,
    recordingEnabled,
}: {
    history: HistoryPage;
    recordingEnabled: boolean;
}) {
    const [updating, setUpdating] = useState(false);
    const options = {
        preserveScroll: true,
        onStart: () => setUpdating(true),
        onFinish: () => setUpdating(false),
    };
    const toggleRecording = () =>
        router.patch('/history', { enabled: !recordingEnabled }, options);
    const clearHistory = () => {
        if (
            !window.confirm(
                'Clear your reading history? This cannot be undone.',
            )
        )
            return;
        router.delete('/history', options);
    };
    const changePage = (page: number) => {
        router.get('/history', { page }, { preserveScroll: false });
    };

    return (
        <>
            <Head title="Reading history" />
            <SavedItemsPageShell active="dashboard">
                <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
                    <div>
                        <h1 className="font-serif text-5xl font-black tracking-[-0.045em] sm:text-6xl">
                            Reading history
                        </h1>
                        <p className="mt-3 font-serif text-lg text-[var(--ob-muted-soft)]">
                            Passages you have recently spent time reading.
                        </p>
                        <p className="mt-1.5 font-serif text-sm text-[var(--ob-muted-soft)]">
                            ({history.total}{' '}
                            {history.total === 1 ? 'passage' : 'passages'})
                        </p>
                    </div>

                    <section
                        aria-label="History controls"
                        className="mt-6 flex flex-wrap items-center gap-3"
                    >
                        <button
                            type="button"
                            onClick={toggleRecording}
                            disabled={updating}
                            className="cursor-pointer rounded-full bg-[var(--ob-soft)] px-4 py-2 font-serif font-semibold focus-visible:outline-2 disabled:opacity-50"
                        >
                            {recordingEnabled
                                ? 'Pause reading history'
                                : 'Enable reading history'}
                        </button>
                        {history.total > 0 && (
                            <button
                                type="button"
                                onClick={clearHistory}
                                disabled={updating}
                                className="cursor-pointer rounded-sm font-serif underline underline-offset-4 focus-visible:outline-2 disabled:opacity-50"
                            >
                                Clear reading history
                            </button>
                        )}
                        <p
                            role="status"
                            className="basis-full font-serif text-sm text-[var(--ob-muted)]"
                        >
                            {recordingEnabled
                                ? 'Reading history is on. New passages are saved to your account.'
                                : 'Reading history is off. New passages won’t be saved.'}
                        </p>
                    </section>

                    {history.data.length ? (
                        <>
                            <div className="mt-9 overflow-hidden rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-panel)]/80 shadow-[0_12px_35px_rgba(69,52,31,0.05)]">
                                {history.data.map((passage) => {
                                    const gradient = getBookGradient(
                                        passage.bookCode,
                                    );

                                    return (
                                        <article
                                            key={passage.id}
                                            className="border-b border-[var(--ob-border)] last:border-b-0"
                                        >
                                            <Link
                                                href={passage.readerUrl}
                                                className="group flex items-center gap-4 p-5 transition hover:bg-[#f7f0e6] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#9a672d] focus-visible:outline-none sm:p-6"
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="h-14 w-20 shrink-0 rounded-xl shadow-sm"
                                                    style={{
                                                        backgroundColor:
                                                            gradient.backgroundColor,
                                                        backgroundImage:
                                                            gradient.backgroundImage,
                                                    }}
                                                />
                                                <span className="min-w-0 flex-1">
                                                    <span className="block font-serif text-xl font-semibold group-hover:underline">
                                                        {passage.reference}
                                                    </span>
                                                    <span className="mt-1 block font-serif text-sm text-[#756d63]">
                                                        {passage.detail}
                                                        {passage.lastViewedAt
                                                            ? ` · ${passage.lastViewedAt}`
                                                            : ''}
                                                    </span>
                                                </span>
                                                {passage.visitCount > 1 && (
                                                    <span className="hidden shrink-0 rounded-full bg-[var(--ob-soft)] px-3 py-1 font-serif text-xs text-[#705f4b] sm:inline">
                                                        {passage.visitCount}{' '}
                                                        visits
                                                    </span>
                                                )}
                                                <ChevronRight className="size-5 shrink-0 text-[var(--ob-muted-soft)] transition group-hover:translate-x-0.5" />
                                            </Link>
                                        </article>
                                    );
                                })}
                            </div>

                            {history.lastPage > 1 && (
                                <nav
                                    aria-label="Reading history pagination"
                                    className="mt-6 flex items-center justify-between rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-soft)] px-4 py-3"
                                >
                                    <button
                                        type="button"
                                        onClick={() =>
                                            changePage(history.currentPage - 1)
                                        }
                                        disabled={history.currentPage === 1}
                                        className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-[var(--ob-soft)] disabled:cursor-not-allowed disabled:opacity-35"
                                        aria-label="Previous page"
                                    >
                                        <ChevronLeft className="size-5" />
                                    </button>
                                    <span className="font-serif text-sm text-[var(--ob-muted)]">
                                        Showing {history.from}–{history.to} of{' '}
                                        {history.total} · Page{' '}
                                        {history.currentPage} of{' '}
                                        {history.lastPage}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            changePage(history.currentPage + 1)
                                        }
                                        disabled={
                                            history.currentPage ===
                                            history.lastPage
                                        }
                                        className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-[var(--ob-soft)] disabled:cursor-not-allowed disabled:opacity-35"
                                        aria-label="Next page"
                                    >
                                        <ChevronRight className="size-5" />
                                    </button>
                                </nav>
                            )}
                        </>
                    ) : (
                        <section className="mt-9 flex min-h-80 flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/70 px-6 text-center">
                            <Clock3 className="size-10 stroke-[#927651] stroke-[1.25]" />
                            <h2 className="mt-4 font-serif text-2xl">
                                No reading history yet
                            </h2>
                            <p className="mt-2 max-w-md font-serif leading-7 text-[var(--ob-muted-soft)]">
                                {recordingEnabled
                                    ? 'Passages appear here after you spend a little time reading them.'
                                    : 'Enable reading history to save passages you spend time reading.'}
                            </p>
                            <Link
                                href="/books"
                                className="mt-6 rounded-full bg-[#1e1f1b] px-6 py-3 font-serif text-sm text-[#fffaf1] hover:bg-black"
                            >
                                Browse the Bible
                            </Link>
                        </section>
                    )}
                </main>
            </SavedItemsPageShell>
        </>
    );
}
