import SavedItemsPageShell from '@/components/saved-items-page-shell';
import {
    clearTranslationReturn,
    getTranslationReturn,
    rememberTranslationCard,
    translationViewTransition,
} from '@/lib/translation-transition';
import { Head, Link, useRemember } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

export interface TranslationSummary {
    name: string;
    abbreviation: string;
    language: string;
    bookCount: number;
    summary: string | null;
    url: string;
    booksUrl: string;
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
    const [returnPosition] = useState(getTranslationReturn);
    const [rememberedLanguage, setSelectedLanguage] = useRemember<
        string | null
    >(returnPosition?.language ?? null, 'translations.language');
    const [transitioningCard, setTransitioningCard] = useState(
        returnPosition?.url ?? null,
    );
    const returnCard = useRef<HTMLLIElement>(null);
    const editions = translations.map((translation) => ({
        translation,
        language: translation.language.split('-')[0].toLowerCase(),
    }));
    const languages = Array.from(
        new Set(editions.map(({ language }) => language)),
    )
        .map((code) => ({ code, label: translationLanguage(code) }))
        .sort((a, b) => a.label.localeCompare(b.label, 'en'));
    const selectedLanguage = languages.some(
        ({ code }) => code === rememberedLanguage,
    )
        ? rememberedLanguage
        : null;
    const [animateGrid, setAnimateGrid] = useState(returnPosition === null);

    useLayoutEffect(() => {
        if (!returnPosition) return;

        clearTranslationReturn();
        window.scrollTo({ top: returnPosition.scrollY, behavior: 'instant' });
        const card = returnCard.current;
        if (!card) return;

        const { top, bottom } = card.getBoundingClientRect();
        const topInset = window.matchMedia('(min-width: 64rem)').matches
            ? 0
            : 80;
        if (top < topInset || bottom > window.innerHeight) {
            card.scrollIntoView({ block: 'center', behavior: 'instant' });
        }
    }, [returnPosition]);

    const visibleTranslations = editions
        .filter(
            ({ language }) =>
                selectedLanguage === null || selectedLanguage === language,
        )
        .map(({ translation }) => translation);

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

                {languages.length > 0 && (
                    <div
                        role="group"
                        aria-label="Filter translations by language"
                        className="mt-6 flex flex-wrap gap-2"
                    >
                        {[
                            { code: null, label: 'All languages' },
                            ...languages,
                        ].map(({ code, label }) => {
                            const selected = selectedLanguage === code;

                            return (
                                <button
                                    key={code ?? 'all'}
                                    type="button"
                                    aria-pressed={selected}
                                    onClick={() => {
                                        if (selected && code === null) return;
                                        setAnimateGrid(true);
                                        setTransitioningCard(null);
                                        setSelectedLanguage(
                                            selected ? null : code,
                                        );
                                    }}
                                    className={`inline-flex cursor-pointer items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-[#a95624]/45 focus-visible:outline-none ${
                                        selected
                                            ? 'border-[#9f5428] bg-[#9f5428] text-white'
                                            : 'border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/70 text-stone-700 hover:border-[#bd9b78] hover:bg-[var(--ob-panel)]'
                                    }`}
                                >
                                    {code && (
                                        <span
                                            aria-hidden="true"
                                            className="rounded-sm border border-current/30 px-1 font-mono text-[0.65rem] font-semibold uppercase"
                                        >
                                            {code}
                                        </span>
                                    )}
                                    {label}
                                </button>
                            );
                        })}
                    </div>
                )}
                <p role="status" className="sr-only">
                    {visibleTranslations.length}{' '}
                    {visibleTranslations.length === 1
                        ? 'translation'
                        : 'translations'}
                </p>

                {translations.length === 0 ? (
                    <p className="mt-9 text-[var(--ob-muted)]">
                        No translations are available yet.
                    </p>
                ) : (
                    <ul
                        key={selectedLanguage ?? 'all'}
                        className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
                    >
                        {visibleTranslations.map((translation, index) => (
                            <li
                                key={translation.url}
                                ref={
                                    returnPosition?.url === translation.url
                                        ? returnCard
                                        : undefined
                                }
                                className={`flex flex-col rounded-3xl border border-[var(--ob-border-strong)] bg-[var(--ob-panel)] shadow-sm transition-shadow hover:shadow-md ${animateGrid ? 'staggered-card-enter' : ''}`}
                                style={{
                                    animationDelay: `${Math.min(index * 65, 650)}ms`,
                                }}
                            >
                                <Link
                                    href={translation.url}
                                    viewTransition={translationViewTransition}
                                    onStart={() => {
                                        rememberTranslationCard(
                                            translation.url,
                                            selectedLanguage,
                                        );
                                        flushSync(() =>
                                            setTransitioningCard(
                                                translation.url,
                                            ),
                                        );
                                    }}
                                    className="group flex flex-1 flex-col rounded-t-3xl p-6 focus-visible:outline-2 focus-visible:-outline-offset-2"
                                >
                                    <p
                                        className="self-start rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-page)] px-3 py-1 text-sm font-semibold text-[var(--ob-muted)]"
                                        style={{
                                            viewTransitionName:
                                                transitioningCard ===
                                                translation.url
                                                    ? 'translation-language'
                                                    : undefined,
                                        }}
                                    >
                                        {translation.abbreviation} ·{' '}
                                        {translationLanguage(
                                            translation.language,
                                        )}
                                    </p>
                                    <h2
                                        className="mt-3 w-fit font-serif text-2xl font-bold group-hover:underline group-focus-visible:underline"
                                        style={{
                                            viewTransitionName:
                                                transitioningCard ===
                                                translation.url
                                                    ? 'translation-title'
                                                    : undefined,
                                        }}
                                    >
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
                                <div className="border-t border-[var(--ob-border)] px-6 py-3">
                                    <Link
                                        href={translation.booksUrl}
                                        aria-label={`Explore books in ${translation.name}`}
                                        className="inline-flex rounded-full border border-[var(--ob-border-strong)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-2"
                                    >
                                        Explore books
                                    </Link>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </main>
        </SavedItemsPageShell>
    );
}
