import CustomSelect from '@/components/custom-select';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { useAppearance } from '@/hooks/use-appearance';
import { getBookGradient } from '@/lib/book-gradients';
import { getCanonicalBookMetadata } from '@/lib/book-metadata';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    ChevronsLeft,
    ChevronsRight,
    Search,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { serialiseStructuredData } from '@/lib/seo';

interface Book {
    code: string;
    name: string;
    longName?: string | null;
    testament: 'old' | 'new';
    position: number | null;
    missing?: boolean;
}

interface BooksProps {
    canonicalUrl: string;
    edition: {
        slug: string;
        name: string;
        abbreviation: string;
        language: string;
    };
    availableEditions: Pick<
        BooksProps['edition'],
        'slug' | 'name' | 'abbreviation'
    >[];
    books: Book[];
    missingBooks: Book[];
}

function BookShelf({
    books,
    availableCount,
    missingCount,
    language,
    label,
    description,
    transitioningBook,
    onTransitionStart,
}: {
    books: Book[];
    availableCount: number;
    missingCount: number;
    language: string;
    label: string;
    description: string;
    transitioningBook: string | null;
    onTransitionStart: (bookCode: string) => void;
}) {
    const [showMissing, setShowMissing] = useState(false);
    const trackRef = useRef<HTMLDivElement>(null);
    const [edges, setEdges] = useState({ start: true, end: false });
    const shelfId = label.toLowerCase().replace(' ', '-');
    const headingId = `${shelfId}-heading`;
    const trackId = `${shelfId}-books`;
    const visibleCount = showMissing
        ? books.length
        : books.filter((book) => !book.missing).length;

    useLayoutEffect(() => {
        if (
            window.sessionStorage.getItem('book-transition-return') !==
                'true' ||
            !transitioningBook
        ) {
            return;
        }

        const track = trackRef.current;
        const card = track?.querySelector<HTMLElement>(
            `[data-book-code="${transitioningBook}"]`,
        );

        if (!track || !card) {
            return;
        }

        track.scrollLeft = Math.max(
            0,
            card.offsetLeft - (track.clientWidth - card.offsetWidth) / 2,
        );
    }, [transitioningBook]);

    useEffect(() => {
        const track = trackRef.current;
        if (!track) return;

        const updateEdges = () => {
            const start = track.scrollLeft <= 1;
            const end =
                track.scrollWidth - track.clientWidth - track.scrollLeft <= 1;
            setEdges((current) =>
                current.start === start && current.end === end
                    ? current
                    : { start, end },
            );
        };

        updateEdges();
        track.addEventListener('scroll', updateEdges, { passive: true });
        const observer = new ResizeObserver(updateEdges);
        observer.observe(track);
        // The missing cards can change width without resizing the track.
        for (const card of track.children) observer.observe(card);

        return () => {
            track.removeEventListener('scroll', updateEdges);
            observer.disconnect();
        };
    }, [books]);

    const scroll = (target: 'start' | 'left' | 'right' | 'end') => {
        const track = trackRef.current;
        if (!track) return;

        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 'instant'
            : 'smooth';

        if (target === 'start' || target === 'end') {
            track.scrollTo({
                left:
                    target === 'start'
                        ? 0
                        : track.scrollWidth - track.clientWidth,
                behavior,
            });
            return;
        }

        const distance = Math.min(window.innerWidth * 0.75, 920);
        track.scrollBy({
            left: target === 'left' ? -distance : distance,
            behavior,
        });
    };

    const navigation = [
        {
            target: 'start',
            label: `Jump to the start of ${label} shelf`,
            icon: ChevronsLeft,
            disabled: edges.start,
        },
        {
            target: 'left',
            label: `Scroll ${label} books left`,
            icon: ArrowLeft,
            disabled: false,
        },
        {
            target: 'right',
            label: `Scroll ${label} books right`,
            icon: ArrowRight,
            disabled: false,
        },
        {
            target: 'end',
            label: `Jump to the end of ${label} shelf`,
            icon: ChevronsRight,
            disabled: edges.end,
        },
    ] as const;

    return (
        <section aria-labelledby={headingId} className="min-w-0">
            <div className="flex items-end justify-between gap-3 px-6 sm:gap-6 sm:px-10 lg:px-14">
                <div>
                    <h2
                        id={headingId}
                        className="flex flex-wrap items-baseline gap-x-4 gap-y-1 font-serif text-3xl font-bold tracking-tight sm:text-4xl"
                    >
                        {label}
                        <span className="whitespace-nowrap font-sans text-base font-medium text-[var(--ob-muted)] tabular-nums">
                            <span aria-hidden="true">
                                {availableCount} /{' '}
                                {availableCount + missingCount}
                            </span>
                            <span className="sr-only">
                                {availableCount} of{' '}
                                {availableCount + missingCount} books available
                            </span>
                        </span>
                    </h2>
                    <p className="mt-2 max-w-xl text-sm leading-relaxed text-stone-600 sm:text-base">
                        {description}
                    </p>
                    {missingCount > 0 && (
                        <button
                            type="button"
                            aria-expanded={showMissing}
                            aria-controls={trackId}
                            onClick={() =>
                                setShowMissing((current) => !current)
                            }
                            className="mt-2 cursor-pointer rounded-sm text-sm font-medium text-[var(--ob-ink)] underline underline-offset-4 hover:text-[var(--ob-muted)] focus-visible:outline-2 focus-visible:outline-offset-4"
                        >
                            {showMissing ? 'Hide missing' : 'Show missing'}
                        </button>
                    )}
                </div>
                <div
                    className={`${visibleCount > 1 ? 'hidden sm:flex' : 'hidden'} shrink-0 items-center gap-0.5 rounded-full bg-[#e7ddcf] p-1 dark:bg-white/10`}
                >
                    {navigation.map(
                        ({ target, label, icon: Icon, disabled }) => (
                            <button
                                key={target}
                                type="button"
                                onClick={() => scroll(target)}
                                disabled={disabled}
                                aria-label={label}
                                aria-controls={trackId}
                                className="grid size-9 place-items-center rounded-full border border-transparent bg-transparent text-stone-700 transition enabled:cursor-pointer enabled:hover:bg-[var(--ob-panel)]/85 focus-visible:bg-[var(--ob-panel)]/85 focus-visible:ring-2 focus-visible:ring-[#a95624]/45 focus-visible:outline-none disabled:opacity-40 dark:text-stone-200 dark:enabled:hover:bg-white/12 dark:focus-visible:bg-white/12"
                            >
                                <Icon aria-hidden="true" className="size-4" />
                            </button>
                        ),
                    )}
                </div>
            </div>

            <div
                id={trackId}
                ref={trackRef}
                role="region"
                data-show-missing={showMissing}
                aria-label={`${label} books`}
                className="mt-2 flex snap-x snap-mandatory scroll-ps-6 overflow-x-auto px-6 py-7 sm:scroll-ps-10 sm:px-10 lg:scroll-ps-14 lg:px-14 [scrollbar-width:none] focus-visible:outline-none [&::-webkit-scrollbar]:hidden"
            >
                {books.map((book) => {
                    const metadata = getCanonicalBookMetadata(book.code);
                    if (book.missing) {
                        return (
                            <article
                                key={book.code}
                                aria-hidden={!showMissing}
                                className="book-shelf-missing-card relative h-[25rem] shrink-0 snap-start [container-type:inline-size] sm:h-[27rem]"
                            >
                                <div className="relative flex h-full w-[15.5rem] flex-col justify-between overflow-hidden rounded-[1.65rem] border border-[var(--ob-border-strong)] bg-[var(--ob-soft)] p-6 text-[var(--ob-muted)] sm:w-64 sm:p-7">
                                    <p className="w-fit rounded-full border border-[var(--ob-border-strong)] px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.24em] uppercase">
                                        {metadata.category}
                                    </p>
                                    <div>
                                        <h3
                                            lang="en"
                                            className="font-serif text-[clamp(1.75rem,12cqi,2.4rem)] leading-[1.02] font-black tracking-[-0.035em]"
                                        >
                                            {book.name}
                                        </h3>
                                        <p className="mt-4 text-sm">
                                            Unavailable in this translation
                                        </p>
                                    </div>
                                </div>
                            </article>
                        );
                    }
                    const gradient = getBookGradient(book.code);
                    const visualStyle = metadata.artworkUrl
                        ? {
                              backgroundColor: gradient.backgroundColor,
                              backgroundImage: `url('${metadata.artworkUrl}')`,
                              backgroundPosition:
                                  metadata.artworkPosition ?? 'center',
                          }
                        : {
                              backgroundColor: gradient.backgroundColor,
                              backgroundImage: gradient.backgroundImage,
                          };
                    const darkVisualStyle = metadata.artworkUrl
                        ? {
                              backgroundColor: gradient.darkBackgroundColor,
                              backgroundImage: `url('${metadata.artworkUrl}')`,
                              backgroundPosition:
                                  metadata.artworkPosition ?? 'center',
                          }
                        : {
                              backgroundColor: gradient.darkBackgroundColor,
                              backgroundImage: gradient.darkBackgroundImage,
                          };

                    return (
                        <Link
                            key={book.code}
                            href={`/books/${book.code}`}
                            viewTransition
                            onClick={() => onTransitionStart(book.code)}
                            data-book-code={book.code}
                            style={{
                                viewTransitionName:
                                    transitioningBook === book.code
                                        ? 'book-card'
                                        : 'none',
                            }}
                            className="group relative me-4 h-[25rem] w-[15.5rem] shrink-0 snap-start overflow-hidden rounded-[1.65rem] border border-black/8 bg-stone-200 shadow-[0_16px_42px_-28px_rgba(45,35,24,0.58)] transition-shadow duration-500 [container-type:inline-size] hover:shadow-[0_24px_52px_-20px_rgba(45,35,24,0.82)] focus-visible:ring-3 focus-visible:ring-[#a95624]/55 focus-visible:ring-offset-3 focus-visible:ring-offset-[#f4efe5] focus-visible:outline-none sm:h-[27rem] sm:w-64"
                        >
                            <span
                                aria-hidden="true"
                                className="absolute inset-0 bg-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] dark:hidden"
                                style={visualStyle}
                            />
                            <span
                                aria-hidden="true"
                                className="absolute inset-0 hidden bg-cover transition-transform duration-700 ease-out group-hover:scale-[1.035] dark:block"
                                style={darkVisualStyle}
                            />
                            <span
                                aria-hidden="true"
                                className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,18,14,0.02)_20%,rgba(20,18,14,0.26)_55%,rgba(20,18,14,0.92)_100%)] dark:bg-[linear-gradient(180deg,rgba(5,6,5,0.24)_0%,rgba(5,6,5,0.56)_52%,rgba(5,6,5,0.96)_100%)]"
                            />
                            <span
                                style={{
                                    viewTransitionName:
                                        transitioningBook === book.code
                                            ? 'book-category'
                                            : 'none',
                                }}
                                className="absolute top-6 left-6 z-10 rounded-full bg-black/20 px-3 py-1.5 text-[0.65rem] font-semibold tracking-[0.24em] text-[#fff4e7] uppercase shadow-sm backdrop-blur-[2px] sm:top-7 sm:left-7"
                            >
                                {metadata.category}
                            </span>
                            <span className="absolute inset-x-0 bottom-0 z-10 flex min-h-[48%] flex-col justify-end p-6 text-[#fffaf1] sm:p-7">
                                <span className="block">
                                    <span
                                        lang={language}
                                        dir="auto"
                                        style={{
                                            viewTransitionName:
                                                transitioningBook === book.code
                                                    ? 'book-title'
                                                    : 'none',
                                        }}
                                        className="font-serif text-[clamp(1.75rem,12cqi,2.4rem)] leading-[1.02] font-black tracking-[-0.035em] decoration-[0.06em] underline-offset-[0.13em] group-hover:underline group-focus-visible:underline [&:lang(ar)]:block [&:lang(ar)]:leading-[1.4] [&:lang(ar)]:tracking-normal [&:lang(ar)]:text-right"
                                    >
                                        {book.name}
                                    </span>
                                </span>
                                <span
                                    style={{
                                        viewTransitionName:
                                            transitioningBook === book.code
                                                ? 'book-description'
                                                : 'none',
                                    }}
                                    className="mt-4 line-clamp-3 text-sm leading-relaxed text-white/78"
                                >
                                    {metadata.description}
                                </span>
                            </span>
                        </Link>
                    );
                })}
                {visibleCount === 0 && (
                    <div className="flex w-[calc(100%-3rem)] shrink-0 items-center justify-center rounded-[1.5rem] border border-dashed border-[#cfc3b4] bg-[var(--ob-panel)]/35 px-6 py-4 text-center text-stone-600 sm:w-[calc(100%-5rem)] lg:w-[calc(100%-7rem)]">
                        No books in this Testament match those filters.
                    </div>
                )}
            </div>
        </section>
    );
}

