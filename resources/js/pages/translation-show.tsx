import SavedItemsPageShell from '@/components/saved-items-page-shell';
import {
    chapterContent,
    inlinePlainText,
    readingItems,
} from '@/features/reader/scripture-content';
import {
    clearTranslationReturn,
    prepareTranslationReturn,
    translationViewTransition,
} from '@/lib/translation-transition';
import { login } from '@/routes';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, ArrowRight, Check, ExternalLink } from 'lucide-react';
import type { BibleDocument } from '@open-bible/usfm-parser';
import { type TranslationSummary, translationLanguage } from './translations';

interface TranslationDetails extends TranslationSummary {
    slug: string;
    overview: string | null;
    sourceUrl: string | null;
    sourceLabel: string | null;
    chapterCount: number;
    originalLanguageTools: boolean;
    redLetterWords: boolean;
    licence: string | null;
    licenceUrl: string | null;
    attribution: string | null;
}

interface SamplePassage {
    bookName: string;
    chapter: string;
    startVerse: string;
    endVerse: string;
    document: BibleDocument | null;
    readerUrl: string;
}

export default function TranslationShow({
    translation,
    sample,
    canonicalUrl,
    isDefault,
}: {
    translation: TranslationDetails;
    sample: SamplePassage | null;
    canonicalUrl: string;
    isDefault: boolean;
}) {
    const { auth } = usePage().props;
    const preference = useForm<{ translation: string }>({
        translation: translation.slug,
    });
    const verses = sample?.document
        ? readingItems(chapterContent(sample.document, sample.chapter))
              .flatMap((item) =>
                  item.kind === 'verse' &&
                  Number(item.number) >= Number(sample.startVerse) &&
                  Number(item.number) <= Number(sample.endVerse)
                      ? [
                            {
                                number: item.number,
                                text: inlinePlainText(item.content),
                            },
                        ]
                      : [],
              )
              .filter((verse) => verse.text)
        : [];

    const features = [
        ...(translation.originalLanguageTools
            ? ['Original-language word study']
            : []),
        ...(translation.redLetterWords ? ['Words of Jesus in red'] : []),
    ];

    return (
        <SavedItemsPageShell active="read">
            <Head title={translation.name}>
                {translation.summary && (
                    <meta
                        head-key="description"
                        name="description"
                        content={translation.summary}
                    />
                )}
                <link
                    head-key="canonical"
                    rel="canonical"
                    href={canonicalUrl}
                />
            </Head>
            <main className="mx-auto max-w-5xl px-6 py-9 sm:px-10 sm:py-14 lg:px-14">
                <Link
                    href="/translations"
                    viewTransition={translationViewTransition}
                    preserveScroll
                    onStart={() => prepareTranslationReturn(translation.url)}
                    onCancel={() => clearTranslationReturn()}
                    className="inline-flex items-center gap-2 text-sm text-[var(--ob-muted)] hover:underline"
                >
                    <ArrowLeft aria-hidden="true" className="size-4" />
                    All translations
                </Link>
                <header className="mt-6">
                    <p
                        className="w-fit rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-page)] px-3 py-1 text-sm font-semibold text-[var(--ob-muted)]"
                        style={{ viewTransitionName: 'translation-language' }}
                    >
                        {translation.abbreviation} ·{' '}
                        {translationLanguage(translation.language)}
                    </p>
                    <h1
                        className="mt-2 w-fit font-serif text-4xl font-black tracking-tight sm:text-6xl"
                        style={{ viewTransitionName: 'translation-title' }}
                    >
                        {translation.name}
                    </h1>
                    <div className="mt-5 flex flex-wrap items-center gap-3">
                        <Link
                            href={translation.booksUrl}
                            className="inline-flex items-center gap-2 rounded-full bg-[#91461f] px-5 py-3 text-sm font-semibold text-white hover:bg-[#783917] focus-visible:outline-2 focus-visible:outline-offset-4 dark:bg-[#efac7d] dark:text-[#26170e] dark:hover:bg-[#f6bd96]"
                        >
                            Browse books in this translation
                            <ArrowRight
                                aria-hidden="true"
                                className="size-4 shrink-0"
                            />
                        </Link>
                        {!auth.user ? (
                            <Link
                                href={login({
                                    query: {
                                        return_to: `/translation/${translation.slug}`,
                                    },
                                })}
                                className="rounded-full border border-[var(--ob-border-strong)] px-5 py-3 text-sm font-semibold hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-4"
                            >
                                Sign in to make default
                            </Link>
                        ) : isDefault ? (
                            <span
                                role="status"
                                className="inline-flex items-center gap-2 px-2 py-3 text-sm font-semibold text-[var(--ob-muted)]"
                            >
                                <Check aria-hidden="true" className="size-4" />
                                Your default translation
                            </span>
                        ) : (
                            <form
                                onSubmit={(event) => {
                                    event.preventDefault();
                                    preference.transform(() => ({
                                        translation: translation.slug,
                                    }));
                                    preference.patch(
                                        '/settings/default-translation',
                                        { preserveScroll: true },
                                    );
                                }}
                            >
                                <button
                                    type="submit"
                                    disabled={preference.processing}
                                    className="cursor-pointer rounded-full border border-[var(--ob-border-strong)] px-5 py-3 text-sm font-semibold hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-wait disabled:opacity-60"
                                >
                                    {preference.processing
                                        ? 'Saving…'
                                        : 'Make default'}
                                </button>
                            </form>
                        )}
                    </div>
                    {preference.errors.translation && (
                        <p
                            role="alert"
                            className="mt-2 text-sm text-[var(--ob-muted)]"
                        >
                            {preference.errors.translation}
                        </p>
                    )}
                </header>

                <div className="mt-9 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.65fr)]">
                    <div className="space-y-7">
                        {translation.overview && (
                            <section aria-labelledby="translation-overview">
                                <h2
                                    id="translation-overview"
                                    className="font-serif text-2xl font-bold"
                                >
                                    Overview
                                </h2>
                                <p className="mt-3 leading-relaxed text-[var(--ob-muted)]">
                                    {translation.overview}
                                </p>
                            </section>
                        )}
                        {sample && (
                            <section aria-labelledby="translation-sample">
                                <p className="text-sm text-[var(--ob-muted)]">
                                    Sample passage
                                </p>
                                <h2
                                    id="translation-sample"
                                    className="mt-2 text-left font-serif text-2xl font-bold [&:lang(ar)]:leading-[1.4]"
                                    lang={translation.language}
                                    dir="auto"
                                >
                                    {sample.bookName}{' '}
                                    <bdi dir="ltr">
                                        {sample.chapter}:{sample.startVerse}–
                                        {sample.endVerse}
                                    </bdi>
                                </h2>
                                {verses.length > 0 && (
                                    <blockquote
                                        lang={translation.language}
                                        dir="auto"
                                        className="mt-4 space-y-2 border-l-[3px] border-[#b66b36] py-1 pl-4 font-serif text-xl leading-relaxed sm:pl-5 dark:border-[#e3a06f] [&:lang(ar)]:leading-loose"
                                    >
                                        {verses.map((verse) => (
                                            <p key={verse.number}>
                                                <sup className="me-2 text-xs text-[var(--ob-muted)]">
                                                    {verse.number}
                                                </sup>
                                                {verse.text}
                                            </p>
                                        ))}
                                    </blockquote>
                                )}
                                <Link
                                    href={sample.readerUrl}
                                    className="mt-5 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
                                >
                                    Read this passage
                                    <ArrowRight
                                        aria-hidden="true"
                                        className="size-4"
                                    />
                                </Link>
                            </section>
                        )}
                    </div>
                    <div className="space-y-6 rounded-3xl border border-[var(--ob-border-strong)] bg-[var(--ob-panel)] p-6 lg:self-start">
                        <section aria-labelledby="translation-coverage">
                            <h2
                                id="translation-coverage"
                                className="font-serif text-xl font-bold"
                            >
                                Available in Open Bible
                            </h2>
                            <p className="mt-2 text-[var(--ob-muted)]">
                                {translation.bookCount}{' '}
                                {translation.bookCount === 1 ? 'book' : 'books'}{' '}
                                ·{' '}
                                {translation.chapterCount.toLocaleString('en')}{' '}
                                {translation.chapterCount === 1
                                    ? 'chapter'
                                    : 'chapters'}
                            </p>
                        </section>
                        <section aria-labelledby="translation-features">
                            <h2
                                id="translation-features"
                                className="font-serif text-xl font-bold"
                            >
                                Translation-specific tools
                            </h2>
                            {features.length > 0 ? (
                                <ul className="mt-2 list-disc space-y-1 ps-5 text-[var(--ob-muted)]">
                                    {features.map((feature) => (
                                        <li key={feature}>{feature}</li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="mt-2 text-[var(--ob-muted)]">
                                    No translation-specific tools available.
                                </p>
                            )}
                        </section>
                        {(translation.licence ||
                            translation.attribution ||
                            translation.sourceUrl) && (
                            <section aria-labelledby="translation-source">
                                <h2
                                    id="translation-source"
                                    className="font-serif text-xl font-bold"
                                >
                                    Licence and source
                                </h2>
                                {translation.licence && (
                                    <p className="mt-2 font-semibold">
                                        {translation.licenceUrl ? (
                                            <a
                                                href={translation.licenceUrl}
                                                className="underline underline-offset-4"
                                            >
                                                {translation.licence}
                                            </a>
                                        ) : (
                                            translation.licence
                                        )}
                                    </p>
                                )}
                                {translation.attribution && (
                                    <p className="mt-2 text-sm leading-relaxed text-[var(--ob-muted)]">
                                        {translation.attribution}
                                    </p>
                                )}
                                {translation.sourceUrl && (
                                    <a
                                        href={translation.sourceUrl}
                                        className="mt-3 inline-flex items-center gap-2 text-sm font-semibold underline underline-offset-4"
                                    >
                                        {translation.sourceLabel ??
                                            'View source'}
                                        <ExternalLink
                                            aria-hidden="true"
                                            className="size-4 shrink-0"
                                        />
                                    </a>
                                )}
                            </section>
                        )}
                    </div>
                </div>
            </main>
        </SavedItemsPageShell>
    );
}
