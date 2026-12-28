import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Bookmark,
    BookOpen,
    ChevronDown,
    ChevronRight,
    FileText,
    Highlighter,
    LogOut,
    Pencil,
    Quote,
    Search,
    Save,
    Settings2,
    Type,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useAppearance } from '@/hooks/use-appearance';
import { useReaderPreferences } from '@/features/reader/use-reader-preferences';
import AppearanceTabs from '@/components/appearance-tabs';
import { plusPrice } from '@/lib/subscription';
import { logout } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import CustomSelect from '@/components/custom-select';
import SavedItemsPageShell from '@/components/saved-items-page-shell';
import { getBookGradient } from '@/lib/book-gradients';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { UserMenuContent } from '@/components/user-menu-content';

function AlephIcon({ className = '' }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            <path d="M6.25 3.75 17.75 20.25" />
            <path d="M17.75 3.75v3.4c0 1.72-.65 3.08-2.05 4.28l-2.62 2.25" />
            <path d="M6.25 20.25v-3.4c0-1.72.65-3.08 2.05-4.28l2.62-2.25" />
        </svg>
    );
}

const savedTabs = [
    { label: 'Notes', slug: 'notes', icon: FileText },
    { label: 'Highlights', slug: 'highlights', icon: Highlighter },
    { label: 'Bookmarks', slug: 'bookmarks', icon: Bookmark },
] as const;

type SavedTab = (typeof savedTabs)[number]['slug'];

interface DashboardBookmark {
    id: string;
    title?: string | null;
    reference: string;
    edition: string;
    readerUrl: string;
    createdAt?: string | null;
}

interface DashboardProps {
    bookmarkCount: number;
    highlightCount: number;
    noteCount: number;
    savedTab: SavedTab;
    savedItems: PaginatedSavedItems;
    availableEditions: Array<{
        slug: string;
        name: string;
        abbreviation: string;
    }>;
    defaultEditionSlug: string;
    highlightLabels: Record<DashboardHighlight['color'], string>;
    redLetterWords: boolean;
    originalLanguageTools: boolean;
    recentPassages: DashboardRecentPassage[];
    recentPassageCount: number;
}

interface DashboardRecentPassage {
    id: string;
    bookCode: string;
    reference: string;
    detail: string;
    readerUrl: string;
    lastViewedAt?: string | null;
    visitCount: number;
}

interface PaginatedSavedItems {
    data: Array<DashboardBookmark | DashboardHighlight | DashboardNote>;
    currentPage: number;
    lastPage: number;
    perPage: number;
    total: number;
    from: number | null;
    to: number | null;
}

interface DashboardHighlight {
    id: string;
    selectedText: string;
    color: 'yellow' | 'green' | 'blue' | 'rose';
    reference: string;
    edition: string;
    readerUrl: string;
    createdAt?: string | null;
}

interface DashboardNote {
    id: string;
    title: string;
    bodyMarkdown: string;
    reference: string;
    edition: string;
    readerUrl: string;
    noteUrl: string;
    editUrl: string;
    updatedAt?: string | null;
}

const highlightColours: Record<DashboardHighlight['color'], string> = {
    yellow: '#e7c862',
    green: '#8eaa82',
    blue: '#82a9bf',
    rose: '#c78d90',
};

function Panel({
    children,
    className = '',
    id,
}: {
    children: React.ReactNode;
    className?: string;
    id?: string;
}) {
    return (
        <section
            id={id}
            className={`rounded-2xl border border-[#e2dbd0] bg-[var(--ob-panel)]/75 shadow-[0_8px_30px_rgba(83,65,37,0.04)] backdrop-blur-sm ${className}`}
        >
            {children}
        </section>
    );
}

function SectionHeading({
    children,
    action,
}: {
    children: React.ReactNode;
    action?: React.ReactNode;
}) {
    return (
        <div className="flex items-center justify-between gap-4">
            <h2 className="font-serif text-[1.7rem] leading-tight tracking-[-0.025em] text-[var(--ob-ink-strong)]">
                {children}
            </h2>
            {action}
        </div>
    );
}

