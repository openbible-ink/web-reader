import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import {
    Tooltip,
    TooltipContent,
    TooltipTrigger,
} from '@/components/ui/tooltip';
import {
    chapterContent,
    chapterOutline,
    readingItems,
} from '@/features/reader/scripture-content';
import { useReaderScripture } from '@/features/reader/use-reader-scripture';
import { getBookGradient } from '@/lib/book-gradients';
import { getCanonicalBookMetadata } from '@/lib/book-metadata';
import { loadScriptureChapter } from '@/lib/scripture-chapter-cache';
import { serialiseStructuredData } from '@/lib/seo';

interface BookOverviewProps {
    canonicalUrl: string;
    edition: {
        slug: string;
        name: string;
        abbreviation: string;
        language: string;
        variantProfile?: string | null;
    };
    book: {
        code: string;
        name: string;
        longName?: string | null;
        firstChapterUrl: string;
        chapterUrlTemplate: string;
        sourceUrl: string;
        chapterCount: number;
        verseCounts: Record<number, number>;
    };
}

export default function BookOverview({
    edition,
    book,
    canonicalUrl,
}: BookOverviewProps) {
    const [selectedChapter, setSelectedChapter] = useState(1);
    const [selectedVerse, setSelectedVerse] = useState(1);
    const [openingReader, setOpeningReader] = useState(false);
    const chapterGridRef = useRef<HTMLDivElement>(null);
    const verseGridRef = useRef<HTMLDivElement>(null);
    const metadata = getCanonicalBookMetadata(book.code);
    const gradient = getBookGradient(book.code);
    const visualStyle = metadata.artworkUrl
        ? {
              backgroundColor: gradient.backgroundColor,
              backgroundImage: `url('${metadata.artworkUrl}')`,
              backgroundPosition: metadata.artworkPosition ?? 'center',
          }
        : {
              backgroundColor: gradient.backgroundColor,
              backgroundImage: gradient.backgroundImage,
          };
    const title = `${book.name} — ${edition.name}`;
    const description = `${metadata.description} Read ${book.longName ?? book.name} online in the ${edition.name} (${edition.abbreviation}).`;
    const artworkUrl = metadata.artworkUrl
        ? new URL(metadata.artworkUrl, canonicalUrl).toString()
        : undefined;
    const chapterNumbers = Array.from(
        { length: book.chapterCount },
        (_, index) => index + 1,
    );
    const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'Book',
                '@id': `${canonicalUrl}#book`,
                url: canonicalUrl,
                name: book.longName ?? book.name,
                alternateName: book.name,
                description,
                inLanguage: edition.language,
                bookEdition: edition.name,
                genre: metadata.category,
                hasPart: chapterNumbers.map((chapter) => ({
                    '@type': 'Chapter',
                    position: chapter,
                    name: `${book.name} ${chapter}`,
                    url: new URL(
                        `/read/${book.code}/${chapter}`,
                        canonicalUrl,
                    ).toString(),
                })),
                ...(artworkUrl ? { image: artworkUrl } : {}),
            },
            {
                '@type': 'BreadcrumbList',
                itemListElement: [
                    {
                        '@type': 'ListItem',
                        position: 1,
                        name: 'Books',
                        item: new URL('/books', canonicalUrl).toString(),
                    },
                    {
                        '@type': 'ListItem',
                        position: 2,
                        name: book.name,
                        item: canonicalUrl,
                    },
                ],
            },
        ],
    };
    const verseNumbers = Array.from(
        { length: Math.max(1, book.verseCounts[selectedChapter] ?? 0) },
        (_, index) => index + 1,
    );
    const chapterUrl =
        selectedChapter === 1
            ? book.firstChapterUrl
            : book.chapterUrlTemplate.replace(
                  '__chapter__',
                  String(selectedChapter),
              );
    const chapterSource = useMemo(
        () => ({
            chapterUrl,
            chapter: String(selectedChapter),
            sourceUrl: book.sourceUrl,
            bookCode: book.code,
            bookName: book.name,
            edition,
        }),
        [
            book.code,
            book.name,
            book.sourceUrl,
            chapterUrl,
            edition,
            selectedChapter,
        ],
    );
    const { document: chapterDocument } = useReaderScripture(chapterSource);
    const sectionStarts = useMemo(() => {
        const chapter = String(selectedChapter);
        const starts = new Map<number, string>();
        if (!chapterDocument || chapterDocument.book.code !== book.code)
            return starts;

        const outline = chapterOutline(
            readingItems(chapterContent(chapterDocument, chapter)),
        );
        for (const section of outline) {
            const verse = Number.parseInt(section.verseStart ?? '', 10);
            if (verse > 1 && section.title) starts.set(verse, section.title);
        }

        return starts;
    }, [book.code, chapterDocument, selectedChapter]);
    const readingHref = (verse = selectedVerse) =>
        verse === 1
            ? `/read/${book.code}/${selectedChapter}`
            : `/read/${book.code}/${selectedChapter}#verse-${verse}`;

    const chooseChapter = (chapter: number) => {
        setSelectedChapter(chapter);
        setSelectedVerse(1);
    };
    const finishReadingTransition = () => {
        delete window.document.documentElement.dataset.bookReadingTransition;
    };
    const beginReadingTransition = () => {
        window.document.documentElement.dataset.bookReadingTransition =
            'enter-reader';
        window.setTimeout(finishReadingTransition, 2_000);
    };
    const preloadReader = () => {
        void loadScriptureChapter(chapterUrl).catch(() => undefined);
    };
    useEffect(() => {
        const verseGrid = verseGridRef.current;

        if (!verseGrid) return;

        const handOverscrollToChapters = (event: WheelEvent) => {
            const chapterGrid = chapterGridRef.current;

            if (!chapterGrid || event.deltaY === 0) return;

            const tolerance = 1;
            const verseAtStart = verseGrid.scrollTop <= tolerance;
            const verseAtEnd =
                verseGrid.scrollTop + verseGrid.clientHeight >=
                verseGrid.scrollHeight - tolerance;
            const leavingVerseGrid =
                (event.deltaY < 0 && verseAtStart) ||
                (event.deltaY > 0 && verseAtEnd);

            if (!leavingVerseGrid) return;

            const chapterAtStart = chapterGrid.scrollTop <= tolerance;
            const chapterAtEnd =
                chapterGrid.scrollTop + chapterGrid.clientHeight >=
                chapterGrid.scrollHeight - tolerance;
            const chaptersCanScroll =
                (event.deltaY < 0 && !chapterAtStart) ||
                (event.deltaY > 0 && !chapterAtEnd);

            if (!chaptersCanScroll) return;

            event.preventDefault();
            chapterGrid.scrollTop += event.deltaY;
        };

        verseGrid.addEventListener('wheel', handOverscrollToChapters, {
            passive: false,
        });

        return () => {
            verseGrid.removeEventListener('wheel', handOverscrollToChapters);
        };
    }, []);
    const openReader = (verse = selectedVerse) => {
        if (openingReader) return;

        setOpeningReader(true);
        const href = readingHref(verse);
        beginReadingTransition();
        router.visit(href, {
            viewTransition: (transition) => {
                void transition.finished.finally(finishReadingTransition);
            },
            onError: finishReadingTransition,
            onFinish: () => setOpeningReader(false),
        });
    };
    const chooseVerse = (verse: number) => {
        setSelectedVerse(verse);
        if (verse !== 1) openReader(verse);
    };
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
                <meta head-key="og:type" property="og:type" content="book" />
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
                {artworkUrl && (
                    <meta
                        head-key="og:image"
                        property="og:image"
                        content={artworkUrl}
                    />
                )}
                <meta
                    head-key="twitter:card"
                    name="twitter:card"
                    content={artworkUrl ? 'summary_large_image' : 'summary'}
                />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: serialiseStructuredData(structuredData),
                    }}
                />
            </Head>
            <SavedItemsPageShell active="read">
                <main className="grid min-h-[calc(100svh-5rem)] place-items-center bg-[var(--ob-page)] px-4 py-6 text-[var(--ob-ink)] sm:px-6 sm:py-10 lg:min-h-svh">
                    <section
                        style={{ viewTransitionName: 'book-card' }}
                        className="relative w-full max-w-2xl overflow-hidden rounded-[2rem] text-[#fffaf1] shadow-[0_28px_80px_-40px_rgba(41,37,36,0.7)]"
                    >
                        <span
                            aria-hidden="true"
                            className="absolute inset-0 bg-cover"
                            style={visualStyle}
                        />
                        <span
                            aria-hidden="true"
                            className="absolute inset-0 bg-[linear-gradient(180deg,rgba(20,18,14,0.12)_5%,rgba(20,18,14,0.42)_48%,rgba(20,18,14,0.78)_100%)]"
                        />

                        <div className="relative z-10 p-4 sm:p-9 lg:p-14">
                            <div className="flex items-center gap-3">
                                <Link
                                    href="/books"
                                    viewTransition
                                    preserveScroll
                                    onClick={() => {
                                        window.sessionStorage.setItem(
                                            'book-transition-code',
                                            book.code,
                                        );
                                        window.sessionStorage.setItem(
                                            'book-transition-return',
                                            'true',
                                        );
                                    }}
                                    aria-label="Back to books"
                                    className="grid size-10 shrink-0 place-items-center rounded-full bg-black/25 text-white transition hover:bg-black/40 focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none"
                                >
                                    <ArrowLeft className="size-4" />
                                </Link>
                                <p
                                    style={{
                                        viewTransitionName: 'book-category',
                                    }}
                                    className="rounded-full bg-black/25 px-3 py-1.5 text-[0.67rem] font-semibold tracking-[0.24em] text-[#fff4e7] uppercase shadow-sm backdrop-blur-[2px]"
                                >
                                    {metadata.category}
                                </p>
                            </div>

                            <h1
                                style={{ viewTransitionName: 'book-title' }}
                                className="mt-8 font-serif text-[clamp(1.875rem,9.5vw,5.75rem)] [overflow-wrap:anywhere] leading-[0.9] font-black tracking-[-0.05em]"
                            >
                                {book.name}
                            </h1>
                            <p
                                style={{
                                    viewTransitionName: 'book-description',
                                }}
                                className="mt-5 max-w-lg text-base leading-relaxed text-white/82 sm:text-lg"
                            >
                                {metadata.description}
                            </p>

                            <div className="mt-7 grid gap-4 sm:mt-9 sm:h-[22rem] overflow-hidden rounded-[1.5rem] border border-black/15 bg-[#f3eee6]/92 p-3 text-[#29251f] shadow-[0_18px_45px_-30px_rgba(0,0,0,0.55)] backdrop-blur-md sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6 sm:p-6 dark:border-white/30 dark:bg-black/55 dark:text-[#fffaf1] dark:shadow-[0_18px_45px_-30px_rgba(0,0,0,0.85)]">
                                <section
                                    aria-labelledby="chapter-picker-heading"
                                    className="flex min-h-0 flex-col"
                                >
                                    <h2
                                        id="chapter-picker-heading"
                                        className="font-serif text-lg font-semibold"
                                    >
                                        Chapter
                                    </h2>
                                    <div
                                        ref={chapterGridRef}
                                        className="mt-3 grid max-h-36 min-h-0 grid-cols-[repeat(auto-fill,2.5rem)] content-start gap-2 sm:mt-4 sm:max-h-none sm:grid-cols-2 overflow-y-auto pe-1 pb-1 [overscroll-behavior-y:chain] [scrollbar-color:rgba(45,39,32,0.3)_transparent] [scrollbar-width:thin] dark:[scrollbar-color:rgba(255,255,255,0.28)_transparent]"
                                    >
                                        {chapterNumbers.map((chapter) => (
                                            <button
                                                key={chapter}
                                                type="button"
                                                aria-pressed={
                                                    selectedChapter === chapter
                                                }
                                                onClick={() =>
                                                    chooseChapter(chapter)
                                                }
                                                className={`grid aspect-square w-full cursor-pointer place-items-center rounded-lg border font-serif text-base font-semibold tabular-nums transition focus-visible:ring-2 focus-visible:ring-[#d7783f] focus-visible:outline-none ${selectedChapter === chapter ? 'border-[#b95b25] bg-[#b95b25] text-white shadow-sm' : 'border-black/10 bg-white/65 text-stone-800 hover:border-black/20 hover:bg-[#dfd0bd] dark:border-white/12 dark:bg-white/[0.07] dark:text-white/90 dark:hover:border-white/25 dark:hover:bg-white/[0.14]'}`}
                                            >
                                                {chapter}
                                            </button>
                                        ))}
                                    </div>
                                </section>

                                <section
                                    aria-labelledby="verse-picker-heading"
                                    className="flex min-h-0 flex-col overflow-hidden rounded-[1.15rem] border border-black/10 bg-white/50 p-3 sm:p-5 dark:border-white/15 dark:bg-white/[0.09]"
                                >
                                    <h2
                                        id="verse-picker-heading"
                                        className="font-serif text-lg font-semibold"
                                    >
                                        Verse
                                    </h2>
                                    <div
                                        ref={verseGridRef}
                                        className="mt-3 grid max-h-56 min-h-0 flex-1 grid-cols-[repeat(auto-fill,2.5rem)] sm:mt-4 sm:max-h-none content-start gap-2 overflow-y-auto pe-1 pb-1 [overscroll-behavior-y:chain] [scrollbar-color:rgba(45,39,32,0.3)_transparent] [scrollbar-width:thin] dark:[scrollbar-color:rgba(255,255,255,0.28)_transparent]"
                                    >
                                        {verseNumbers.map((verse) => {
                                            const sectionTitle =
                                                sectionStarts.get(verse);
                                            const button = (
                                                <button
                                                    type="button"
                                                    aria-pressed={
                                                        selectedVerse === verse
                                                    }
                                                    disabled={openingReader}
                                                    onClick={() =>
                                                        chooseVerse(verse)
                                                    }
                                                    className={`relative grid size-10 cursor-pointer place-items-center rounded-lg border font-serif text-base font-semibold tabular-nums transition focus-visible:ring-2 focus-visible:ring-[#d7783f] focus-visible:outline-none disabled:cursor-wait disabled:opacity-70 ${selectedVerse === verse ? 'border-[#b95b25] bg-[#b95b25] text-white shadow-sm' : 'border-black/10 bg-white/70 text-stone-800 hover:border-black/20 hover:bg-[#dfd0bd] dark:border-white/12 dark:bg-black/15 dark:text-white/90 dark:hover:border-white/25 dark:hover:bg-black/30'} ${sectionTitle ? 'before:pointer-events-none before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-[#a95624] dark:before:bg-[#efac7d]' : ''}`}
                                                >
                                                    {verse}
                                                </button>
                                            );
                                            return sectionTitle ? (
                                                <Tooltip
                                                    key={verse}
                                                    delayDuration={180}
                                                >
                                                    <TooltipTrigger asChild>
                                                        {button}
                                                    </TooltipTrigger>
                                                    <TooltipContent
                                                        sideOffset={7}
                                                        className="max-w-64"
                                                    >
                                                        <span
                                                            lang={
                                                                edition.language
                                                            }
                                                            dir="auto"
                                                        >
                                                            {sectionTitle}
                                                        </span>
                                                    </TooltipContent>
                                                </Tooltip>
                                            ) : (
                                                <Fragment key={verse}>
                                                    {button}
                                                </Fragment>
                                            );
                                        })}
                                    </div>
                                </section>
                            </div>

                            <button
                                type="button"
                                disabled={openingReader}
                                onClick={() => openReader()}
                                onMouseEnter={preloadReader}
                                onFocus={preloadReader}
                                className="mt-4 inline-flex w-full cursor-pointer items-center justify-center gap-3 rounded-[1.15rem] border border-white/40 bg-[#fffaf1] px-5 py-3.5 text-sm font-medium text-[#1c1917] shadow-sm transition hover:bg-[#efe2ce] focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent focus-visible:outline-none disabled:cursor-wait disabled:opacity-75 dark:border-[#efac7d] dark:bg-[#efac7d] dark:text-[#26170e] dark:hover:bg-[#f6bd96]"
                            >
                                {openingReader
                                    ? 'Opening reader…'
                                    : `Read ${book.name} ${selectedChapter}:${selectedVerse}`}
                                <ArrowRight className="size-4" />
                            </button>
                        </div>
                    </section>
                </main>
            </SavedItemsPageShell>
        </>
    );
}
