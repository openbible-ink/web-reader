import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { Head, Link } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';

export interface TranslationSummary {
    name: string;
    abbreviation: string;
    language: string;
    bookCount: number;
    summary: string | null;
    url: string;
}

export function translationLanguage(code: string): string {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code;
}

export default function Translations({
    translations,
    canonicalUrl,
}: {
    translations: TranslationSummary[];
    canonicalUrl: string;
}) {
    return (
        <SavedItemsPageShell active="read">
            <Head title="Bible translations">
                <meta
                    head-key="description"
                    name="description"
                    content="Explore Bible translations in Open Bible and compare their wording, coverage, and reader features."
                />
                <link
                    head-key="canonical"
                    rel="canonical"
                    href={canonicalUrl}
                />
            </Head>
            <main className="mx-auto max-w-6xl px-6 py-9 sm:px-10 sm:py-14 lg:px-14">
                <Link
                    href="/books"
                    className="inline-flex items-center gap-2 text-sm text-[var(--ob-muted)] hover:underline"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    Books
                </Link>
                <h1 className="mt-4 font-serif text-5xl font-black tracking-tight sm:text-7xl">
                    Translations
                </h1>
                <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--ob-muted)] sm:text-lg">
                    Explore how each edition was translated and read the same
                    passage in different versions.
                </p>

                {translations.length === 0 ? (
                    <p className="mt-9 text-[var(--ob-muted)]">
                        No translations are available yet.
                    </p>
                ) : (
                    <ul className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {translations.map((translation) => (
                            <li key={translation.url}>
                                <Link
                                    href={translation.url}
                                    className="group flex h-full flex-col rounded-3xl border border-[var(--ob-border-strong)] bg-[var(--ob-panel)] p-6 shadow-sm transition hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-4"
                                >
                                    <p className="text-sm font-semibold text-[var(--ob-muted)]">
                                        {translation.abbreviation} ·{' '}
                                        {translationLanguage(
                                            translation.language,
                                        )}
                                    </p>
                                    <h2 className="mt-3 font-serif text-2xl font-bold group-hover:underline group-focus-visible:underline">
                                        {translation.name}
                                    </h2>
                                    {translation.summary && (
                                        <p className="mt-2 leading-relaxed text-[var(--ob-muted)]">
                                            {translation.summary}
                                        </p>
                                    )}
                                    <span className="mt-auto flex items-center justify-between gap-3 pt-5 text-sm font-medium">
                                        {translation.bookCount}{' '}
                                        {translation.bookCount === 1
                                            ? 'book'
                                            : 'books'}{' '}
                                        available
                                        <ArrowRight
                                            aria-hidden="true"
                                            className="size-4 shrink-0"
                                        />
                                    </span>
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}
            </main>
        </SavedItemsPageShell>
    );
}