export default function Dashboard({
    bookmarkCount,
    highlightCount,
    noteCount,
    savedTab,
    savedItems,
    availableEditions,
    defaultEditionSlug,
    highlightLabels,
    redLetterWords,
    originalLanguageTools,
    recentPassages,
    recentPassageCount,
}: DashboardProps) {
    const { auth, osbFonts } = usePage().props;
    const [osbFontsSaving, setOsbFontsSaving] = useState(false);
    const { appearance, resolvedAppearance } = useAppearance();
    const { typography, updateTypography } =
        useReaderPreferences(defaultEditionSlug);
    const [savedItemsLoading, setSavedItemsLoading] = useState(false);
    const [editableHighlightLabels, setEditableHighlightLabels] =
        useState(highlightLabels);
    const [highlightLabelsSaving, setHighlightLabelsSaving] = useState(false);
    const [redLetterWordsEnabled, setRedLetterWordsEnabled] =
        useState(redLetterWords);
    const [redLetterWordsSaving, setRedLetterWordsSaving] = useState(false);
    const [originalLanguageToolsEnabled, setOriginalLanguageToolsEnabled] =
        useState(originalLanguageTools);
    const [originalLanguageToolsSaving, setOriginalLanguageToolsSaving] =
        useState(false);
    const firstHighlightLabelRef = useRef<HTMLInputElement>(null);
    const user = auth.user;
    const themeLabel =
        appearance === 'system'
            ? `System (${resolvedAppearance})`
            : appearance.charAt(0).toUpperCase() + appearance.slice(1);

    useEffect(() => {
        if (
            new URLSearchParams(window.location.search).get('focus') !==
            'highlight-labels'
        ) {
            return;
        }

        window.requestAnimationFrame(() => {
            firstHighlightLabelRef.current?.focus({ preventScroll: true });
            firstHighlightLabelRef.current?.select();
        });
    }, []);

    const savedItemsUrl =
        savedTab === 'bookmarks'
            ? '/bookmarks'
            : savedTab === 'highlights'
              ? '/highlights'
              : '/notes';
    const savedItemCounts: Record<SavedTab, number> = {
        notes: noteCount,
        highlights: highlightCount,
        bookmarks: bookmarkCount,
    };
    const notes =
        savedTab === 'notes' ? (savedItems.data as DashboardNote[]) : [];
    const highlights =
        savedTab === 'highlights'
            ? (savedItems.data as DashboardHighlight[])
            : [];
    const bookmarks =
        savedTab === 'bookmarks'
            ? (savedItems.data as DashboardBookmark[])
            : [];

    const saveHighlightLabels = () => {
        router.patch(
            '/settings/highlight-labels',
            { labels: editableHighlightLabels },
            {
                preserveScroll: true,
                onStart: () => setHighlightLabelsSaving(true),
                onFinish: () => setHighlightLabelsSaving(false),
            },
        );
    };

    const toggleOsbFonts = () => {
        router.patch(
            '/settings/osb-fonts',
            { enabled: !osbFonts },
            {
                preserveScroll: true,
                onStart: () => setOsbFontsSaving(true),
                onFinish: () => setOsbFontsSaving(false),
            },
        );
    };

    const toggleRedLetterWords = () => {
        if (redLetterWordsSaving) return;

        const enabled = !redLetterWordsEnabled;
        setRedLetterWordsEnabled(enabled);
        router.patch(
            '/settings/red-letter-words',
            { enabled },
            {
                preserveScroll: true,
                onStart: () => setRedLetterWordsSaving(true),
                onError: () => setRedLetterWordsEnabled(!enabled),
                onFinish: () => setRedLetterWordsSaving(false),
            },
        );
    };

    const toggleOriginalLanguageTools = () => {
        if (originalLanguageToolsSaving) return;

        const enabled = !originalLanguageToolsEnabled;
        setOriginalLanguageToolsEnabled(enabled);
        router.patch(
            '/settings/original-language-tools',
            { enabled },
            {
                preserveScroll: true,
                onStart: () => setOriginalLanguageToolsSaving(true),
                onError: () => setOriginalLanguageToolsEnabled(!enabled),
                onFinish: () => setOriginalLanguageToolsSaving(false),
            },
        );
    };

    const loadSavedItems = (tab: SavedTab, page = 1) => {
        if (
            savedItemsLoading ||
            (tab === savedTab && page === savedItems.currentPage)
        ) {
            return;
        }

        router.get(
            '/dashboard',
            { saved: tab, page },
            {
                only: ['savedTab', 'savedItems'],
                preserveScroll: true,
                preserveState: true,
                replace: true,
                onStart: () => setSavedItemsLoading(true),
                onFinish: () => setSavedItemsLoading(false),
            },
        );
    };

    return (
        <>
            <Head title="Dashboard" />
            <SavedItemsPageShell active="dashboard">
                <div className="min-h-svh bg-[var(--ob-page)] text-[var(--ob-ink)]">
                    <header className="relative min-h-[245px] overflow-hidden border-b border-[var(--ob-border)] bg-[var(--ob-soft)] px-5 pb-12 sm:px-8 lg:px-12">
                        <div
                            className="absolute inset-y-0 right-0 w-[68%] opacity-90"
                            aria-hidden="true"
                        >
                            <img
                                src="/images/scripture/john-olive-branch.png"
                                alt=""
                                className="size-full object-cover object-[67%_42%] mix-blend-multiply"
                            />
                            <div className="absolute inset-0 bg-gradient-to-r from-[var(--ob-soft)] via-[var(--ob-soft)]/35 to-transparent" />
                        </div>

                        <div className="relative flex h-20 items-center justify-end gap-4">
                            <form
                                action="/search"
                                method="get"
                                className="ml-auto hidden sm:block"
                            >
                                <label className="flex h-12 w-[min(34vw,310px)] items-center gap-3 rounded-full border border-[var(--ob-border-strong)] bg-[var(--ob-panel)]/90 px-5 shadow-sm backdrop-blur-sm focus-within:ring-2 focus-within:ring-[#9a672d]/30">
                                    <Search
                                        aria-hidden="true"
                                        className="size-5 stroke-[1.6]"
                                    />
                                    <span className="sr-only">
                                        Search the Bible
                                    </span>
                                    <input
                                        name="q"
                                        type="search"
                                        placeholder="Search the Bible..."
                                        className="min-w-0 flex-1 bg-transparent font-serif text-sm outline-none placeholder:text-[#756f66]"
                                    />
                                </label>
                            </form>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <button
                                        type="button"
                                        className="flex items-center gap-2 rounded-full px-3 py-2 transition hover:bg-[var(--ob-panel)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none dark:hover:bg-[var(--ob-panel)]/10"
                                        aria-label={`Open account menu for @${user.username}`}
                                    >
                                        <span className="max-w-36 truncate font-serif text-sm">
                                            @{user.username}
                                        </span>
                                        <ChevronDown className="size-4" />
                                    </button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent
                                    className="w-64"
                                    align="end"
                                >
                                    <UserMenuContent user={user} />
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        <div className="relative mt-4">
                            <h1 className="font-serif text-[clamp(3.2rem,7vw,5.5rem)] leading-none font-black tracking-[-0.06em] text-[var(--ob-ink-strong)]">
                                Dashboard
                            </h1>
                            <p className="mt-3 font-serif text-xl text-[var(--ob-muted)] sm:text-2xl">
                                Your reading, your notes, your place.
                            </p>
                        </div>
                    </header>

                    {!user.profile_completed_at && (
                        <section className="relative z-20 mx-auto -mt-7 max-w-[1450px] px-4 sm:px-6 lg:px-7 xl:px-8">
                            <div className="flex flex-col gap-4 rounded-2xl border border-[#d8c6b2] bg-[var(--ob-panel)] p-5 shadow-[0_18px_45px_-28px_rgba(70,48,27,0.5)] sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="font-serif text-lg font-semibold text-[var(--ob-ink)]">
                                        Make your account yours
                                    </p>
                                    <p className="mt-1 max-w-2xl font-serif text-sm leading-6 text-[var(--ob-muted)]">
                                        Add your name now. We’ll introduce more
                                        optional profile details as onboarding
                                        develops.
                                    </p>
                                </div>
                                <div className="flex shrink-0 flex-wrap items-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            router.patch(
                                                '/settings/onboarding/complete',
                                            )
                                        }
                                        className="rounded-full px-4 py-2 font-serif text-sm text-[var(--ob-muted)] underline decoration-[#b7a28b] underline-offset-4 hover:text-[var(--ob-ink)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d]"
                                    >
                                        Skip for now
                                    </button>
                                    <Link
                                        href={editProfile()}
                                        className="rounded-full bg-[#a95624] px-5 py-2.5 font-serif text-sm font-semibold text-white transition hover:bg-[#8f451e] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a672d]"
                                    >
                                        Complete profile
                                    </Link>
                                </div>
                            </div>
                        </section>
                    )}

                    <main
                        className={`relative z-10 mx-auto max-w-[1450px] p-4 sm:p-6 lg:p-7 xl:p-8 ${user.profile_completed_at ? '-mt-2' : 'mt-0'}`}
                    >
                        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)]">
                            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
                                <Panel id="account" className="p-6 sm:p-7">
                                    <SectionHeading
                                        action={
                                            <Link
                                                href={editProfile()}
                                                className="flex items-center gap-2 rounded-md px-2 py-1 font-serif text-sm hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                            >
                                                <Pencil className="size-4 stroke-[1.6]" />
                                                Edit
                                            </Link>
                                        }
                                    >
                                        Account details
                                    </SectionHeading>
                                    <dl className="mt-4 divide-y divide-[var(--ob-border)] font-serif text-[15px] sm:text-base">
                                        {[
                                            ['Username', `@${user.username}`],
                                            ['Email', user.email],
                                            ['Language', 'English (UK)'],
                                            ['Theme', themeLabel],
                                        ].map(([label, value]) => (
                                            <div
                                                key={label}
                                                className="grid gap-1 py-3 sm:grid-cols-[175px_1fr] sm:gap-0"
                                            >
                                                <dt className="text-[var(--ob-ink)]">
                                                    {label}
                                                </dt>
                                                <dd className="break-words text-[var(--ob-muted)]">
                                                    {value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>
                                </Panel>

                                <Panel id="saved-items" className="p-6 sm:p-7">
                                    <SectionHeading
                                        action={
                                            savedItemsUrl ? (
                                                <Link
                                                    href={savedItemsUrl}
                                                    className="flex items-center gap-1 rounded-md px-2 py-1 font-serif text-sm text-[var(--ob-muted)] hover:bg-[var(--ob-soft)] hover:text-[var(--ob-ink-strong)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                                >
                                                    See all
                                                    <ChevronRight className="size-4" />
                                                </Link>
                                            ) : null
                                        }
                                    >
                                        Your study library
                                    </SectionHeading>
                                    <div
                                        role="tablist"
                                        aria-label="Saved item type"
                                        className="mt-4 flex flex-wrap gap-1.5 pb-1 sm:gap-2"
                                    >
                                        {savedTabs.map(
                                            ({ label, slug, icon: Icon }) => (
                                                <button
                                                    key={slug}
                                                    type="button"
                                                    role="tab"
                                                    aria-selected={
                                                        savedTab === slug
                                                    }
                                                    aria-controls="saved-items-panel"
                                                    aria-label={`${label} (${savedItemCounts[slug]})`}
                                                    onClick={() =>
                                                        loadSavedItems(slug)
                                                    }
                                                    className={`flex shrink-0 cursor-pointer items-center gap-1 rounded-xl px-2 py-2.5 font-serif text-sm transition sm:gap-2 sm:px-5 focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none ${
                                                        savedTab === slug
                                                            ? 'bg-[#1d1e1a] text-[#fffaf1]'
                                                            : 'bg-[var(--ob-soft)] hover:bg-[#e6dccd]'
                                                    }`}
                                                >
                                                    <Icon className="size-4 stroke-[1.6]" />
                                                    <span
                                                        className={
                                                            savedTab === slug
                                                                ? undefined
                                                                : 'hidden sm:inline'
                                                        }
                                                    >
                                                        {label}
                                                    </span>{' '}
                                                    ({savedItemCounts[slug]})
                                                </button>
                                            ),
                                        )}
                                    </div>
                                    <div
                                        id="saved-items-panel"
                                        role="tabpanel"
                                        aria-busy={savedItemsLoading}
                                        className={`mt-5 transition-opacity ${savedItemsLoading ? 'pointer-events-none opacity-45' : 'opacity-100'}`}
                                    >
                                        {savedTab === 'bookmarks' &&
                                            (bookmarks.length ? (
                                                <div className="divide-y divide-[#e1d9ce] border-t border-[var(--ob-border)]">
                                                    {bookmarks.map(
                                                        (bookmark) => (
                                                            <Link
                                                                key={
                                                                    bookmark.id
                                                                }
                                                                href={
                                                                    bookmark.readerUrl
                                                                }
                                                                className="group flex items-center gap-4 px-1 py-4 transition hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none sm:px-2"
                                                            >
                                                                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ob-soft)] text-[#755b34]">
                                                                    <Bookmark className="size-5 fill-current stroke-[1.4]" />
                                                                </span>
                                                                <div className="min-w-0 flex-1 font-serif">
                                                                    <p className="truncate text-lg text-[var(--ob-ink)]">
                                                                        {bookmark.title ||
                                                                            bookmark.reference}
                                                                    </p>
                                                                    <p className="mt-0.5 truncate text-sm text-[var(--ob-muted)]">
                                                                        {
                                                                            bookmark.reference
                                                                        }{' '}
                                                                        ·{' '}
                                                                        {
                                                                            bookmark.edition
                                                                        }
                                                                    </p>
                                                                </div>
                                                                {bookmark.createdAt && (
                                                                    <span className="hidden shrink-0 font-serif text-xs text-[var(--ob-muted)] sm:block">
                                                                        {
                                                                            bookmark.createdAt
                                                                        }
                                                                    </span>
                                                                )}
                                                                <ChevronRight className="size-4 shrink-0 text-[var(--ob-muted-soft)] transition group-hover:translate-x-0.5" />
                                                            </Link>
                                                        ),
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/55 px-6 text-center">
                                                    <Bookmark className="size-8 stroke-[#9b825d] stroke-[1.25]" />
                                                    <h3 className="mt-3 font-serif text-lg">
                                                        No bookmarks yet
                                                    </h3>
                                                    <p className="mt-1 max-w-sm font-serif text-sm leading-6 text-[var(--ob-muted)]">
                                                        Save a passage from the
                                                        reader and it will
                                                        appear here.
                                                    </p>
                                                    <Link
                                                        href="/read/JHN/1"
                                                        className="mt-4 rounded-full bg-[var(--ob-soft)] px-5 py-2 font-serif text-sm hover:bg-[var(--ob-soft)]"
                                                    >
                                                        Start reading
                                                    </Link>
                                                </div>
                                            ))}
                                        {savedTab === 'highlights' &&
                                            (highlights.length ? (
                                                <div className="divide-y divide-[#e1d9ce] border-t border-[var(--ob-border)]">
                                                    {highlights.map(
                                                        (highlight) => (
                                                            <Link
                                                                key={
                                                                    highlight.id
                                                                }
                                                                href={
                                                                    highlight.readerUrl
                                                                }
                                                                className="group flex items-center gap-4 px-1 py-4 transition hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none sm:px-2"
                                                            >
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="size-11 shrink-0 rounded-xl"
                                                                    style={{
                                                                        backgroundColor:
                                                                            highlightColours[
                                                                                highlight
                                                                                    .color
                                                                            ],
                                                                    }}
                                                                />
                                                                <div className="min-w-0 flex-1 font-serif">
                                                                    <p className="truncate text-lg text-[var(--ob-ink)]">
                                                                        “
                                                                        {
                                                                            highlight.selectedText
                                                                        }
                                                                        ”
                                                                    </p>
                                                                    <p className="mt-0.5 truncate text-sm text-[var(--ob-muted)]">
                                                                        {
                                                                            highlight.reference
                                                                        }{' '}
                                                                        ·{' '}
                                                                        {
                                                                            highlight.edition
                                                                        }
                                                                    </p>
                                                                    {highlightLabels[
                                                                        highlight
                                                                            .color
                                                                    ] && (
                                                                        <span className="mt-2 inline-flex rounded-full bg-[var(--ob-soft)] px-2.5 py-1 font-sans text-[0.65rem] font-semibold text-[var(--ob-muted)]">
                                                                            {
                                                                                highlightLabels[
                                                                                    highlight
                                                                                        .color
                                                                                ]
                                                                            }
                                                                        </span>
                                                                    )}
                                                                </div>
                                                                {highlight.createdAt && (
                                                                    <span className="hidden shrink-0 font-serif text-xs text-[var(--ob-muted)] sm:block">
                                                                        {
                                                                            highlight.createdAt
                                                                        }
                                                                    </span>
                                                                )}
                                                                <ChevronRight className="size-4 shrink-0 text-[var(--ob-muted-soft)] transition group-hover:translate-x-0.5" />
                                                            </Link>
                                                        ),
                                                    )}
                                                </div>
                                            ) : (
                                                <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/55 px-6 text-center">
                                                    <Highlighter className="size-8 stroke-[#9b825d] stroke-[1.25]" />
                                                    <h3 className="mt-3 font-serif text-lg">
                                                        No highlights yet
                                                    </h3>
                                                    <p className="mt-1 max-w-sm font-serif text-sm leading-6 text-[var(--ob-muted)]">
                                                        Select words in the
                                                        reader and choose a
                                                        colour to save a
                                                        highlight.
                                                    </p>
                                                </div>
                                            ))}
                                        {savedTab === 'notes' &&
                                            (notes.length ? (
                                                <div className="divide-y divide-[#e1d9ce] border-t border-[var(--ob-border)]">
                                                    {notes.map((note) => (
                                                        <article
                                                            key={note.id}
                                                            className="group flex items-center gap-2 px-1 py-1 transition hover:bg-[var(--ob-soft)] sm:px-2"
                                                        >
                                                            <Link
                                                                href={
                                                                    note.noteUrl
                                                                }
                                                                className="flex min-w-0 flex-1 items-center gap-4 rounded-lg py-3 focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                                            >
                                                                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[var(--ob-soft)] text-[#755b34]">
                                                                    <FileText className="size-5 stroke-[1.4]" />
                                                                </span>
                                                                <div className="min-w-0 flex-1 font-serif">
                                                                    <p className="truncate text-lg text-[var(--ob-ink)]">
                                                                        {
                                                                            note.title
                                                                        }
                                                                    </p>
                                                                    <p className="mt-0.5 truncate text-sm text-[var(--ob-muted)]">
                                                                        {
                                                                            note.reference
                                                                        }{' '}
                                                                        ·{' '}
                                                                        {
                                                                            note.edition
                                                                        }
                                                                    </p>
                                                                </div>
                                                                {note.updatedAt && (
                                                                    <span className="hidden shrink-0 font-serif text-xs text-[var(--ob-muted)] sm:block">
                                                                        {
                                                                            note.updatedAt
                                                                        }
                                                                    </span>
                                                                )}
                                                                <ChevronRight className="size-4 shrink-0 text-[var(--ob-muted-soft)] transition group-hover:translate-x-0.5" />
                                                            </Link>
                                                            <Link
                                                                href={
                                                                    note.editUrl
                                                                }
                                                                aria-label={`Edit ${note.title}`}
                                                                className="inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-2 font-serif text-sm text-[var(--ob-muted)] hover:bg-[var(--ob-soft)] hover:text-[var(--ob-ink)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                                            >
                                                                <Pencil className="size-4" />
                                                                <span className="hidden lg:inline">
                                                                    Edit
                                                                </span>
                                                            </Link>
                                                        </article>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="flex min-h-52 flex-col items-center justify-center rounded-xl border border-dashed border-[var(--ob-border-strong)] bg-[var(--ob-soft)]/55 px-6 text-center">
                                                    <FileText className="size-8 stroke-[#9b825d] stroke-[1.25]" />
                                                    <h3 className="mt-3 font-serif text-lg">
                                                        No notes yet
                                                    </h3>
                                                    <p className="mt-1 max-w-sm font-serif text-sm leading-6 text-[var(--ob-muted)]">
                                                        Add a note beside a
                                                        verse or section, or
                                                        attach one to selected
                                                        text.
                                                    </p>
                                                    <Link
                                                        href="/read/JHN/1"
                                                        className="mt-4 rounded-full bg-[var(--ob-soft)] px-5 py-2 font-serif text-sm hover:bg-[var(--ob-soft)]"
                                                    >
                                                        Start reading
                                                    </Link>
                                                </div>
                                            ))}
                                        {savedItems.lastPage > 1 && (
                                            <nav
                                                aria-label={`${savedTab} pagination`}
                                                className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--ob-border)] pt-4"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={
                                                        savedItems.currentPage ===
                                                            1 ||
                                                        savedItemsLoading
                                                    }
                                                    onClick={() =>
                                                        loadSavedItems(
                                                            savedTab,
                                                            savedItems.currentPage -
                                                                1,
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-full bg-[var(--ob-soft)] px-4 py-2 font-serif text-sm transition hover:bg-[var(--ob-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    Previous
                                                </button>
                                                <span className="font-serif text-sm text-[var(--ob-muted)]">
                                                    Page{' '}
                                                    {savedItems.currentPage} of{' '}
                                                    {savedItems.lastPage}
                                                </span>
                                                <button
                                                    type="button"
                                                    disabled={
                                                        savedItems.currentPage ===
                                                            savedItems.lastPage ||
                                                        savedItemsLoading
                                                    }
                                                    onClick={() =>
                                                        loadSavedItems(
                                                            savedTab,
                                                            savedItems.currentPage +
                                                                1,
                                                        )
                                                    }
                                                    className="cursor-pointer rounded-full bg-[var(--ob-soft)] px-4 py-2 font-serif text-sm transition hover:bg-[var(--ob-soft)] disabled:cursor-not-allowed disabled:opacity-45"
                                                >
                                                    Next
                                                </button>
                                            </nav>
                                        )}
                                    </div>
                                </Panel>
                            </div>

                            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-4">
                                <Panel className="p-6">
                                    <SectionHeading
                                        action={
                                            recentPassageCount ? (
                                                <div className="flex items-center gap-4 font-serif text-sm">
                                                    <Link
                                                        href="/history"
                                                        className="font-semibold text-[#8f4b27] underline decoration-[#c99a78] underline-offset-4 hover:text-[#6f351c]"
                                                    >
                                                        View all
                                                    </Link>
                                                </div>
                                            ) : (
                                                <span className="font-serif text-sm text-[var(--ob-muted)]">
                                                    No history yet
                                                </span>
                                            )
                                        }
                                    >
                                        Recently viewed
                                    </SectionHeading>
                                    {recentPassages.length ? (
                                        <div className="mt-4 divide-y divide-[#e5ded4]">
                                            {recentPassages.map((passage) => {
                                                const gradient =
                                                    getBookGradient(
                                                        passage.bookCode,
                                                    );

                                                return (
                                                    <Link
                                                        key={passage.id}
                                                        href={passage.readerUrl}
                                                        className="group flex items-center gap-3 rounded-xl px-2 py-3 transition hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                                    >
                                                        <span
                                                            aria-hidden="true"
                                                            className="h-12 w-16 shrink-0 rounded-lg shadow-sm"
                                                            style={{
                                                                backgroundColor:
                                                                    gradient.backgroundColor,
                                                                backgroundImage:
                                                                    gradient.backgroundImage,
                                                            }}
                                                        />
                                                        <span className="min-w-0 flex-1 font-serif">
                                                            <span className="block truncate text-base font-semibold text-[var(--ob-ink-strong)] group-hover:underline">
                                                                {
                                                                    passage.reference
                                                                }
                                                            </span>
                                                            <span className="mt-0.5 block truncate text-sm text-[var(--ob-muted)]">
                                                                {passage.detail}
                                                                {passage.lastViewedAt
                                                                    ? ` · ${passage.lastViewedAt}`
                                                                    : ''}
                                                            </span>
                                                        </span>
                                                        <ChevronRight className="size-4 shrink-0 text-[var(--ob-muted)]" />
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <Link
                                            href="/read/JHN/1"
                                            className="mt-5 flex items-center gap-4 rounded-xl border border-[#e5ded4] p-3 transition hover:bg-[var(--ob-soft)] focus-visible:ring-2 focus-visible:ring-[#9a672d] focus-visible:outline-none"
                                        >
                                            <img
                                                src="/images/scripture/john-olive-branch.png"
                                                alt=""
                                                className="h-16 w-24 rounded-lg object-cover"
                                            />
                                            <div className="min-w-0 font-serif">
                                                <p className="text-base">
                                                    Begin with John
                                                </p>
                                                <p className="mt-1 truncate text-sm text-[var(--ob-muted)]">
                                                    The Word becomes flesh
                                                </p>
                                            </div>
                                            <ChevronRight className="ml-auto size-4 shrink-0" />
                                        </Link>
                                    )}
                                </Panel>

                                <Panel
                                    id="subscription"
                                    className="scroll-mt-24 p-6"
                                >
                                    <SectionHeading>
                                        Subscription
                                    </SectionHeading>
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                                        <div>
                                            <p className="font-serif font-semibold">
                                                Free plan
                                            </p>
                                            <p className="mt-1 text-sm text-[var(--ob-muted)]">
                                                Plus adds notes, highlights, and
                                                study tools for {plusPrice}
                                                /month.
                                            </p>
                                        </div>
                                        <Link
                                            href="/subscription/checkout"
                                            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--ob-border-strong)] px-4 text-sm font-semibold transition-colors hover:bg-[var(--ob-soft)] focus-visible:outline-2 focus-visible:outline-offset-4"
                                        >
                                            View Plus
                                            <ChevronRight
                                                aria-hidden="true"
                                                className="size-4"
                                            />
                                        </Link>
                                    </div>
                                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ob-border)] pt-4">
                                        <p className="text-sm text-[var(--ob-muted)]">
                                            Billing management will be available
                                            when Plus checkout opens.
                                        </p>
                                        <button
                                            type="button"
                                            disabled
                                            className="min-h-11 rounded-full bg-[var(--ob-soft)] px-4 text-sm font-semibold text-[var(--ob-muted)]"
                                        >
                                            Manage billing
                                        </button>
                                    </div>
                                </Panel>

                                <Panel id="preferences" className="p-6">
                                    <SectionHeading>Preferences</SectionHeading>
                                    <div className="mt-4 grid sm:grid-cols-2">
                                        <div className="flex items-center gap-3 border-b border-[var(--ob-border)] py-4 pr-3 sm:border-r">
                                            <BookOpen className="size-6 stroke-[1.4]" />
                                            <div className="min-w-0 flex-1 font-serif">
                                                <p className="text-sm">
                                                    Default translation
                                                </p>
                                                <CustomSelect
                                                    label="Default translation"
                                                    value={defaultEditionSlug}
                                                    options={availableEditions.map(
                                                        (available) => ({
                                                            value: available.slug,
                                                            label: `${available.name} (${available.abbreviation})`,
                                                        }),
                                                    )}
                                                    onChange={(translation) =>
                                                        router.patch(
                                                            '/settings/default-translation',
                                                            { translation },
                                                            {
                                                                preserveScroll: true,
                                                            },
                                                        )
                                                    }
                                                    className="mt-1"
                                                    triggerClassName="!border-0 !bg-transparent !p-0 !text-xs !text-[var(--ob-muted)] !shadow-none focus-visible:!ring-0"
                                                />
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3 border-b border-[var(--ob-border)] py-4 sm:pl-4">
                                            <span className="font-serif text-2xl">
                                                Aa
                                            </span>
                                            <div className="min-w-0 flex-1 font-serif">
                                                <p className="text-sm">
                                                    Text size
                                                </p>
                                                <CustomSelect
                                                    label="Reader text size"
                                                    value={typography.fontSize}
                                                    options={[
                                                        {
                                                            value: 'small',
                                                            label: 'Small',
                                                        },
                                                        {
                                                            value: 'medium',
                                                            label: 'Medium',
                                                        },
                                                        {
                                                            value: 'large',
                                                            label: 'Large',
                                                        },
                                                    ]}
                                                    onChange={(value) =>
                                                        updateTypography(
                                                            'fontSize',
                                                            value as typeof typography.fontSize,
                                                        )
                                                    }
                                                    className="mt-1"
                                                    triggerClassName="!border-0 !bg-transparent !p-0 !text-xs !text-[var(--ob-muted)] !shadow-none focus-visible:!ring-0"
                                                />
                                            </div>
                                        </div>
                                        <div className="col-span-full flex items-center gap-3 py-4">
                                            <Settings2 className="size-6 stroke-[1.4]" />
                                            <div className="min-w-0 flex-1 font-serif">
                                                <p className="text-sm">Theme</p>
                                                <AppearanceTabs className="mt-2" />
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 border-t border-[var(--ob-border)] py-4">
                                        <Type
                                            aria-hidden="true"
                                            className="size-6 shrink-0 stroke-[1.4]"
                                        />
                                        <div className="min-w-0 flex-1 font-serif">
                                            <p
                                                id="osb-fonts-label"
                                                className="text-sm"
                                            >
                                                OSB Fonts
                                            </p>
                                            <p
                                                id="osb-fonts-description"
                                                className="mt-0.5 text-xs leading-5 text-[var(--ob-muted)]"
                                            >
                                                Use Open Source Bible fonts for
                                                headings and interface text.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={osbFonts}
                                            aria-labelledby="osb-fonts-label"
                                            aria-describedby="osb-fonts-description"
                                            disabled={osbFontsSaving}
                                            onClick={toggleOsbFonts}
                                            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition focus-visible:ring-2 focus-visible:ring-[#805a36]/45 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 ${osbFonts ? 'border-[#704827] bg-[#805a36]' : 'border-[#c8beb1] bg-[var(--ob-border-strong)]'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform ${osbFonts ? 'translate-x-[1.375rem]' : 'translate-x-0'}`}
                                            />
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3 border-t border-[var(--ob-border)] py-4">
                                        <Quote className="size-6 shrink-0 stroke-[1.4] text-[#a33a32]" />
                                        <div className="min-w-0 flex-1 font-serif">
                                            <p className="text-sm">
                                                Words of Jesus
                                            </p>
                                            <p className="mt-0.5 text-xs leading-5 text-[var(--ob-muted)]">
                                                Use red lettering where the
                                                translation provides it.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={redLetterWordsEnabled}
                                            aria-label="Show the words of Jesus in red"
                                            disabled={redLetterWordsSaving}
                                            onClick={toggleRedLetterWords}
                                            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition focus-visible:ring-2 focus-visible:ring-[#a33a32]/45 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 ${redLetterWordsEnabled ? 'border-[#8f302b] bg-[#a33a32]' : 'border-[#c8beb1] bg-[var(--ob-border-strong)]'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform ${redLetterWordsEnabled ? 'translate-x-[1.375rem]' : 'translate-x-0'}`}
                                            />
                                        </button>
                                    </div>
                                    <div className="flex items-center gap-3 border-t border-[var(--ob-border)] py-4">
                                        <AlephIcon className="size-6 shrink-0 text-[#805a36]" />
                                        <div className="min-w-0 flex-1 font-serif">
                                            <p className="text-sm">
                                                Original-language tools
                                            </p>
                                            <p className="mt-0.5 text-xs leading-5 text-[var(--ob-muted)]">
                                                Make words with Hebrew or Greek
                                                study data interactive.
                                            </p>
                                        </div>
                                        <button
                                            type="button"
                                            role="switch"
                                            aria-checked={
                                                originalLanguageToolsEnabled
                                            }
                                            aria-label="Enable original-language word study tools"
                                            disabled={
                                                originalLanguageToolsSaving
                                            }
                                            onClick={
                                                toggleOriginalLanguageTools
                                            }
                                            className={`relative h-7 w-12 shrink-0 cursor-pointer rounded-full border transition focus-visible:ring-2 focus-visible:ring-[#805a36]/45 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60 ${originalLanguageToolsEnabled ? 'border-[#704827] bg-[#805a36]' : 'border-[#c8beb1] bg-[var(--ob-border-strong)]'}`}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={`absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform ${originalLanguageToolsEnabled ? 'translate-x-[1.375rem]' : 'translate-x-0'}`}
                                            />
                                        </button>
                                    </div>
                                    <form
                                        className="mt-2 border-t border-[var(--ob-border)] pt-5"
                                        onSubmit={(event) => {
                                            event.preventDefault();
                                            saveHighlightLabels();
                                        }}
                                    >
                                        <div>
                                            <div>
                                                <h3 className="font-serif text-base font-semibold">
                                                    Highlight labels
                                                </h3>
                                                <p className="mt-1 max-w-md font-serif text-xs leading-5 text-[var(--ob-muted)]">
                                                    Click any label below to
                                                    give the colour a meaningful
                                                    name. These names appear
                                                    when choosing and reviewing
                                                    highlights.
                                                </p>
                                            </div>
                                        </div>
                                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                            {(
                                                [
                                                    ['yellow', 'Gold'],
                                                    ['green', 'Green'],
                                                    ['blue', 'Blue'],
                                                    ['rose', 'Red'],
                                                ] as const
                                            ).map(([colour, fallback]) => (
                                                <label
                                                    key={colour}
                                                    className="flex items-center gap-3 rounded-xl border border-[var(--ob-border)] bg-[var(--ob-panel)]/55 px-3 py-2.5"
                                                >
                                                    <span
                                                        aria-hidden="true"
                                                        className="size-7 shrink-0 rounded-lg"
                                                        style={{
                                                            backgroundColor:
                                                                highlightColours[
                                                                    colour
                                                                ],
                                                        }}
                                                    />
                                                    <span className="sr-only">
                                                        Label for {fallback}{' '}
                                                        highlights
                                                    </span>
                                                    <input
                                                        ref={
                                                            colour === 'yellow'
                                                                ? firstHighlightLabelRef
                                                                : undefined
                                                        }
                                                        value={
                                                            editableHighlightLabels[
                                                                colour
                                                            ]
                                                        }
                                                        onBlur={() => {
                                                            if (
                                                                editableHighlightLabels[
                                                                    colour
                                                                ].trim() !== ''
                                                            ) {
                                                                return;
                                                            }

                                                            setEditableHighlightLabels(
                                                                (current) => ({
                                                                    ...current,
                                                                    [colour]:
                                                                        highlightLabels[
                                                                            colour
                                                                        ],
                                                                }),
                                                            );
                                                        }}
                                                        onChange={(event) =>
                                                            setEditableHighlightLabels(
                                                                (current) => ({
                                                                    ...current,
                                                                    [colour]:
                                                                        event
                                                                            .target
                                                                            .value,
                                                                }),
                                                            )
                                                        }
                                                        maxLength={48}
                                                        placeholder={`${fallback} label`}
                                                        className="min-w-0 flex-1 bg-transparent font-serif text-sm outline-none placeholder:text-[#9a9287] focus-visible:border-b focus-visible:border-[#3f6b50]"
                                                    />
                                                </label>
                                            ))}
                                        </div>
                                        <div className="mt-4 flex justify-end">
                                            <button
                                                type="submit"
                                                disabled={highlightLabelsSaving}
                                                className="inline-flex cursor-pointer items-center gap-2 rounded-full bg-[#3f6b50] px-4 py-2 font-serif text-sm font-semibold text-white transition hover:bg-[#345a43] focus-visible:ring-2 focus-visible:ring-[#3f6b50] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-wait disabled:opacity-60"
                                            >
                                                <Save className="size-4" />
                                                {highlightLabelsSaving
                                                    ? 'Saving…'
                                                    : 'Save labels'}
                                            </button>
                                        </div>
                                    </form>
                                </Panel>

                                <Panel>
                                    <Link
                                        href={logout()}
                                        as="button"
                                        className="flex w-full items-center gap-4 rounded-2xl px-7 py-6 font-serif text-lg text-[#a33b20] transition hover:bg-[#fff7ee] focus-visible:ring-2 focus-visible:ring-[#a33b20] focus-visible:outline-none"
                                    >
                                        <LogOut className="size-5 stroke-[1.5]" />
                                        Sign out
                                    </Link>
                                </Panel>
                            </div>
                        </div>
                    </main>
                </div>
            </SavedItemsPageShell>
        </>
    );
}
