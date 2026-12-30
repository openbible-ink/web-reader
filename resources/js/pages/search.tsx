import {
    isPrivateNoteSearch,
    removePrivateRecentSearches,
} from '@/lib/private-note-search';
import CustomSelect from '@/components/custom-select';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    BarChart3,
    BookOpen,
    List,
    Search as SearchIcon,
    Sparkles,
} from 'lucide-react';
import {
    type FormEvent,
    type KeyboardEvent,
    type ReactNode,
    useEffect,
    useRef,
    useState,
} from 'react';

type Edition = { slug: string; name: string; abbreviation: string };
type Book = {
    code: string;
    name: string;
    testament: 'old' | 'new';
    category: string;
};
type SearchScope = 'verse' | 'headings' | 'footnotes' | 'notes';
type FilterKind = 'in' | 'book' | 'testament' | 'category' | 'strong';
type SearchFilter = {
    kind: FilterKind;
    value: string;
    label: string;
    bookCode?: string;
};
type FilterOption = SearchFilter & { description: string };
type SearchResult = {
    id: number | string;
    kind?: 'verse' | 'section' | 'note';
    title?: string;
    bookCode: string;
    bookName: string;
    chapter: string;
    verse: string;
    verseStart?: string;
    verseEnd?: string;
    reference?: string;
    sectionTitle: string | null;
    footnoteText: string | null;
    matchedIn: SearchScope[];
    strongMatches?: string[];
    text: string;
    tags?: Array<{ id: string; name: string; slug: string }>;
    url: string;
};
type Pagination = {
    data: SearchResult[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    prev_page_url: string | null;
    next_page_url: string | null;
};
type Reference = { label: string; url: string };
type RecentSearch = { query: string; translation: string };
type DistributionItem = {
    code?: string;
    key?: string;
    name: string;
    testament?: 'old' | 'new';
    category?: string;
    count: number;
    wordCount: number;
};
type Distribution = {
    books: DistributionItem[];
    testaments: DistributionItem[];
    total: number;
};

function withSearchReturn(url: string): string {
    const [path, hash = ''] = url.split('#', 2);
    const separator = path.includes('?') ? '&' : '?';

    return `${path}${separator}from_search=1${hash ? `#${hash}` : ''}`;
}

function DistributionChart({ distribution }: { distribution: Distribution }) {
    const [groupBy, setGroupBy] = useState<'books' | 'testaments'>('books');
    const [category, setCategory] = useState('all');
    const [hideEmptyBooks, setHideEmptyBooks] = useState(false);
    const [normaliseByLength, setNormaliseByLength] = useState(false);
    const bookCategories = Array.from(
        new Set(
            distribution.books
                .map((item) => item.category)
                .filter((value): value is string => Boolean(value)),
        ),
    );
    const categoryBooks = distribution.books.filter(
        (item) => category === 'all' || item.category === category,
    );
    const hasEmptyBooks = categoryBooks.some((item) => item.count === 0);
    const items =
        groupBy === 'books'
            ? categoryBooks.filter((item) => !hideEmptyBooks || item.count > 0)
            : distribution.testaments;
    const normalisationItems =
        groupBy === 'books' ? categoryBooks : distribution.testaments;
    const normalisationCount = normalisationItems.reduce(
        (total, item) => total + item.count,
        0,
    );
    const normalisationWords = normalisationItems.reduce(
        (total, item) => total + item.wordCount,
        0,
    );
    const averageFrequency =
        normalisationWords > 0 ? normalisationCount / normalisationWords : 0;
    const relativeDensity = (item: DistributionItem) =>
        averageFrequency > 0 && item.wordCount > 0
            ? item.count / item.wordCount / averageFrequency
            : 0;
    const metric = (item: DistributionItem) =>
        normaliseByLength ? relativeDensity(item) : item.count;
    const maximum = Math.max(...items.map(metric), 1);
    const displayedTotal = items.reduce((total, item) => total + item.count, 0);

    useEffect(() => {
        if (!hasEmptyBooks) setHideEmptyBooks(false);
    }, [hasEmptyBooks]);

    return (
        <section
            className="mt-5 overflow-hidden rounded-3xl border border-[var(--ob-border-strong)] bg-[var(--ob-panel)] shadow-[0_18px_55px_-40px_rgba(48,37,25,0.7)]"
            aria-labelledby="distribution-heading"
        >
            <div className="border-b border-[var(--ob-border)] px-6 py-5 sm:px-8">
                <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-start sm:justify-between sm:gap-5">
                    <div className="max-w-xl min-w-0 flex-1">
                        <p className="text-[0.68rem] font-semibold tracking-[0.18em] text-[#8a7968] uppercase dark:text-stone-400">
                            Search distribution
                        </p>
                        <h3
                            id="distribution-heading"
                            className="mt-1 font-serif text-2xl font-bold"
                        >
                            {normaliseByLength
                                ? 'Relative density across scripture'
                                : 'Occurrences across scripture'}
                        </h3>
                        <p className="mt-1 font-serif text-sm text-[var(--ob-muted)]">
                            {normaliseByLength ? (
                                <>
                                    Relative frequency after correcting for
                                    length. 1× is average for the displayed{' '}
                                    {groupBy === 'books' ? 'books' : 'corpus'}.
                                </>
                            ) : (
                                <>
                                    {displayedTotal.toLocaleString()} total{' '}
                                    {displayedTotal === 1
                                        ? 'instance'
                                        : 'instances'}{' '}
                                    {groupBy === 'books' && category !== 'all'
                                        ? `across ${category.toLowerCase()} books`
                                        : 'in the selected search scope'}
                                    .
                                </>
                            )}
                        </p>
                    </div>
                    <div
                        role="tablist"
                        aria-label="Group distribution by"
                        className="order-first flex w-full rounded-full bg-[var(--ob-soft)] p-1 sm:order-none sm:w-auto"
                    >
                        {(['books', 'testaments'] as const).map((value) => (
                            <button
                                key={value}
                                type="button"
                                role="tab"
                                aria-selected={groupBy === value}
                                onClick={() => setGroupBy(value)}
                                className={`flex-1 cursor-pointer rounded-full px-4 py-2 font-serif text-sm transition focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none ${groupBy === value ? 'bg-[var(--ob-panel)] font-semibold text-[var(--ob-ink)] shadow-sm' : 'text-[var(--ob-muted)] hover:text-[var(--ob-ink)]'}`}
                            >
                                {value === 'books' ? 'Book' : 'Testament'}
                            </button>
                        ))}
                    </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-4">
                    {groupBy === 'books' && (
                        <div className="min-w-44 flex-1">
                            <CustomSelect
                                value={category}
                                options={[
                                    { value: 'all', label: 'All categories' },
                                    ...bookCategories.map((value) => ({
                                        value,
                                        label: value,
                                    })),
                                ]}
                                onChange={setCategory}
                                label="Book category"
                                variant="inline"
                                triggerClassName="w-full bg-[var(--ob-panel)]"
                            />
                        </div>
                    )}
                    <button
                        type="button"
                        aria-pressed={normaliseByLength}
                        onClick={() =>
                            setNormaliseByLength((current) => !current)
                        }
                        className={`cursor-pointer rounded-full border px-4 py-2 font-serif text-sm transition focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:ring-offset-2 focus-visible:outline-none ${normaliseByLength ? 'border-[#8ca8b8] bg-[#e4eef3] font-semibold text-[#315b73] dark:border-[#547a90] dark:bg-[#294756] dark:text-[#dceff9]' : 'border-[#d2c4b4] bg-[var(--ob-panel)] text-[#6f6255] hover:border-[#b9a38c] hover:text-[var(--ob-ink)] dark:border-stone-600 dark:text-stone-200 dark:hover:border-[#b9906c] dark:hover:text-stone-50'}`}
                    >
                        {normaliseByLength
                            ? 'Show raw counts'
                            : 'Normalise by book length'}
                    </button>
                    {groupBy === 'books' && (
                        <button
                            type="button"
                            disabled={!hasEmptyBooks}
                            aria-pressed={hideEmptyBooks}
                            onClick={() =>
                                setHideEmptyBooks((current) => !current)
                            }
                            className="cursor-pointer font-serif text-sm text-[#8f542c] underline decoration-[#caa27f] underline-offset-4 transition hover:text-[#643719] focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:text-[#9d948a] disabled:no-underline disabled:opacity-55 dark:text-[#e3a06f] dark:decoration-[#a66f49] dark:hover:text-[#f2c09a] dark:disabled:text-stone-500"
                        >
                            {hideEmptyBooks
                                ? 'Show empty books'
                                : 'Remove empty books'}
                        </button>
                    )}
                </div>
            </div>
            <div role="tabpanel" className="space-y-2 px-6 py-6 sm:px-8">
                {items.map((item, index) => {
                    const value = metric(item);
                    const width =
                        value === 0
                            ? 0
                            : Math.max((value / maximum) * 100, 1.5);
                    const valueLabel = normaliseByLength
                        ? `${value.toLocaleString(undefined, { maximumFractionDigits: 2 })} times the displayed average`
                        : `${item.count} ${item.count === 1 ? 'instance' : 'instances'}`;
                    return (
                        <div
                            key={`${groupBy}-${category}-${hideEmptyBooks}-${normaliseByLength}-${item.code ?? item.key}`}
                            className="grid grid-cols-[minmax(7rem,10rem)_minmax(0,1fr)_3.5rem] items-center gap-3"
                            aria-label={`${item.name}: ${valueLabel}`}
                        >
                            <span
                                className="truncate font-serif text-sm text-[#403830] dark:text-stone-200"
                                title={item.name}
                            >
                                {item.name}
                            </span>
                            <span className="relative h-7 overflow-hidden rounded-md bg-[var(--ob-soft)]">
                                <span
                                    className="distribution-bar-enter absolute inset-y-0 left-0 rounded-md bg-[linear-gradient(90deg,#79aeca,#356f91)]"
                                    style={{
                                        width: `${width}%`,
                                        animationDelay: `${Math.min(index * 22, 440)}ms`,
                                    }}
                                />
                            </span>
                            <span className="text-right font-mono text-xs font-semibold text-[#715f50] dark:text-stone-300">
                                {value.toLocaleString(undefined, {
                                    maximumFractionDigits: 2,
                                })}
                                {normaliseByLength ? '×' : ''}
                            </span>
                        </div>
                    );
                })}
            </div>
        </section>
    );
}

function SearchResultsSkeleton() {
    return (
        <div
            role="status"
            aria-label="Searching scripture"
            className="mt-5 motion-safe:animate-pulse"
        >
            <span className="sr-only">Searching scripture…</span>
            <div className="mb-5 flex items-end justify-between gap-6 px-1">
                <div className="space-y-2">
                    <div className="h-3 w-32 rounded-full bg-[var(--ob-border-strong)]/55" />
                    <div className="h-8 w-44 rounded-full bg-[var(--ob-border-strong)]/45" />
                </div>
                <div className="h-12 w-48 rounded-2xl bg-[var(--ob-border-strong)]/35" />
            </div>
            <div className="grid gap-4 md:grid-cols-2">
                {Array.from({ length: 6 }, (_, index) => (
                    <div
                        key={index}
                        className="flex min-h-48 flex-col rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-panel)] p-6 shadow-[0_10px_35px_-28px_rgba(41,34,25,0.7)]"
                    >
                        <div className="flex items-start justify-between gap-5">
                            <div className="space-y-2">
                                <div className="h-5 w-36 rounded-full bg-[var(--ob-border-strong)]/35" />
                                <div className="h-2.5 w-24 rounded-full bg-[var(--ob-border-strong)]/25" />
                            </div>
                            <div className="h-6 w-11 rounded-full bg-[var(--ob-border-strong)]/25" />
                        </div>
                        <div className="mt-6 space-y-3">
                            <div className="h-3.5 w-full rounded-full bg-[var(--ob-border-strong)]/30" />
                            <div className="h-3.5 w-[92%] rounded-full bg-[var(--ob-border-strong)]/30" />
                            <div className="h-3.5 w-[68%] rounded-full bg-[var(--ob-border-strong)]/30" />
                        </div>
                        <div className="mt-auto h-3 w-28 rounded-full bg-[#b8865e]/25" />
                    </div>
                ))}
            </div>
        </div>
    );
}

const scopeOptions: Array<{
    value: SearchScope;
    label: string;
    description: string;
}> = [
    {
        value: 'verse',
        label: 'Verse text',
        description: 'Search the biblical text',
    },
    {
        value: 'headings',
        label: 'Section headings',
        description: 'Search translation-specific headings',
    },
    {
        value: 'footnotes',
        label: 'Footnotes',
        description: 'Search translator and textual notes',
    },
    {
        value: 'notes',
        label: 'My notes',
        description: 'Search your private note titles, text and tags',
    },
];

function Highlighted({
    text,
    query,
    regex = false,
    explicitTerms = [],
}: {
    text: string;
    query: string;
    regex?: boolean;
    explicitTerms?: string[];
}) {
    if (regex && query.startsWith('/') && query.endsWith('/')) {
        const source = query.slice(1, -1);
        try {
            const wordAnchored =
                source.startsWith('^') &&
                source.endsWith('$') &&
                !/\s/u.test(source);
            const expression = new RegExp(
                wordAnchored ? source.slice(1, -1) : source,
                'giu',
            );
            const matcher = wordAnchored
                ? new RegExp(`\\b(?:${expression.source})\\b`, 'giu')
                : expression;
            const matches = [...text.matchAll(matcher)].filter(
                (match) => match[0].length > 0,
            );
            if (!matches.length) return text;

            const parts: ReactNode[] = [];
            let cursor = 0;
            matches.forEach((match, index) => {
                const start = match.index ?? 0;
                if (start > cursor)
                    parts.push(
                        <span key={`text-${index}`}>
                            {text.slice(cursor, start)}
                        </span>,
                    );
                parts.push(
                    <mark
                        key={`match-${start}-${index}`}
                        className="rounded-sm bg-[#eacb91]/55 px-0.5 text-inherit dark:bg-[#8b642f] dark:text-[#fff7e7]"
                    >
                        {match[0]}
                    </mark>,
                );
                cursor = start + match[0].length;
            });
            if (cursor < text.length)
                parts.push(<span key="text-end">{text.slice(cursor)}</span>);

            return parts;
        } catch {
            return text;
        }
    }

    const terms = [
        ...explicitTerms,
        ...[...query.trim().matchAll(/["“]([^"”]+)["”]|([^\s]+)/gu)].map(
            (match) => (match[1] || match[2] || '').trim(),
        ),
    ].filter((term) => term.length > 0);
    if (!terms.length) return text;
    const expression = new RegExp(
        `(${terms.map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`,
        'gi',
    );
    return text.split(expression).map((part, index) =>
        terms.some((term) => term.toLowerCase() === part.toLowerCase()) ? (
            <mark
                key={`${part}-${index}`}
                className="rounded-sm bg-[#eacb91]/55 px-0.5 text-inherit dark:bg-[#8b642f] dark:text-[#fff7e7]"
            >
                {part}
            </mark>
        ) : (
            <span key={`${part}-${index}`}>{part}</span>
        ),
    );
}

export default function Search({
    query,
    searchText,
    searchFilters,
    isRegex,
    regexError,
    edition,
    editions,
    books,
    categories,
    selectedBook,
    reference,
    results,
    distribution,
    indexReady,
}: {
    query: string;
    edition: Edition;
    editions: Edition[];
    books: Book[];
    selectedBook: string;
    categories: string[];
    searchText: string;
    searchScopes: SearchScope[];
    searchFilters: SearchFilter[];
    isRegex: boolean;
    regexError: string | null;
    reference: Reference | null;
    results: Pagination | null;
    distribution: Distribution | null;
    indexReady: boolean;
}) {
    const [search, setSearch] = useState(searchText);
    const [activeFilters, setActiveFilters] =
        useState<SearchFilter[]>(searchFilters);
    const [translation, setTranslation] = useState(edition.slug);
    const [book, setBook] = useState(selectedBook);
    const [filterMenuOpen, setFilterMenuOpen] = useState(false);
    const [activeFilterIndex, setActiveFilterIndex] = useState(0);
    const [resultsToolbarStuck, setResultsToolbarStuck] = useState(false);
    const [resultsView, setResultsView] = useState<'results' | 'distribution'>(
        'results',
    );
    const [searching, setSearching] = useState(false);
    const [scrollToResults, setScrollToResults] = useState(false);
    const [resultsAnimationKey, setResultsAnimationKey] = useState(0);
    const [recentSearches, setRecentSearches] = useState<RecentSearch[]>(() => {
        if (typeof window === 'undefined') return [];

        return removePrivateRecentSearches();
    });
    const searchInputRef = useRef<HTMLInputElement>(null);
    const resultsToolbarSentinelRef = useRef<HTMLDivElement>(null);
    const resultsAnchorRef = useRef<HTMLElement>(null);

    useEffect(() => setResultsView('results'), [searchText, edition.slug]);

    useEffect(() => {
        if (!query || regexError || isPrivateNoteSearch(query)) return;

        setRecentSearches((current) => {
            const next = [
                { query, translation: edition.slug },
                ...current.filter(
                    (item) =>
                        item.query !== query ||
                        item.translation !== edition.slug,
                ),
            ].slice(0, 3);

            window.localStorage.setItem(
                'open-bible:recent-searches',
                JSON.stringify(next),
            );

            return next;
        });
    }, [edition.slug, query, regexError]);

    useEffect(() => {
        if (!scrollToResults || searching) return;
        const frame = window.requestAnimationFrame(() => {
            resultsAnchorRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start',
            });
            setScrollToResults(false);
        });
        return () => window.cancelAnimationFrame(frame);
    }, [scrollToResults, searching, resultsAnimationKey]);

    useEffect(() => {
        const sentinel = resultsToolbarSentinelRef.current;
        if (!sentinel || searching) {
            setResultsToolbarStuck(false);
            return;
        }

        const toolbar = sentinel.nextElementSibling;
        if (!toolbar) return;

        let observer: IntersectionObserver;
        const observe = () => {
            observer?.disconnect();
            const offset =
                Number.parseFloat(window.getComputedStyle(toolbar).top) || 0;
            observer = new IntersectionObserver(
                ([entry]) => {
                    setResultsToolbarStuck(
                        entry.boundingClientRect.top < offset,
                    );
                },
                { rootMargin: `-${offset + 1}px 0px 0px` },
            );
            observer.observe(sentinel);
        };
        observe();
        window.addEventListener('resize', observe);
        return () => {
            observer.disconnect();
            window.removeEventListener('resize', observe);
        };
    }, [searching, resultsAnimationKey, results]);

    const allFilterOptions: FilterOption[] = [
        ...scopeOptions.map((option) => ({ kind: 'in' as const, ...option })),
        ...books.map((item) => ({
            kind: 'book' as const,
            value: item.name
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, ''),
            label: item.name,
            bookCode: item.code,
            description: `Search only ${item.name}`,
        })),
        {
            kind: 'testament',
            value: 'old',
            label: 'Old Testament',
            description: 'Search the Old Testament',
        },
        {
            kind: 'testament',
            value: 'new',
            label: 'New Testament',
            description: 'Search the New Testament',
        },
        ...categories.map((category) => ({
            kind: 'category' as const,
            value: category
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, ''),
            label: category,
            description: `Search ${category.toLowerCase()} books`,
        })),
    ];
    const filterMatch = search.match(
        /(?:^|\s)(in|book|testament|category|strong):([^\s]*)$/i,
    );
    const filterKind = filterMatch?.[1].toLowerCase() as FilterKind | undefined;
    const filterFragment = filterMatch?.[2].toLowerCase();
    const strongFilterOption: FilterOption | undefined =
        filterKind === 'strong' &&
        filterFragment !== undefined &&
        /^[gh]\d{1,5}$/i.test(filterFragment)
            ? {
                  kind: 'strong',
                  value: filterFragment.toUpperCase(),
                  label: filterFragment.toUpperCase(),
                  description: `Find verses tagged ${filterFragment.toUpperCase()}`,
              }
            : undefined;
    const visibleFilterOptions =
        filterKind === 'strong'
            ? strongFilterOption
                ? [strongFilterOption]
                : []
            : allFilterOptions.filter(
                  (option) =>
                      option.kind === filterKind &&
                      (filterFragment === undefined ||
                          option.value.startsWith(filterFragment) ||
                          option.label
                              .toLowerCase()
                              .startsWith(filterFragment)),
              );
    const optionFromToken = (
        kind: FilterKind,
        rawValue: string,
    ): FilterOption | undefined => {
        const value = rawValue.toLowerCase();
        if (kind === 'strong') {
            return /^[gh]\d{1,5}$/i.test(value)
                ? {
                      kind,
                      value: value.toUpperCase(),
                      label: value.toUpperCase(),
                      description: `Find verses tagged ${value.toUpperCase()}`,
                  }
                : undefined;
        }
        if (kind === 'in') {
            const canonical = ['heading', 'section', 'sections'].includes(value)
                ? 'headings'
                : value === 'footnote'
                  ? 'footnotes'
                  : value === 'note'
                    ? 'notes'
                    : ['verse-text', 'versetext'].includes(value)
                      ? 'verse'
                      : value;
            return allFilterOptions.find(
                (option) => option.kind === kind && option.value === canonical,
            );
        }
        if (kind === 'testament') {
            const canonical =
                value === 'ot' ? 'old' : value === 'nt' ? 'new' : value;
            return allFilterOptions.find(
                (option) => option.kind === kind && option.value === canonical,
            );
        }
        if (kind === 'book') {
            const aliases: Record<string, string> = {
                jn: 'JHN',
                jhn: 'JHN',
                mt: 'MAT',
                matt: 'MAT',
                mk: 'MRK',
                lk: 'LUK',
                ps: 'PSA',
                rev: 'REV',
                '1cor': '1CO',
                '2cor': '2CO',
                '1pet': '1PE',
                '2pet': '2PE',
            };
            const code = aliases[value] ?? value.toUpperCase();
            return allFilterOptions.find(
                (option) =>
                    option.kind === kind &&
                    (option.value === value || option.bookCode === code),
            );
        }
        return allFilterOptions.find(
            (option) => option.kind === kind && option.value === value,
        );
    };

    const chooseFilter = (filter: SearchFilter) => {
        const match = search.match(
            /(?:^|\s)(?:in|book|testament|category|strong):[^\s]*$/i,
        );
        const prefix = match
            ? search.slice(0, match.index).trimEnd()
            : search.trimEnd();
        setSearch(filter.kind === 'strong' ? '' : prefix);
        setActiveFilters((current) => [
            ...current.filter(
                (item) =>
                    item.kind !== filter.kind &&
                    (filter.kind !== 'strong' || item.kind !== 'in'),
            ),
            filter,
        ]);
        if (filter.kind === 'book') setBook(filter.bookCode ?? '');
        setFilterMenuOpen(false);
        setActiveFilterIndex(0);
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
    };

    const handleSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (
            event.key === 'Backspace' &&
            search === '' &&
            !filterMenuOpen &&
            activeFilters.length > 0
        ) {
            event.preventDefault();
            setActiveFilters((current) => current.slice(0, -1));
            return;
        }
        if (!filterMenuOpen || visibleFilterOptions.length === 0) return;
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            const direction = event.key === 'ArrowDown' ? 1 : -1;
            setActiveFilterIndex(
                (current) =>
                    (current + direction + visibleFilterOptions.length) %
                    visibleFilterOptions.length,
            );
        } else if (event.key === 'Enter') {
            event.preventDefault();
            chooseFilter(
                visibleFilterOptions[activeFilterIndex] ??
                    visibleFilterOptions[0],
            );
        } else if (event.key === 'Escape') {
            event.preventDefault();
            setFilterMenuOpen(false);
        }
    };

    const visit = (
        nextTranslation = translation,
        nextBook = book,
        nextFilters = activeFilters,
    ) => {
        const filtered = nextFilters.filter(
            (filter) =>
                filter.kind !== 'book' ||
                (nextBook !== '' && filter.bookCode === nextBook),
        );
        const tokens = filtered.map(
            (filter) => `${filter.kind}:${filter.value}`,
        );
        const scopedQuery = [...tokens, search.trim()]
            .filter(Boolean)
            .join(' ');
        router.visit(
            isPrivateNoteSearch(scopedQuery) ? '/search/query' : '/search',
            {
                method: isPrivateNoteSearch(scopedQuery) ? 'post' : 'get',
                data: { q: scopedQuery, translation: nextTranslation },
                preserveState: true,
                replace: true,
                onStart: () => setSearching(true),
                onSuccess: () => {
                    setResultsAnimationKey((current) => current + 1);
                    setScrollToResults(true);
                },
                onFinish: () => setSearching(false),
            },
        );
    };
    const submit = (event: FormEvent) => {
        event.preventDefault();
        visit();
    };
    const queryWithoutBook = [
        ...activeFilters
            .filter((filter) => filter.kind !== 'book')
            .map((filter) => `${filter.kind}:${filter.value}`),
        search.trim(),
    ]
        .filter(Boolean)
        .join(' ');

    const privateSearch = isPrivateNoteSearch(query);
    const paginationData = (page: number) =>
        privateSearch
            ? { q: query, translation: edition.slug, page }
            : undefined;

    return (
        <SavedItemsPageShell active="search">
            <Head
                title={query && !privateSearch ? `Search: ${query}` : 'Search'}
            />
            <main className="min-h-svh px-5 py-10 sm:px-8 lg:px-12 lg:py-14">
                <div className="mx-auto max-w-6xl">
                    <header className="relative overflow-visible rounded-[2rem] border border-[var(--ob-border)] bg-[var(--ob-panel)] px-6 py-10 shadow-[0_24px_70px_-50px_rgba(45,34,22,0.55)] sm:px-10 lg:px-14">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-[inherit] bg-[radial-gradient(circle_at_84%_22%,rgba(191,113,52,0.18),transparent_38%),linear-gradient(112deg,transparent_22%,rgba(87,102,76,0.11)_100%)]"
                        />
                        <div className="relative max-w-3xl">
                            <p className="text-xs font-semibold tracking-[0.28em] text-[#9a672d] uppercase">
                                Explore scripture
                            </p>
                            <h1 className="mt-3 font-serif text-5xl font-black tracking-[-0.035em] sm:text-6xl">
                                Search the Bible
                            </h1>
                            <p className="mt-3 max-w-2xl font-serif text-base leading-7 text-[var(--ob-muted)]">
                                Search verse text, section headings and
                                footnotes, or enter a reference such as John
                                3:16.
                            </p>
                        </div>
                        <form
                            onSubmit={submit}
                            role="search"
                            className="relative mt-8"
                        >
                            {(activeFilters.length > 0 || isRegex) && (
                                <div
                                    aria-label="Active search filters"
                                    className="mb-3 flex flex-wrap items-center gap-2 px-1"
                                >
                                    <span className="mr-1 text-[0.65rem] font-semibold tracking-[0.16em] text-[#827568] uppercase">
                                        Filters
                                    </span>
                                    {isRegex && (
                                        <span className="rounded-md border border-[#c9b9a5] bg-[#e9dfd2] px-2 py-1.5 font-mono text-sm text-[#6d4b34] shadow-sm">
                                            regex
                                        </span>
                                    )}
                                    {activeFilters.map((filter) => (
                                        <span
                                            key={`${filter.kind}:${filter.value}`}
                                            className="inline-flex shrink-0 items-center overflow-hidden rounded-md border border-[#d7d7d4] bg-[#eeeeeb] text-[#4d4d48] shadow-sm"
                                        >
                                            <code className="px-2 py-1.5 font-mono text-sm">
                                                {filter.kind}:{filter.label}
                                            </code>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setActiveFilters(
                                                        (current) =>
                                                            current.filter(
                                                                (item) =>
                                                                    item.kind !==
                                                                        filter.kind ||
                                                                    item.value !==
                                                                        filter.value,
                                                            ),
                                                    );
                                                    if (filter.kind === 'book')
                                                        setBook('');
                                                }}
                                                className="cursor-pointer border-l border-[#d2d2cf] px-1.5 py-1.5 font-sans text-sm text-[#777771] transition hover:bg-[#dfdfdb] hover:text-[#33332f] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#a95624]"
                                                aria-label={`Remove ${filter.kind}:${filter.label} filter`}
                                            >
                                                ×
                                            </button>
                                        </span>
                                    ))}
                                </div>
                            )}
                            <div className="relative">
                                <label className="flex min-h-16 items-center gap-4 rounded-2xl border border-[#cfc3b3] bg-[var(--ob-panel)]/90 px-5 shadow-[0_10px_34px_rgba(49,38,25,0.09)] focus-within:ring-2 focus-within:ring-[#a95624]/30">
                                    <SearchIcon
                                        className="size-6 shrink-0 stroke-[1.6] text-[#a95624]"
                                        aria-hidden="true"
                                    />
                                    <span className="sr-only">
                                        Search scripture
                                    </span>
                                    <input
                                        ref={searchInputRef}
                                        type="search"
                                        role="combobox"
                                        name="q"
                                        value={search}
                                        onChange={(event) => {
                                            const value = event.target.value;
                                            const completedTokens = [
                                                ...value.matchAll(
                                                    /(?:^|\s)(in|book|testament|category|strong):([^\s]+)(?=\s)/gi,
                                                ),
                                            ]
                                                .map((match) => ({
                                                    match: match[0],
                                                    option: optionFromToken(
                                                        match[1].toLowerCase() as FilterKind,
                                                        match[2],
                                                    ),
                                                }))
                                                .filter(
                                                    (
                                                        item,
                                                    ): item is {
                                                        match: string;
                                                        option: FilterOption;
                                                    } =>
                                                        item.option !==
                                                        undefined,
                                                );
                                            const completed =
                                                completedTokens.map(
                                                    (item) => item.option,
                                                );
                                            const completedStrong =
                                                completed.some(
                                                    (option) =>
                                                        option.kind ===
                                                        'strong',
                                                );
                                            const remainingText =
                                                completedStrong
                                                    ? ''
                                                    : completedTokens
                                                          .reduce(
                                                              (text, item) =>
                                                                  text.replace(
                                                                      item.match,
                                                                      ' ',
                                                                  ),
                                                              value,
                                                          )
                                                          .replace(/\s+/g, ' ')
                                                          .trimStart();
                                            setSearch(remainingText);
                                            if (completed.length > 0)
                                                setActiveFilters((current) => [
                                                    ...current.filter(
                                                        (item) =>
                                                            !completedStrong ||
                                                            (item.kind !==
                                                                'strong' &&
                                                                item.kind !==
                                                                    'in'),
                                                    ),
                                                    ...completed.filter(
                                                        (option) =>
                                                            !current.some(
                                                                (item) =>
                                                                    item.kind ===
                                                                        option.kind &&
                                                                    item.value ===
                                                                        option.value,
                                                            ),
                                                    ),
                                                ]);
                                            if (
                                                !completedStrong &&
                                                value.trim() !== '' &&
                                                !/(?:^|\s)strong:[^\s]*$/i.test(
                                                    value,
                                                )
                                            )
                                                setActiveFilters((current) =>
                                                    current.filter(
                                                        (item) =>
                                                            item.kind !==
                                                            'strong',
                                                    ),
                                                );
                                            setFilterMenuOpen(
                                                completed.length === 0 &&
                                                    /(?:^|\s)(?:in|book|testament|category|strong):[^\s]*$/i.test(
                                                        value,
                                                    ),
                                            );
                                            setActiveFilterIndex(0);
                                        }}
                                        onKeyDown={handleSearchKeyDown}
                                        onFocus={() =>
                                            setFilterMenuOpen(
                                                /(?:^|\s)(?:in|book|testament|category|strong):[^\s]*$/i.test(
                                                    search,
                                                ),
                                            )
                                        }
                                        onBlur={() =>
                                            window.setTimeout(
                                                () => setFilterMenuOpen(false),
                                                120,
                                            )
                                        }
                                        placeholder="Try “light of the world” or “John 3:16”"
                                        className="min-w-0 flex-1 bg-transparent font-serif text-lg outline-none placeholder:text-[#948b80]"
                                        aria-autocomplete="list"
                                        aria-expanded={filterMenuOpen}
                                        aria-controls="search-filter-options"
                                        autoFocus
                                    />
                                    <button
                                        type="submit"
                                        className="hidden cursor-pointer items-center gap-2 rounded-full bg-[#282821] px-5 py-2.5 font-serif text-sm font-semibold text-white transition hover:bg-[#464238] focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:ring-offset-2 focus-visible:outline-none sm:inline-flex"
                                    >
                                        Search <ArrowRight className="size-4" />
                                    </button>
                                </label>
                                {filterMenuOpen &&
                                    visibleFilterOptions.length > 0 && (
                                        <div
                                            id="search-filter-options"
                                            role="listbox"
                                            aria-label="Filter scripture search"
                                            className="absolute top-[calc(100%+0.5rem)] right-0 left-0 z-50 max-h-80 overflow-y-auto rounded-2xl border border-[#d8ccbd] bg-[var(--ob-panel)] p-2 font-sans shadow-[0_20px_55px_rgba(48,38,27,0.18)] sm:right-auto sm:left-12 sm:w-[25rem]"
                                        >
                                            <p className="px-3 pt-2 pb-1 text-[0.65rem] font-semibold tracking-[0.18em] text-[#8a7968] uppercase">
                                                {filterKind === 'book'
                                                    ? 'Choose a book'
                                                    : filterKind === 'testament'
                                                      ? 'Choose a testament'
                                                      : filterKind ===
                                                          'category'
                                                        ? 'Choose a category'
                                                        : 'Search within'}
                                            </p>
                                            {visibleFilterOptions.map(
                                                (option, index) => (
                                                    <button
                                                        key={`${option.kind}:${option.value}`}
                                                        type="button"
                                                        role="option"
                                                        aria-selected={
                                                            index ===
                                                            activeFilterIndex
                                                        }
                                                        onMouseDown={(event) =>
                                                            event.preventDefault()
                                                        }
                                                        onClick={() =>
                                                            chooseFilter(option)
                                                        }
                                                        onMouseEnter={() =>
                                                            setActiveFilterIndex(
                                                                index,
                                                            )
                                                        }
                                                        className={`flex w-full cursor-pointer items-center justify-between gap-5 rounded-xl px-3 py-3 text-left transition ${index === activeFilterIndex ? 'bg-[var(--ob-soft)] text-[#7f4724]' : 'hover:bg-[#f8f2e9]'}`}
                                                    >
                                                        <span>
                                                            <span className="block font-serif font-semibold">
                                                                {option.label}
                                                            </span>
                                                            <span className="mt-0.5 block text-xs text-[#7a7167]">
                                                                {
                                                                    option.description
                                                                }
                                                            </span>
                                                        </span>
                                                        <code className="rounded-md bg-[var(--ob-panel)]/75 px-2 py-1 text-xs text-[#8c5a36]">
                                                            {option.kind}:
                                                            {option.value}
                                                        </code>
                                                    </button>
                                                ),
                                            )}
                                        </div>
                                    )}
                            </div>
                            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
                                <CustomSelect
                                    value={translation}
                                    options={editions.map((item) => ({
                                        value: item.slug,
                                        label: `${item.name} (${item.abbreviation})`,
                                    }))}
                                    onChange={(value) => {
                                        const nextFilters =
                                            activeFilters.filter(
                                                (filter) =>
                                                    filter.kind !== 'book',
                                            );
                                        setTranslation(value);
                                        setBook('');
                                        setActiveFilters(nextFilters);
                                        visit(value, '', nextFilters);
                                    }}
                                    label="Translation"
                                    variant="inline"
                                    triggerClassName="bg-[var(--ob-panel)]/70"
                                />
                                <CustomSelect
                                    value={book}
                                    options={[
                                        { value: '', label: 'All books' },
                                        ...books.map((item) => ({
                                            value: item.code,
                                            label: item.name,
                                        })),
                                    ]}
                                    onChange={(value) => {
                                        const chosen = books.find(
                                            (item) => item.code === value,
                                        );
                                        const nextFilters = [
                                            ...activeFilters.filter(
                                                (filter) =>
                                                    filter.kind !== 'book',
                                            ),
                                            ...(chosen
                                                ? [
                                                      {
                                                          kind: 'book' as const,
                                                          value: chosen.name
                                                              .toLowerCase()
                                                              .replace(
                                                                  /[^a-z0-9]+/g,
                                                                  '-',
                                                              )
                                                              .replace(
                                                                  /^-|-$/g,
                                                                  '',
                                                              ),
                                                          label: chosen.name,
                                                          bookCode: chosen.code,
                                                      },
                                                  ]
                                                : []),
                                        ];
                                        setBook(value);
                                        setActiveFilters(nextFilters);
                                        visit(translation, value, nextFilters);
                                    }}
                                    label="Book"
                                    variant="inline"
                                    triggerClassName="bg-[var(--ob-panel)]/70"
                                />
                            </div>
                        </form>
                    </header>

                    <section
                        ref={resultsAnchorRef}
                        className={`mt-8 scroll-mt-24 lg:scroll-mt-4 ${distribution && results ? 'pb-16 sm:pb-0' : ''}`}
                        aria-live="polite"
                    >
                        {searching && <SearchResultsSkeleton />}
                        {regexError && (
                            <div
                                role="alert"
                                className="mb-5 rounded-2xl border border-[#d8b8a8] bg-[#fff4ed] px-5 py-4 font-serif text-[#7f3f27]"
                            >
                                <strong className="font-semibold">
                                    Regex error:
                                </strong>{' '}
                                {regexError}
                            </div>
                        )}
                        {!indexReady && (
                            <div className="rounded-2xl border border-[#d8c8b3] bg-[#fff8eb] p-6 font-serif text-[#665744]">
                                This translation is being prepared for search.
                                Try another translation for now.
                            </div>
                        )}
                        {!searching && indexReady && reference && (
                            <Link
                                href={reference.url}
                                className="group flex items-center gap-5 rounded-2xl border border-[#d9cdbd] bg-[var(--ob-panel)] p-6 shadow-sm transition hover:border-[#b98555] hover:shadow-md focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none"
                            >
                                <span className="grid size-12 shrink-0 place-items-center rounded-full bg-[#eee1cd] text-[#9a572a]">
                                    <BookOpen className="size-6 stroke-[1.5]" />
                                </span>
                                <span className="min-w-0 flex-1">
                                    <span className="block text-[0.68rem] font-semibold tracking-[0.2em] text-[#8a7968] uppercase">
                                        Go directly to
                                    </span>
                                    <span className="mt-1 block font-serif text-2xl font-bold">
                                        {reference.label}
                                    </span>
                                </span>
                                <ArrowRight className="size-5 transition-transform group-hover:translate-x-1" />
                            </Link>
                        )}
                        {!searching && indexReady && results && (
                            <>
                                <div
                                    ref={resultsToolbarSentinelRef}
                                    aria-hidden="true"
                                    className="h-px"
                                />
                                <div
                                    className={`sticky top-20 z-30 -mx-4 isolate lg:top-0 after:pointer-events-none after:absolute after:bottom-0 after:left-[2.5%] after:-z-10 after:h-2 after:w-[95%] after:transition-shadow ${resultsToolbarStuck ? 'after:shadow-[0_5px_10px_-2px_rgba(42,33,23,0.32),0_13px_24px_-8px_rgba(42,33,23,0.3)]' : 'after:shadow-none'}`}
                                >
                                    <div
                                        className={`relative z-10 flex flex-wrap items-center justify-between gap-4 border-b px-4 pt-2 pb-4 transition-[background-color,border-color,backdrop-filter] ${resultsToolbarStuck ? 'border-[#d7ccbd] bg-[var(--ob-page)]' : 'border-transparent bg-transparent'}`}
                                    >
                                        <div>
                                            <p className="text-xs font-semibold tracking-[0.2em] text-[#8a7968] uppercase">
                                                {edition.name}
                                            </p>
                                            <h2 className="mt-1 font-serif text-3xl font-bold">
                                                {results.total.toLocaleString()}{' '}
                                                {results.total === 1
                                                    ? 'result'
                                                    : 'results'}
                                            </h2>
                                            {results.total > 0 && (
                                                <p className="mt-1 font-serif text-sm text-[var(--ob-muted-soft)]">
                                                    Showing{' '}
                                                    {(
                                                        (results.current_page -
                                                            1) *
                                                            results.per_page +
                                                        1
                                                    ).toLocaleString()}
                                                    –
                                                    {Math.min(
                                                        results.current_page *
                                                            results.per_page,
                                                        results.total,
                                                    ).toLocaleString()}
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex w-full flex-wrap items-center justify-end gap-y-3 sm:w-auto">
                                            {selectedBook && (
                                                <Link
                                                    href={
                                                        isPrivateNoteSearch(
                                                            queryWithoutBook,
                                                        )
                                                            ? '/search/query'
                                                            : `/search?q=${encodeURIComponent(queryWithoutBook)}&translation=${edition.slug}`
                                                    }
                                                    method={
                                                        isPrivateNoteSearch(
                                                            queryWithoutBook,
                                                        )
                                                            ? 'post'
                                                            : 'get'
                                                    }
                                                    data={
                                                        isPrivateNoteSearch(
                                                            queryWithoutBook,
                                                        )
                                                            ? {
                                                                  q: queryWithoutBook,
                                                                  translation:
                                                                      edition.slug,
                                                              }
                                                            : undefined
                                                    }
                                                    className="mr-4 font-serif text-sm text-[#8f542c] underline decoration-[#caa27f] underline-offset-4"
                                                >
                                                    Clear book filter
                                                </Link>
                                            )}
                                            {distribution && (
                                                <div
                                                    role="group"
                                                    aria-label="Search result view"
                                                    className="fixed inset-x-0 bottom-0 z-50 flex w-full border-t border-[var(--ob-border)] bg-[var(--ob-panel)] px-4 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:static sm:w-auto sm:rounded-full sm:border sm:border-[#d3c8b9] sm:bg-[var(--ob-soft)] sm:p-1"
                                                >
                                                    <button
                                                        type="button"
                                                        aria-pressed={
                                                            resultsView ===
                                                            'results'
                                                        }
                                                        onClick={() =>
                                                            setResultsView(
                                                                'results',
                                                            )
                                                        }
                                                        className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 font-serif text-sm transition focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none ${resultsView === 'results' ? 'bg-[var(--ob-panel)] font-semibold shadow-sm' : 'text-[var(--ob-muted)] hover:text-[var(--ob-ink)]'}`}
                                                    >
                                                        <List className="size-4" />{' '}
                                                        Results
                                                    </button>
                                                    <button
                                                        type="button"
                                                        aria-pressed={
                                                            resultsView ===
                                                            'distribution'
                                                        }
                                                        onClick={() =>
                                                            setResultsView(
                                                                'distribution',
                                                            )
                                                        }
                                                        className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-full px-3 py-2 font-serif text-sm transition focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none ${resultsView === 'distribution' ? 'bg-[var(--ob-panel)] font-semibold shadow-sm' : 'text-[var(--ob-muted)] hover:text-[var(--ob-ink)]'}`}
                                                    >
                                                        <BarChart3 className="size-4" />{' '}
                                                        Distribution
                                                    </button>
                                                </div>
                                            )}
                                            {results.last_page > 1 && (
                                                <div
                                                    aria-hidden={
                                                        resultsView !==
                                                        'results'
                                                    }
                                                    inert={
                                                        resultsView !==
                                                        'results'
                                                    }
                                                    className={`overflow-hidden transition-[max-width,margin] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${resultsView === 'results' ? 'w-full max-w-full delay-0 sm:ml-4 sm:w-auto sm:max-w-64' : 'pointer-events-none hidden sm:block sm:ml-0 sm:max-w-0 sm:delay-150'}`}
                                                >
                                                    <nav
                                                        aria-label="Search results pagination"
                                                        className={`flex items-center justify-between gap-3 rounded-2xl border border-[#d3c8b9] bg-[var(--ob-panel)]/90 p-2 shadow-sm transition-opacity duration-150 ${resultsView === 'results' ? 'opacity-100 delay-300' : 'opacity-0 delay-0'}`}
                                                    >
                                                        <PaginationLink
                                                            href={
                                                                results.prev_page_url &&
                                                                (privateSearch
                                                                    ? '/search/query'
                                                                    : results.prev_page_url)
                                                            }
                                                            data={paginationData(
                                                                results.current_page -
                                                                    1,
                                                            )}
                                                            label="Previous page"
                                                        >
                                                            <ArrowLeft className="size-4" />
                                                        </PaginationLink>
                                                        <span className="font-serif text-sm whitespace-nowrap text-[#71695f]">
                                                            Page{' '}
                                                            {
                                                                results.current_page
                                                            }{' '}
                                                            of{' '}
                                                            {results.last_page}
                                                        </span>
                                                        <PaginationLink
                                                            href={
                                                                results.next_page_url &&
                                                                (privateSearch
                                                                    ? '/search/query'
                                                                    : results.next_page_url)
                                                            }
                                                            data={paginationData(
                                                                results.current_page +
                                                                    1,
                                                            )}
                                                            label="Next page"
                                                        >
                                                            <ArrowRight className="size-4" />
                                                        </PaginationLink>
                                                    </nav>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                {resultsView === 'distribution' &&
                                distribution ? (
                                    <DistributionChart
                                        distribution={distribution}
                                    />
                                ) : results.data.length ? (
                                    <div
                                        key={resultsAnimationKey}
                                        className="mt-5 grid gap-4 md:grid-cols-2"
                                    >
                                        {results.data.map((result, index) =>
                                            result.kind === 'note' ? (
                                                <Link
                                                    key={result.id}
                                                    href={withSearchReturn(
                                                        result.url,
                                                    )}
                                                    style={{
                                                        animationDelay: `${Math.min(index * 65, 650)}ms`,
                                                    }}
                                                    className="search-result-enter group relative flex min-h-48 flex-col overflow-hidden rounded-2xl border border-[#c9c0d5] bg-[radial-gradient(circle_at_92%_12%,rgba(111,88,139,0.13),transparent_38%),linear-gradient(135deg,#f1edf5_0%,#fffdf9_62%,#eee8df_100%)] p-6 shadow-[0_14px_38px_-27px_rgba(57,43,72,0.65)] transition before:absolute before:top-[10%] before:bottom-[10%] before:left-0 before:w-1 before:rounded-full before:bg-[#806496] hover:border-[#a995ba] hover:shadow-[0_20px_48px_-25px_rgba(57,43,72,0.72)] focus-visible:ring-2 focus-visible:ring-[#806496] focus-visible:outline-none"
                                                >
                                                    <div className="flex items-start justify-between gap-4">
                                                        <p className="flex items-center gap-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#675276] uppercase">
                                                            <span
                                                                aria-hidden="true"
                                                                className="size-1.5 rounded-full bg-[#806496]"
                                                            />
                                                            My note
                                                        </p>
                                                        <span className="rounded-full border border-white/70 bg-[var(--ob-panel)]/65 px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-[var(--ob-muted)] uppercase shadow-sm">
                                                            Private
                                                        </span>
                                                    </div>
                                                    <h3 className="mt-5 font-serif text-2xl leading-tight font-bold text-[var(--ob-ink)]">
                                                        <Highlighted
                                                            text={
                                                                result.title ??
                                                                ''
                                                            }
                                                            query={searchText}
                                                            regex={isRegex}
                                                        />
                                                    </h3>
                                                    <p className="mt-1 font-serif text-sm text-[var(--ob-muted)]">
                                                        {result.reference}
                                                    </p>
                                                    <p className="mt-4 line-clamp-3 font-serif text-base leading-7 text-[#4d4652] dark:text-stone-300">
                                                        <Highlighted
                                                            text={result.text}
                                                            query={searchText}
                                                            regex={isRegex}
                                                        />
                                                    </p>
                                                    {result.tags &&
                                                        result.tags.length >
                                                            0 && (
                                                            <div className="mt-4 flex flex-wrap gap-1.5">
                                                                {result.tags.map(
                                                                    (tag) => (
                                                                        <span
                                                                            key={
                                                                                tag.id
                                                                            }
                                                                            className="rounded-full bg-[var(--ob-panel)]/65 px-2.5 py-1 font-sans text-[0.68rem] text-[#675276]"
                                                                        >
                                                                            {
                                                                                tag.name
                                                                            }
                                                                        </span>
                                                                    ),
                                                                )}
                                                            </div>
                                                        )}
                                                    <span className="mt-auto pt-5 font-serif text-sm font-semibold text-[#725185]">
                                                        Read note{' '}
                                                        <ArrowRight className="ml-1 inline size-4 transition-transform group-hover:translate-x-1" />
                                                    </span>
                                                </Link>
                                            ) : result.kind === 'section' ? (
                                                <Link
                                                    key={result.id}
                                                    href={withSearchReturn(
                                                        result.url,
                                                    )}
                                                    style={{
                                                        animationDelay: `${Math.min(index * 65, 650)}ms`,
                                                    }}
                                                    className="search-result-enter group relative flex min-h-48 flex-col overflow-hidden rounded-2xl border border-[#d5c1a7] bg-[radial-gradient(circle_at_92%_12%,rgba(174,102,48,0.16),transparent_36%),linear-gradient(135deg,#f3e5d1_0%,#fbf7ee_56%,#edf0e5_100%)] p-6 shadow-[0_14px_38px_-27px_rgba(65,45,26,0.72)] transition before:absolute before:top-[10%] before:bottom-[10%] before:left-0 before:w-1 before:rounded-full before:bg-[#b66a35] hover:border-[#b98b61] hover:shadow-[0_20px_48px_-25px_rgba(65,45,26,0.78)] focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none"
                                                >
                                                    <div className="flex items-start justify-between gap-4">
                                                        <p className="flex items-center gap-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#805839] uppercase">
                                                            <span
                                                                aria-hidden="true"
                                                                className="size-1.5 rounded-full bg-[#b66a35]"
                                                            />
                                                            Section heading
                                                        </p>
                                                        <span className="rounded-full border border-white/70 bg-[var(--ob-panel)]/65 px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-[var(--ob-muted)] uppercase shadow-sm">
                                                            {
                                                                edition.abbreviation
                                                            }
                                                        </span>
                                                    </div>
                                                    <h3 className="mt-5 font-serif text-2xl leading-tight font-bold text-[var(--ob-ink)]">
                                                        <Highlighted
                                                            text={
                                                                result.sectionTitle ??
                                                                ''
                                                            }
                                                            query={searchText}
                                                            regex={isRegex}
                                                        />
                                                    </h3>
                                                    <p className="mt-2 font-serif text-sm text-[var(--ob-muted)]">
                                                        {result.reference}
                                                    </p>
                                                    <span className="mt-auto pt-5 font-serif text-sm font-semibold text-[#9a572a] dark:text-[#e3a06f]">
                                                        Read section{' '}
                                                        <ArrowRight className="ml-1 inline size-4 transition-transform group-hover:translate-x-1" />
                                                    </span>
                                                </Link>
                                            ) : (
                                                <Link
                                                    key={result.id}
                                                    href={withSearchReturn(
                                                        result.url,
                                                    )}
                                                    style={{
                                                        animationDelay: `${Math.min(index * 65, 650)}ms`,
                                                    }}
                                                    className={`search-result-enter group flex min-h-48 flex-col rounded-2xl border p-6 transition focus-visible:ring-2 focus-visible:ring-[#a95624] focus-visible:outline-none ${result.matchedIn.includes('footnotes') ? 'relative overflow-hidden border-[#c4cec4] bg-[radial-gradient(circle_at_8%_88%,rgba(91,112,95,0.14),transparent_38%),linear-gradient(135deg,#edf1e9_0%,#f8f7f1_58%,#eeeae3_100%)] shadow-[0_14px_38px_-27px_rgba(42,58,45,0.65)] after:absolute after:top-[10%] after:right-0 after:bottom-[10%] after:w-1 after:rounded-full after:bg-[#6f806f] hover:border-[#99aa9a] hover:shadow-[0_20px_48px_-25px_rgba(42,58,45,0.72)]' : 'border-[var(--ob-border)] bg-[var(--ob-panel)] shadow-[0_10px_35px_-28px_rgba(41,34,25,0.7)] hover:border-[#c9a887] hover:shadow-[0_16px_42px_-26px_rgba(41,34,25,0.7)]'}`}
                                                >
                                                    <div className="flex items-start justify-between gap-4">
                                                        <div>
                                                            {result.matchedIn.includes(
                                                                'footnotes',
                                                            ) && (
                                                                <p className="mb-2 flex items-center gap-2 text-[0.68rem] font-semibold tracking-[0.18em] text-[#526653] uppercase">
                                                                    <span
                                                                        aria-hidden="true"
                                                                        className="size-1.5 rounded-full bg-[#6f806f]"
                                                                    />
                                                                    Footnote
                                                                    match
                                                                </p>
                                                            )}
                                                            <p className="font-serif text-xl font-bold">
                                                                {
                                                                    result.bookName
                                                                }{' '}
                                                                {result.chapter}
                                                                :{result.verse}
                                                            </p>
                                                            {result.sectionTitle && (
                                                                <p className="mt-1 text-xs font-semibold tracking-[0.14em] text-[#8b7d6e] uppercase dark:text-stone-400">
                                                                    <Highlighted
                                                                        text={
                                                                            result.sectionTitle
                                                                        }
                                                                        query={
                                                                            searchText
                                                                        }
                                                                        regex={
                                                                            isRegex
                                                                        }
                                                                    />
                                                                </p>
                                                            )}
                                                        </div>
                                                        <span
                                                            className={`rounded-full px-2.5 py-1 text-[0.65rem] font-semibold tracking-[0.12em] text-[var(--ob-muted)] uppercase ${result.matchedIn.includes('footnotes') ? 'border border-white/70 bg-[var(--ob-panel)]/65 shadow-sm' : 'bg-[var(--ob-soft)]'}`}
                                                        >
                                                            {
                                                                edition.abbreviation
                                                            }
                                                        </span>
                                                    </div>
                                                    <p
                                                        dir="auto"
                                                        className="mt-5 line-clamp-5 font-serif text-lg leading-8 text-[var(--ob-ink)]"
                                                    >
                                                        <Highlighted
                                                            text={result.text}
                                                            query={searchText}
                                                            regex={isRegex}
                                                            explicitTerms={
                                                                result.strongMatches
                                                            }
                                                        />
                                                    </p>
                                                    {result.footnoteText &&
                                                        result.matchedIn.includes(
                                                            'footnotes',
                                                        ) && (
                                                            <div className="mt-4 rounded-xl border border-[#cdd7cd] bg-[var(--ob-panel)]/55 px-4 py-3">
                                                                <p className="text-[0.65rem] font-semibold tracking-[0.16em] text-[#526653] uppercase">
                                                                    Footnote
                                                                    text
                                                                </p>
                                                                <p className="mt-1 font-serif text-sm leading-6 text-[#4f5a50] dark:text-stone-300">
                                                                    <Highlighted
                                                                        text={
                                                                            result.footnoteText
                                                                        }
                                                                        query={
                                                                            searchText
                                                                        }
                                                                        regex={
                                                                            isRegex
                                                                        }
                                                                    />
                                                                </p>
                                                            </div>
                                                        )}
                                                    <span className="mt-auto pt-5 font-serif text-sm font-semibold text-[#9a572a] dark:text-[#e3a06f]">
                                                        Read in context{' '}
                                                        <ArrowRight className="ml-1 inline size-4 transition-transform group-hover:translate-x-1" />
                                                    </span>
                                                </Link>
                                            ),
                                        )}
                                    </div>
                                ) : (
                                    <div className="mt-5 rounded-2xl border border-dashed border-[#cec2b3] bg-[var(--ob-soft)] px-6 py-12 text-center">
                                        <Sparkles className="mx-auto size-7 text-[#a56b39]" />
                                        <h3 className="mt-3 font-serif text-xl font-bold">
                                            No matching passages
                                        </h3>
                                        <p className="mt-2 font-serif text-sm text-[var(--ob-muted)]">
                                            Try fewer words, another content
                                            filter, a different book, or another
                                            translation.
                                        </p>
                                    </div>
                                )}
                            </>
                        )}
                        {!searching && indexReady && !query && (
                            <div>
                                <p className="mb-3 font-sans text-xs font-semibold tracking-[0.15em] text-[var(--ob-muted)] uppercase">
                                    {recentSearches.length > 0
                                        ? 'Recent searches'
                                        : 'Try a search'}
                                </p>
                                <div className="grid gap-4 sm:grid-cols-3">
                                    {(recentSearches.length > 0
                                        ? recentSearches
                                        : [
                                              {
                                                  query: 'John 3:16',
                                                  translation: edition.slug,
                                              },
                                              {
                                                  query: 'light of the world',
                                                  translation: edition.slug,
                                              },
                                              {
                                                  query: 'love one another',
                                                  translation: edition.slug,
                                              },
                                          ]
                                    ).map((item) => (
                                        <Link
                                            key={`${item.translation}:${item.query}`}
                                            href={`/search?q=${encodeURIComponent(item.query)}&translation=${item.translation}`}
                                            className="group flex min-w-0 items-center justify-between gap-3 rounded-2xl border border-[var(--ob-border)] bg-[var(--ob-panel)] p-5 font-serif text-lg transition hover:border-[#bd9169] hover:shadow-sm"
                                        >
                                            <span className="min-w-0 truncate">
                                                {item.query}
                                            </span>
                                            <ArrowRight className="size-4 shrink-0 text-[#9a572a] transition-transform group-hover:translate-x-1" />
                                        </Link>
                                    ))}
                                </div>
                            </div>
                        )}
                    </section>
                </div>
            </main>
        </SavedItemsPageShell>
    );
}

function PaginationLink({
    href,
    data,
    label,
    children,
}: {
    href: string | null;
    data?: { q: string; translation: string; page: number };
    label: string;
    children: ReactNode;
}) {
    const classes =
        'inline-flex size-10 items-center justify-center rounded-full border border-[#d0c5b7] transition';
    return href ? (
        <Link
            href={href}
            method={data ? 'post' : 'get'}
            data={data}
            preserveScroll
            aria-label={label}
            className={`${classes} hover:bg-[var(--ob-panel)]`}
        >
            {children}
        </Link>
    ) : (
        <span
            aria-label={label}
            aria-disabled="true"
            className={`${classes} opacity-35`}
        >
            {children}
        </span>
    );
}