export default function Books({
    books,
    missingBooks,
    canonicalUrl,
    edition,
    availableEditions,
}: BooksProps) {
    const { resolvedAppearance } = useAppearance();
    const [query, setQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(
        null,
    );
    const [transitioningBook, setTransitioningBook] = useState<string | null>(
        () =>
            typeof window === 'undefined'
                ? null
                : window.sessionStorage.getItem('book-transition-code'),
    );
    const catalogue = useMemo(
        () =>
            [
                ...books,
                ...missingBooks.map((book) => ({ ...book, missing: true })),
            ].sort(
                (a, b) => (a.position ?? Infinity) - (b.position ?? Infinity),
            ),
        [books, missingBooks],
    );
    const categories = useMemo(
        () =>
            Array.from(
                new Set(
                    catalogue.map(
                        (book) => getCanonicalBookMetadata(book.code).category,
                    ),
                ),
            ),
        [catalogue],
    );
    const filteredBooks = useMemo(() => {
        const normalisedQuery = query.trim().toLocaleLowerCase();

        return catalogue.filter((book) => {
            const metadata = getCanonicalBookMetadata(book.code);
            const matchesName =
                !normalisedQuery ||
                book.name.toLocaleLowerCase().includes(normalisedQuery);
            const matchesCategory =
                !selectedCategory || metadata.category === selectedCategory;

            return matchesName && matchesCategory;
        });
    }, [catalogue, query, selectedCategory]);
    const oldTestament = filteredBooks.filter(
        (book) => book.testament === 'old',
    );
    const newTestament = filteredBooks.filter(
        (book) => book.testament === 'new',
    );
    const beginBookTransition = (bookCode: string) => {
        window.sessionStorage.removeItem('book-transition-return');
        window.sessionStorage.setItem('book-transition-code', bookCode);
        window.sessionStorage.setItem('books-scroll-y', String(window.scrollY));
        setTransitioningBook(bookCode);
    };
    const title = `Books of the Bible — ${edition.name}`;
    const description = `Browse every available book of the Bible in the ${edition.name} (${edition.abbreviation}), from Genesis to Revelation.`;
    const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'CollectionPage',
                '@id': `${canonicalUrl}#library`,
                url: canonicalUrl,
                name: title,
                description,
                inLanguage: edition.language,
                mainEntity: { '@id': `${canonicalUrl}#books` },
            },
            {
                '@type': 'ItemList',
                '@id': `${canonicalUrl}#books`,
                name: 'Books of the Bible',
                numberOfItems: books.length,
                itemListElement: books.map((book, index) => ({
                    '@type': 'ListItem',
                    position: index + 1,
                    name: book.name,
                    url: `${canonicalUrl}/${book.code}`,
                })),
            },
        ],
    };

    useLayoutEffect(() => {
        if (
            window.sessionStorage.getItem('book-transition-return') !== 'true'
        ) {
            return;
        }

        const savedScroll = Number(
            window.sessionStorage.getItem('books-scroll-y') ?? 0,
        );
        window.scrollTo({ top: savedScroll, behavior: 'auto' });
        window.requestAnimationFrame(() =>
            window.sessionStorage.removeItem('book-transition-return'),
        );
    }, []);

    return (
        <>
            <Head title={title}>
                <meta head-key="robots" name="robots" content="index,follow" />
                <meta
                    head-key="description"
                    name="description"
                    content={description}
                />
                <link
                    head-key="canonical"
                    rel="canonical"
                    href={canonicalUrl}
                />
                <meta head-key="og:type" property="og:type" content="website" />
                <meta
                    head-key="og:site_name"
                    property="og:site_name"
                    content="Open Bible"
                />
                <meta head-key="og:title" property="og:title" content={title} />
                <meta
                    head-key="og:description"
                    property="og:description"
                    content={description}
                />
                <meta
                    head-key="og:url"
                    property="og:url"
                    content={canonicalUrl}
                />
                <meta
                    head-key="twitter:card"
                    name="twitter:card"
                    content="summary"
                />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: serialiseStructuredData(structuredData),
                    }}
                />
            </Head>
            <SavedItemsPageShell active="read">
                <main className="min-h-[calc(100svh-5rem)] overflow-hidden bg-[var(--ob-page)] py-6 sm:py-12 text-[var(--ob-ink)] lg:min-h-svh lg:py-14">
                    <header className="px-6 sm:px-10 lg:px-14">
                        <Link
                            href="/translations"
                            className="mb-4 inline-block text-sm font-medium text-[var(--ob-muted)] underline decoration-current/40 underline-offset-4 hover:text-[var(--ob-ink)] focus-visible:outline-2 focus-visible:outline-offset-4"
                        >
                            About the translations
                        </Link>
                        {availableEditions.length > 1 && (
                            <CustomSelect
                                className="mb-5 w-full max-w-xs"
                                label="Library translation"
                                value={edition.slug}
                                options={availableEditions.map((item) => ({
                                    value: item.slug,
                                    label: `${item.name} (${item.abbreviation})`,
                                }))}
                                onChange={(translation) => {
                                    if (translation === edition.slug) return;

                                    router.get(
                                        canonicalUrl,
                                        { translation },
                                        {
                                            preserveState: true,
                                            onSuccess: () => {
                                                setQuery('');
                                                setSelectedCategory(null);
                                            },
                                        },
                                    );
                                }}
                                theme={resolvedAppearance}
                            />
                        )}
                        <p className="text-xs font-semibold tracking-[0.28em] uppercase">
                            Library
                        </p>
                        <h1 className="mt-2 font-serif text-6xl font-black tracking-[-0.045em] sm:text-7xl">
                            Books
                        </h1>
                        <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-600 sm:text-lg">
                            Move through the library one book at a time, from
                            ancient beginnings to the vision of all things made
                            new.
                        </p>

                        <div className="mt-5 max-w-4xl sm:mt-9">
                            <div className="relative max-w-xl">
                                <Search
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-1/2 left-5 size-5 -translate-y-1/2 text-stone-500"
                                />
                                <label
                                    htmlFor="book-search"
                                    className="sr-only"
                                >
                                    Search books by name
                                </label>
                                <input
                                    id="book-search"
                                    type="search"
                                    value={query}
                                    onChange={(event) =>
                                        setQuery(event.target.value)
                                    }
                                    placeholder="Search books…"
                                    className="h-14 w-full rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/80 pr-5 pl-13 text-base text-stone-900 shadow-sm outline-none transition placeholder:text-stone-500 focus:border-[#a95624] focus:ring-3 focus:ring-[#a95624]/15"
                                />
                            </div>

                            <CustomSelect
                                className="mt-3 max-w-xl sm:hidden"
                                label="Filter books by category"
                                value={selectedCategory ?? ''}
                                onChange={(value) =>
                                    setSelectedCategory(value || null)
                                }
                                options={[
                                    { value: '', label: 'All categories' },
                                    ...categories.map((category) => ({
                                        value: category,
                                        label: category,
                                    })),
                                ]}
                            />
                            <div
                                aria-label="Filter books by category"
                                className="mt-4 hidden flex-wrap gap-2 sm:flex"
                            >
                                <button
                                    type="button"
                                    onClick={() => setSelectedCategory(null)}
                                    aria-pressed={selectedCategory === null}
                                    className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-[#a95624]/45 focus-visible:outline-none ${
                                        selectedCategory === null
                                            ? 'border-[#9f5428] bg-[#9f5428] text-white'
                                            : 'border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/70 text-stone-700 hover:border-[#bd9b78] hover:bg-[var(--ob-panel)]'
                                    }`}
                                >
                                    All books
                                </button>
                                {categories.map((category) => (
                                    <button
                                        key={category}
                                        type="button"
                                        onClick={() =>
                                            setSelectedCategory((current) =>
                                                current === category
                                                    ? null
                                                    : category,
                                            )
                                        }
                                        aria-pressed={
                                            selectedCategory === category
                                        }
                                        className={`cursor-pointer rounded-full border px-4 py-2 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-[#a95624]/45 focus-visible:outline-none ${
                                            selectedCategory === category
                                                ? 'border-[#9f5428] bg-[#9f5428] text-white'
                                                : 'border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/70 text-stone-700 hover:border-[#bd9b78] hover:bg-[var(--ob-panel)]'
                                        }`}
                                    >
                                        {category}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </header>

                    <div className="mt-7 grid min-w-0 gap-10 sm:mt-14 sm:gap-20">
                        <BookShelf
                            key={`${edition.slug}-old`}
                            books={oldTestament}
                            availableCount={
                                books.filter((book) => book.testament === 'old')
                                    .length
                            }
                            missingCount={
                                missingBooks.filter(
                                    (book) => book.testament === 'old',
                                ).length
                            }
                            language={edition.language}
                            label="Old Testament"
                            description="Law, history, poetry, wisdom, and prophecy trace the long story of Israel and its hope."
                            transitioningBook={transitioningBook}
                            onTransitionStart={beginBookTransition}
                        />
                        <BookShelf
                            key={`${edition.slug}-new`}
                            books={newTestament}
                            availableCount={
                                books.filter((book) => book.testament === 'new')
                                    .length
                            }
                            missingCount={
                                missingBooks.filter(
                                    (book) => book.testament === 'new',
                                ).length
                            }
                            language={edition.language}
                            label="New Testament"
                            description="The life of Jesus, the birth of the church, and letters of faith culminate in a vision of renewal."
                            transitioningBook={transitioningBook}
                            onTransitionStart={beginBookTransition}
                        />
                    </div>
                </main>
            </SavedItemsPageShell>
        </>
    );
}
