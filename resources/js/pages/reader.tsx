import { login } from '@/routes';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    Bookmark,
    BookOpen,
    Check,
    ChevronDown,
    Columns2,
    Highlighter,
    List,
    Link as LinkIcon,
    Maximize2,
    Menu,
    Minimize2,
    MoreHorizontal,
    NotebookPen,
    Pencil,
    Plus,
    Save,
    Search,
    Settings,
    Trash2,
    Unlink,
    X,
} from 'lucide-react';
import {
    Fragment,
    type CSSProperties,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
    type WheelEvent as ReactWheelEvent,
    useCallback,
    useEffect,
    useEffectEvent,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { getBookGradient } from '@/lib/book-gradients';
import { PassagePicker } from '@/features/reader/passage-picker';
import { getCanonicalBookMetadata } from '@/lib/book-metadata';
import { serialiseStructuredData } from '@/lib/seo';
import { loadScriptureChapter } from '@/lib/scripture-chapter-cache';
import type {
    InlineNode,
    NoteFieldNode,
    NoteNode,
} from '@open-bible/usfm-parser';
import { toast } from 'sonner';
import NoteEditor from '@/components/note-editor';
import NoteTagsInput from '@/components/note-tags-input';
import CustomSelect from '@/components/custom-select';
import {
    Sheet,
    SheetContent,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { useReaderScripture } from '@/features/reader/use-reader-scripture';
import { useReaderPreferences } from '@/features/reader/use-reader-preferences';
import {
    ParallelPassageDrawer,
    ParallelPassageLinks,
    type ParallelPassage,
} from '@/features/reader/parallel-passage';
import { ReaderLibrary } from '@/features/reader/reader-library';
import {
    FilledHighlighter,
    NoteMarker,
    PreferenceSelect,
    ReaderTextSkeleton,
    SwapTranslationsIcon,
    TypographyChoice,
    notePreview,
} from '@/features/reader/reader-ui';
import {
    captureHighlightSelection,
    textOffset,
} from '@/features/reader/selection-ranges';
import {
    useReaderHighlights,
    useReaderParallax,
} from '@/features/reader/use-reader-effects';
import type {
    ChapterBookmark,
    FootnotePreview,
    HighlightColor,
    NoteAnchor,
    NoteAnchorType,
    PendingHighlight,
    ReaderProps,
    ScriptureArtwork,
    ScriptureHighlight,
    ScriptureNote,
    SelectionNotePreview,
    WordStudyEntry,
    WordStudyPreview,
} from '@/features/reader/types';
import {
    chapterContent,
    chapterOutline,
    comparisonRows,
    focusedReadingItems,
    inlinePlainText,
    isMajorHeading,
    readingHeadingLayoutClass,
    readingItems,
    type OutlineItem,
    type ReadingItem,
} from '@/features/reader/scripture-content';

const highlightColors: Array<{
    value: HighlightColor;
    label: string;
    className: string;
}> = [
    { value: 'yellow', label: 'Golden yellow', className: 'bg-[#e8c968]' },
    { value: 'green', label: 'Sage green', className: 'bg-[#9fbd92]' },
    { value: 'blue', label: 'Soft blue', className: 'bg-[#91b8cb]' },
    { value: 'rose', label: 'Dusty rose', className: 'bg-[#d8a0a0]' },
];
const highlightColorValues = highlightColors.map(({ value }) => value);

const chapterNavigationPositionKey =
    'open-bible:chapter-navigation-reader-docked';
const chapterNavigationLockKey = 'chapterNavigationLock';

function beginChapterNavigation(): string | undefined {
    const root = window.document.documentElement;
    if (root.dataset[chapterNavigationLockKey]) return undefined;

    const token = `${Date.now()}-${Math.random()}`;
    root.dataset[chapterNavigationLockKey] = token;
    window.setTimeout(() => releaseChapterNavigation(token), 3_000);

    return token;
}

function releaseChapterNavigation(token?: string): void {
    const root = window.document.documentElement;
    if (token && root.dataset[chapterNavigationLockKey] !== token) return;
    delete root.dataset[chapterNavigationLockKey];
}

function defaultChapterArtwork(artworks: ScriptureArtwork[], chapter: string) {
    return (
        artworks.find(
            ({ reference }) =>
                reference.chapter === chapter &&
                !reference.sectionKey &&
                !reference.verseStart &&
                !reference.verseEnd,
        ) ??
        artworks.find(
            ({ reference }) =>
                reference.chapter == null &&
                !reference.sectionKey &&
                !reference.verseStart &&
                !reference.verseEnd,
        )
    );
}

function noteText(fields: NoteFieldNode[]): string {
    return fields
        .flatMap((field) => field.children)
        .filter((node) => node.type === 'text')
        .map((node) => node.value)
        .join(' ');
}

function noteBodyText(fields: NoteFieldNode[]): string {
    return noteText(
        fields.filter((field) => field.style !== 'fr' && field.style !== 'xo'),
    );
}

function crossReferenceTargets(
    note: NoteNode,
    books: ReaderProps['libraryBooks'],
    translation: string,
    fallbackBookCode: string,
): Array<{
    label: string;
    href: string;
    bookCode: string;
    chapter: string;
    verseStart: string;
    verseEnd?: string;
}> {
    if (note.style !== 'x') return [];
    const raw = noteText(note.children.filter((field) => field.style === 'xt'));
    let activeBook = books.find((book) => book.code === fallbackBookCode);

    return raw.split(/\s*;\s*/u).flatMap((part) => {
        const named = part.match(
            /^(.+?)\s+(\d+):(\d+[a-z]?)(?:[-–](\d+[a-z]?))?$/iu,
        );
        const local = part.match(/^(\d+):(\d+[a-z]?)(?:[-–](\d+[a-z]?))?$/iu);
        if (named) {
            const normalisedName = named[1]!
                .toLowerCase()
                .replace(/[^a-z0-9]/gu, '');
            activeBook = books.find(
                (book) =>
                    book.name.toLowerCase().replace(/[^a-z0-9]/gu, '') ===
                    normalisedName,
            );
        }
        const match = named ?? local;
        if (!match || !activeBook) return [];
        const chapter = named ? named[2]! : match[1]!;
        const verseStart = named ? named[3]! : match[2]!;
        const verseEnd = named ? named[4] : match[3];
        const verses = verseEnd ? `${verseStart}-${verseEnd}` : verseStart;

        return [
            {
                label: `${activeBook.name} ${chapter}:${verseStart}${verseEnd ? `–${verseEnd}` : ''}`,
                href: `/read/${activeBook.code}/${chapter}?translation=${translation}&verses=${verses}`,
                bookCode: activeBook.code,
                chapter,
                verseStart,
                verseEnd,
            },
        ];
    });
}

type CrossReferenceTarget = ReturnType<typeof crossReferenceTargets>[number];

function CrossReferenceIcon(): ReactNode {
    return (
        <svg
            aria-hidden="true"
            viewBox="0 0 16 16"
            className="size-[0.9em]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M5 11 11 5" />
            <path d="M7.5 5H11v3.5" />
        </svg>
    );
}

function CrossReferenceTargetRow({
    target,
    translation,
}: {
    target: CrossReferenceTarget;
    translation: string;
}): ReactNode {
    const [preview, setPreview] = useState('Loading passage…');

    useEffect(() => {
        let active = true;
        const url = `/api/v1/editions/${encodeURIComponent(translation)}/books/${encodeURIComponent(target.bookCode)}/chapters/${encodeURIComponent(target.chapter)}`;
        loadScriptureChapter(url)
            .then(({ document }) => {
                const verses = readingItems(
                    chapterContent(document, target.chapter),
                ).filter(
                    (item): item is Extract<ReadingItem, { kind: 'verse' }> =>
                        item.kind === 'verse',
                );
                const start = verses.findIndex(
                    (verse) => verse.number === target.verseStart,
                );
                const end = target.verseEnd
                    ? verses.findIndex(
                          (verse) => verse.number === target.verseEnd,
                      )
                    : start;
                const selected =
                    start === -1
                        ? []
                        : verses.slice(start, Math.max(start, end) + 1);
                const words = selected
                    .map((verse) => inlinePlainText(verse.content))
                    .join(' ')
                    .split(/\s+/u)
                    .filter(Boolean);
                const excerpt = words.slice(0, 5).join(' ');
                if (active)
                    setPreview(
                        excerpt
                            ? `${excerpt}${words.length > 5 ? '...' : ''}`
                            : 'Passage preview unavailable',
                    );
            })
            .catch(() => {
                if (active) setPreview('Passage preview unavailable');
            });

        return () => {
            active = false;
        };
    }, [target, translation]);

    return (
        <div className="flex min-w-0 items-center gap-2.5">
            <Link
                href={target.href}
                className="shrink-0 rounded-full border border-[#d8cab8] bg-[#f6eee2] px-3 py-1.5 font-serif text-sm font-semibold text-[#7b4728] transition hover:border-[#b98555] hover:bg-[#efe0cd] focus-visible:outline-2 focus-visible:outline-[#9a5428]"
            >
                {target.label}
            </Link>
            <span className="min-w-0 whitespace-nowrap font-serif text-sm text-stone-600">
                {preview}
            </span>
        </div>
    );
}

function inlineNotes(nodes: InlineNode[]): NoteNode[] {
    return nodes.flatMap((node) => {
        if (node.type === 'note') return [node];
        if (node.type === 'inline') return inlineNotes(node.children);
        return [];
    });
}

function renderInline(
    node: InlineNode,
    onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
    onStrongWordClick?: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void,
): ReactNode {
    switch (node.type) {
        case 'text':
            return node.value;
        case 'verseStart':
            return null;
        case 'inline': {
            const content = node.children.map((child) => (
                <Fragment key={child.id}>
                    {renderInline(child, onFootnoteClick, onStrongWordClick)}
                </Fragment>
            ));
            if (node.style === 'nd')
                return (
                    <span className="font-semibold uppercase">{content}</span>
                );
            if (
                node.style === 'em' ||
                node.style === 'it' ||
                node.style === 'add' ||
                node.style === 'qs'
            )
                return <em>{content}</em>;
            if (node.style === 'wj' || node.style === '+wj')
                return <span data-words-of-jesus>{content}</span>;
            if (
                (node.style === 'w' || node.style === '+w') &&
                onStrongWordClick
            ) {
                const strong = node.attributes?.strong
                    ?.match(/[GH][0-9]{1,5}/i)?.[0]
                    .toUpperCase()
                    .replace(/^([GH])0+(?=\d)/u, '$1');
                if (strong) {
                    const surface = inlinePlainText(node.children);
                    return (
                        <span
                            role="button"
                            tabIndex={0}
                            data-strong-word-trigger
                            aria-label={`Study ${surface}, Strong’s ${strong.toUpperCase()}`}
                            onClick={(event) => {
                                if (
                                    window.getSelection()?.isCollapsed === false
                                )
                                    return;
                                onStrongWordClick(
                                    strong.toUpperCase(),
                                    surface,
                                    event.currentTarget,
                                );
                            }}
                            onKeyDown={(event) => {
                                if (event.key !== 'Enter' && event.key !== ' ')
                                    return;
                                event.preventDefault();
                                onStrongWordClick(
                                    strong.toUpperCase(),
                                    surface,
                                    event.currentTarget,
                                );
                            }}
                            className="cursor-help select-text rounded-t-sm border-b border-dotted border-[var(--reader-accent)]/70 text-inherit transition-colors hover:bg-[var(--reader-accent)]/10 focus-visible:bg-[var(--reader-accent)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                        >
                            {content}
                        </span>
                    );
                }
            }
            return <span>{content}</span>;
        }
        case 'note': {
            const crossReference = node.style === 'x';
            return (
                <button
                    type="button"
                    data-footnote-trigger
                    aria-label={`${crossReference ? 'Cross references' : 'Footnote'}: ${noteText(node.children)}`}
                    aria-haspopup="dialog"
                    onClick={(event) =>
                        onFootnoteClick?.(node, event.currentTarget)
                    }
                    className="mx-0.5 inline-grid cursor-pointer place-items-center rounded-sm align-super font-serif text-[0.82em] leading-none font-black text-[var(--reader-accent)] transition-transform hover:scale-115 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                >
                    {crossReference ? (
                        <CrossReferenceIcon />
                    ) : node.caller === '+' ? (
                        '†'
                    ) : (
                        (node.caller ?? '†')
                    )}
                </button>
            );
        }
        case 'unknown':
            return node.value ?? null;
    }
}

function renderInlineSequence(
    nodes: InlineNode[],
    onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
    onStrongWordClick?: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void,
): ReactNode {
    return nodes.map((node, index) => {
        const previous = nodes[index - 1];
        const needsSpace =
            index > 0 &&
            previous?.type === 'text' &&
            node.type === 'text' &&
            !/\s$/.test(previous.value) &&
            !/^[\s,.;:!?)]/.test(node.value);

        return (
            <Fragment key={node.id}>
                {needsSpace && ' '}
                {renderInline(node, onFootnoteClick, onStrongWordClick)}
            </Fragment>
        );
    });
}

function renderVerseContent(
    nodes: InlineNode[],
    onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
    onStrongWordClick?: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void,
): ReactNode {
    const notes = inlineNotes(nodes);
    if (inlinePlainText(nodes) || notes.length === 0) {
        return renderInlineSequence(nodes, onFootnoteClick, onStrongWordClick);
    }

    return notes.map((note) => (
        <span
            key={note.id}
            className="block border-l-2 border-[var(--reader-accent)]/45 pl-3 font-sans text-[0.72em] leading-relaxed italic opacity-75"
        >
            <span className="mr-1.5 font-semibold not-italic">
                Textual note:
            </span>
            {noteBodyText(note.children)}
        </span>
    ));
}

function verseSegmentClass(style: string, index: number): string {
    if (/^q(?:1)?$/u.test(style)) return 'block';
    if (/^(?:q2|qm2)$/u.test(style)) return 'block ps-5 sm:ps-7';
    if (/^(?:q3|qm3)$/u.test(style)) return 'block ps-10 sm:ps-14';
    if (/^(?:q4|qm4)$/u.test(style)) return 'block ps-14 sm:ps-20';
    if (style === 'qr') return 'block text-end italic';
    if (/^li/u.test(style))
        return 'relative block ps-5 before:absolute before:start-1 before:content-["•"]';
    if (/^(?:pi\d*|mi)$/u.test(style)) return 'block ps-5 sm:ps-7';
    if (index > 0 && /^(?:p|m|nb)$/u.test(style)) return 'mt-3 block';
    return index > 0 ? 'block' : '';
}

function headingTextClass(
    heading: Extract<ReadingItem, { kind: 'heading' }>,
    mutedClass: string,
): string {
    if (heading.style === 'd')
        return `font-serif text-base leading-relaxed italic ${mutedClass}`;
    if (heading.style === 'sp')
        return 'font-serif text-sm font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase';
    if (isMajorHeading(heading))
        return 'font-serif text-2xl leading-tight font-semibold tracking-[-0.025em]';
    return `font-sans text-[0.68rem] font-semibold tracking-[0.29em] uppercase ${mutedClass}`;
}

function renderStyledSegments(
    key: string,
    content: InlineNode[],
    segments: Array<{ style: string; content: InlineNode[] }>,
    onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
    onStrongWordClick?: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void,
): ReactNode {
    const meaningfulSegments = segments.filter(
        (segment) => segment.content.length > 0,
    );
    if (meaningfulSegments.length === 0) {
        return renderVerseContent(content, onFootnoteClick, onStrongWordClick);
    }

    return meaningfulSegments.map((segment, index) => (
        <span
            key={`${key}-${segment.style}-${index}`}
            data-usfm-style={segment.style}
            className={verseSegmentClass(segment.style, index)}
        >
            {renderVerseContent(
                segment.content,
                onFootnoteClick,
                onStrongWordClick,
            )}
        </span>
    ));
}

function renderStyledVerseContent(
    verse: Extract<ReadingItem, { kind: 'verse' }>,
    onFootnoteClick?: (note: NoteNode, trigger: HTMLButtonElement) => void,
    onStrongWordClick?: (
        strong: string,
        surface: string,
        trigger: HTMLElement,
    ) => void,
): ReactNode {
    return renderStyledSegments(
        verse.key,
        verse.content,
        verse.segments,
        onFootnoteClick,
        onStrongWordClick,
    );
}

function renderOccurrenceText(text: string, matches: string[]): ReactNode {
    const terms = [...matches]
        .filter(Boolean)
        .sort((left, right) => right.length - left.length);
    if (!terms.length) return text;

    const expression = new RegExp(
        `(${terms
            .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
            .join('|')})`,
        'giu',
    );

    return text.split(expression).map((part, index) =>
        terms.some((term) => term.toLowerCase() === part.toLowerCase()) ? (
            <mark
                key={`${part}-${index}`}
                className="rounded-sm bg-[#f0d7b8] px-0.5 text-inherit"
            >
                {part}
            </mark>
        ) : (
            part
        ),
    );
}

export default function Reader({
    canonicalUrl,
    backUrl,
    edition,
    book,
    chapter,
    focusedSectionKey,
    availableEditions,
    defaultEditionSlug,
    redLetterWords,
    originalLanguageTools,
    comparison,
    libraryBooks,
    artworks = [],
    bookmarks = [],
    focusedBookmark,
    focusedPassage,
    highlights = [],
    highlightLabels,
    notes = [],
    noteTags = [],
    focusedNoteId,
    focusedNoteExpanded = false,
}: ReaderProps) {
    const { auth } = usePage().props;
    const bookGradient = getBookGradient(book.code);
    const bookMetadata = getCanonicalBookMetadata(book.code);
    const [redLetterWordsEnabled, setRedLetterWordsEnabled] =
        useState(redLetterWords);
    const [redLetterWordsSaving, setRedLetterWordsSaving] = useState(false);
    const canUseOriginalLanguageTools =
        edition.capabilities.originalLanguageTools ||
        comparison?.edition.capabilities.originalLanguageTools;
    const [originalLanguageToolsEnabled, setOriginalLanguageToolsEnabled] =
        useState(originalLanguageTools);
    const [originalLanguageToolsSaving, setOriginalLanguageToolsSaving] =
        useState(false);
    const [bookReadingTransition, setBookReadingTransition] = useState(
        () =>
            typeof window !== 'undefined' &&
            window.document.documentElement.dataset.bookReadingTransition !==
                undefined,
    );
    useEffect(() => {
        if (!bookReadingTransition) return;

        let frame: number;
        const finishWhenTransitionSettles = () => {
            if (
                window.document.documentElement.dataset
                    .bookReadingTransition !== undefined
            ) {
                frame = window.requestAnimationFrame(
                    finishWhenTransitionSettles,
                );
                return;
            }

            setBookReadingTransition(false);
        };
        frame = window.requestAnimationFrame(finishWhenTransitionSettles);

        return () => window.cancelAnimationFrame(frame);
    }, [bookReadingTransition]);
    const [mobileComparisonSide, setMobileComparisonSide] = useState<
        'primary' | 'comparison'
    >('primary');
    const [comparisonScrollLinked, setComparisonScrollLinked] = useState(true);
    const [comparisonRowHeights, setComparisonRowHeights] = useState<
        Record<string, number>
    >({});
    const { preferences, typography, updatePreference, updateTypography } =
        useReaderPreferences(edition.slug);
    const primaryScripture = useMemo(
        () => ({
            sourceUrl: book.sourceUrl,
            chapterUrl: book.chapterUrl,
            initialDocument: book.initialDocument,
            chapter,
            bookCode: book.code,
            bookName: book.name,
            edition,
        }),
        [
            book.chapterUrl,
            book.code,
            book.initialDocument,
            book.name,
            book.sourceUrl,
            chapter,
            edition,
        ],
    );
    const comparisonScripture = useMemo(
        () =>
            comparison
                ? {
                      sourceUrl: comparison.book.sourceUrl,
                      chapterUrl: comparison.book.chapterUrl,
                      initialDocument: comparison.book.initialDocument,
                      chapter: comparison.chapter,
                      bookCode: comparison.book.code,
                      bookName: comparison.book.name,
                      edition: comparison.edition,
                  }
                : undefined,
        [comparison],
    );
    const { document, loadError } = useReaderScripture(
        primaryScripture,
        preferences,
    );
    const { document: comparisonDocument, loadError: comparisonLoadError } =
        useReaderScripture(comparisonScripture);
    const [editionPreferencesOpen, setEditionPreferencesOpen] = useState(false);
    const [readerNavOpen, setReaderNavOpen] = useState(false);
    const [readerToolsOpen, setReaderToolsOpen] = useState(false);
    const [translationOpen, setTranslationOpen] = useState(false);
    const [comparisonOpen, setComparisonOpen] = useState(false);
    const [comparisonTab, setComparisonTab] = useState<
        'translation' | 'passage'
    >('translation');
    const [comparisonPassageInput, setComparisonPassageInput] = useState('');
    const [comparisonPassageError, setComparisonPassageError] =
        useState<string>();
    const [typographyOpen, setTypographyOpen] = useState(false);
    const [outlineOpen, setOutlineOpen] = useState(false);
    const [targetSectionKey, setTargetSectionKey] = useState(
        focusedSectionKey ?? null,
    );
    const [bookmarkOpen, setBookmarkOpen] = useState(false);
    const [bookmarkMode, setBookmarkMode] = useState<
        'create' | 'edit' | 'list'
    >('create');
    const [editingBookmark, setEditingBookmark] = useState<ChapterBookmark>();
    const [bookmarkTitle, setBookmarkTitle] = useState('');
    const [bookmarkVerseStart, setBookmarkVerseStart] = useState('');
    const [bookmarkVerseEnd, setBookmarkVerseEnd] = useState('');
    const [bookmarkProcessing, setBookmarkProcessing] = useState(false);
    const [bookmarkError, setBookmarkError] = useState<string>();
    const [highlightOpen, setHighlightOpen] = useState(false);
    const [pendingHighlight, setPendingHighlight] =
        useState<PendingHighlight>();
    const [highlightProcessing, setHighlightProcessing] = useState(false);
    const [selectionNotePreview, setSelectionNotePreview] =
        useState<SelectionNotePreview>();
    const [parallelPassage, setParallelPassage] = useState<ParallelPassage>();
    const [parallelPassageOpen, setParallelPassageOpen] = useState(false);
    const [footnotePreview, setFootnotePreview] = useState<FootnotePreview>();
    const [wordStudyPreview, setWordStudyPreview] =
        useState<WordStudyPreview>();
    const [wordStudyClosing, setWordStudyClosing] = useState(false);
    const [wordStudyOccurrencesLoading, setWordStudyOccurrencesLoading] =
        useState(false);
    const [wordStudyOccurrenceQuery, setWordStudyOccurrenceQuery] =
        useState('');
    const wordStudyCache = useRef(new Map<string, WordStudyEntry>());
    const [noteOpen, setNoteOpen] = useState(false);
    const [noteClosing, setNoteClosing] = useState(false);
    const [noteExpanded, setNoteExpanded] = useState(false);
    const [noteReferenceOpen, setNoteReferenceOpen] = useState(false);
    const [noteMode, setNoteMode] = useState<'create' | 'edit' | 'list'>(
        'create',
    );
    const [noteList, setNoteList] = useState<ScriptureNote[]>([]);
    const [noteListAnchor, setNoteListAnchor] = useState<NoteAnchor>();
    const [editingNote, setEditingNote] = useState<ScriptureNote>();
    const [noteAnchor, setNoteAnchor] = useState<NoteAnchor>({ type: 'verse' });
    const [noteOriginVerse, setNoteOriginVerse] = useState<string>();
    const [noteTitle, setNoteTitle] = useState('');
    const [noteTitleAutomatic, setNoteTitleAutomatic] = useState(true);
    const [noteBody, setNoteBody] = useState('');
    const [noteTagNames, setNoteTagNames] = useState<string[]>([]);
    const [noteProcessing, setNoteProcessing] = useState(false);
    const [noteError, setNoteError] = useState<string>();
    const editionPreferencesRef = useRef<HTMLDivElement>(null);
    const readerToolsRef = useRef<HTMLDivElement>(null);
    const translationRef = useRef<HTMLDivElement>(null);
    const comparisonRef = useRef<HTMLDivElement>(null);
    const typographyRef = useRef<HTMLDivElement>(null);
    const outlineRef = useRef<HTMLDivElement>(null);
    const bookmarkRef = useRef<HTMLDivElement>(null);
    const highlightRef = useRef<HTMLDivElement>(null);
    const footnoteRef = useRef<HTMLDivElement>(null);
    const wordStudyRef = useRef<HTMLDivElement>(null);
    const wordStudyOccurrencesRef = useRef<HTMLDivElement>(null);
    const heroArtworkRef = useRef<HTMLDivElement>(null);
    const heroTextRef = useRef<HTMLDivElement>(null);
    const resolvedVerseTargetRef = useRef<string | null>(null);
    const readerMainRef = useRef<HTMLElement>(null);
    const readerToolbarRef = useRef<HTMLElement>(null);
    const comparisonWasActiveRef = useRef(false);
    const comparisonScrollWasLinkedRef = useRef(true);
    const comparisonScrollOffsetRef = useRef(0);
    const readerArticleRef = useRef<HTMLElement>(null);
    const recordedHistoryKeysRef = useRef(new Set<string>());
    const comparisonIsActive = Boolean(comparison);
    const comparisonScrollingLinked =
        comparison?.mode === 'translation' && comparisonScrollLinked;
    useEffect(() => {
        if (comparisonWasActiveRef.current === comparisonIsActive) return;

        const comparisonWasActive = comparisonWasActiveRef.current;
        comparisonWasActiveRef.current = comparisonIsActive;
        let alignmentTimer = 0;
        const frame = window.requestAnimationFrame(() => {
            alignmentTimer = window.setTimeout(() => {
                if (!comparisonIsActive) return;
                const readerTop = readerMainRef.current
                    ? readerMainRef.current.getBoundingClientRect().top +
                      window.scrollY
                    : undefined;
                if (readerTop === undefined) return;
                const globalToolbarHeight =
                    readerToolbarRef.current?.offsetHeight ?? 0;
                const passageOffset =
                    comparison?.mode === 'passage'
                        ? Number.parseFloat(
                              window.getComputedStyle(
                                  window.document.documentElement,
                              ).fontSize,
                          ) * 2
                        : 0;
                window.scrollTo({
                    top: Math.max(
                        0,
                        readerTop - globalToolbarHeight + passageOffset,
                    ),
                    behavior: 'smooth',
                });
            }, 120);

            if (comparisonWasActive) {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            }
        });

        return () => {
            window.cancelAnimationFrame(frame);
            window.clearTimeout(alignmentTimer);
        };
    }, [comparisonIsActive, comparison?.mode]);
    useLayoutEffect(() => {
        if (
            !comparisonIsActive ||
            comparisonScrollWasLinkedRef.current === comparisonScrollingLinked
        ) {
            return;
        }

        comparisonScrollWasLinkedRef.current = comparisonScrollingLinked;
        const frame = window.requestAnimationFrame(() => {
            const readerTop = readerMainRef.current
                ? readerMainRef.current.getBoundingClientRect().top +
                  window.scrollY
                : undefined;
            if (readerTop === undefined) return;
            const rootFontSize = Number.parseFloat(
                window.getComputedStyle(window.document.documentElement)
                    .fontSize,
            );
            const dockedScrollTop = Math.max(
                0,
                readerTop - rootFontSize * 3.75,
            );
            if (comparisonScrollingLinked) {
                window.scrollTo({
                    top: dockedScrollTop + comparisonScrollOffsetRef.current,
                    behavior: 'auto',
                });
                return;
            }

            window.document
                .querySelectorAll<HTMLElement>('[data-comparison-scroll-pane]')
                .forEach((pane) => {
                    pane.scrollTop = comparisonScrollOffsetRef.current;
                });
            window.scrollTo({ top: dockedScrollTop, behavior: 'auto' });
        });

        return () => window.cancelAnimationFrame(frame);
    }, [comparisonIsActive, comparisonScrollingLinked]);
    const closeWordStudy = useCallback(() => {
        if (wordStudyClosing) return;
        const duration = window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 0
            : 300;
        setWordStudyClosing(true);
        window.setTimeout(() => {
            setWordStudyPreview(undefined);
            setWordStudyClosing(false);
        }, duration);
    }, [wordStudyClosing]);
    const closeNoteDrawer = useCallback(() => {
        if (noteClosing) return;
        const duration = window.matchMedia('(prefers-reduced-motion: reduce)')
            .matches
            ? 0
            : 280;
        setNoteClosing(true);
        window.setTimeout(() => {
            setNoteOpen(false);
            setNoteClosing(false);
            setNoteExpanded(false);
            setNoteReferenceOpen(false);
        }, duration);
    }, [noteClosing]);
    const beginEditNote = useCallback(
        (note: ScriptureNote, expanded = false) => {
            const originVerse = note.verseStart ?? note.segments[0]?.verse;
            setEditingNote(note);
            setNoteOriginVerse(originVerse);
            setNoteAnchor({
                type: note.anchorType,
                verseStart: note.verseStart ?? note.segments[0]?.verse,
                verseEnd: note.verseEnd ?? note.segments.at(-1)?.verse,
                sectionKey: note.sectionKey ?? undefined,
                sectionTitle: note.sectionTitle ?? undefined,
                selectedText: note.selectedText ?? undefined,
                segments: note.segments,
            });
            setNoteTitle(note.title);
            setNoteTitleAutomatic(false);
            setNoteBody(note.bodyMarkdown);
            setNoteTagNames(note.tags.map((tag) => tag.name));
            setNoteError(undefined);
            setNoteMode('edit');
            setNoteExpanded(expanded);
            setNoteReferenceOpen(false);
            setNoteOpen(true);
        },
        [],
    );

    useEffect(() => {
        if (
            !editionPreferencesOpen &&
            !readerToolsOpen &&
            !translationOpen &&
            !comparisonOpen &&
            !typographyOpen &&
            !outlineOpen &&
            !bookmarkOpen &&
            !highlightOpen &&
            !footnotePreview &&
            !wordStudyPreview &&
            !noteOpen
        )
            return;

        const dismissOnEscape = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') return;
            if (noteReferenceOpen) {
                setNoteReferenceOpen(false);
                return;
            }
            if (noteExpanded) {
                setNoteExpanded(false);
                return;
            }
            setEditionPreferencesOpen(false);
            setReaderToolsOpen(false);
            setTranslationOpen(false);
            setComparisonOpen(false);
            setTypographyOpen(false);
            setOutlineOpen(false);
            setBookmarkOpen(false);
            setHighlightOpen(false);
            setFootnotePreview(undefined);
            closeWordStudy();
            closeNoteDrawer();
        };
        const dismissOnOutsidePointer = (event: PointerEvent) => {
            const target = event.target;
            if (!(target instanceof Node)) return;

            if (
                editionPreferencesOpen &&
                !editionPreferencesRef.current?.contains(target)
            ) {
                setEditionPreferencesOpen(false);
            }
            if (readerToolsOpen && !readerToolsRef.current?.contains(target)) {
                setReaderToolsOpen(false);
            }
            if (translationOpen && !translationRef.current?.contains(target)) {
                setTranslationOpen(false);
            }
            if (comparisonOpen && !comparisonRef.current?.contains(target)) {
                setComparisonOpen(false);
            }
            if (typographyOpen && !typographyRef.current?.contains(target)) {
                setTypographyOpen(false);
            }
            if (outlineOpen && !outlineRef.current?.contains(target)) {
                setOutlineOpen(false);
            }
            if (bookmarkOpen && !bookmarkRef.current?.contains(target)) {
                setBookmarkOpen(false);
            }
            if (highlightOpen && !highlightRef.current?.contains(target)) {
                setHighlightOpen(false);
            }
            if (
                footnotePreview &&
                !footnoteRef.current?.contains(target) &&
                !(
                    target instanceof Element &&
                    target.closest('[data-footnote-trigger]')
                )
            ) {
                setFootnotePreview(undefined);
            }
        };

        window.document.addEventListener('keydown', dismissOnEscape);
        window.document.addEventListener(
            'pointerdown',
            dismissOnOutsidePointer,
        );
        return () => {
            window.document.removeEventListener('keydown', dismissOnEscape);
            window.document.removeEventListener(
                'pointerdown',
                dismissOnOutsidePointer,
            );
        };
    }, [
        bookmarkOpen,
        closeNoteDrawer,
        closeWordStudy,
        comparisonOpen,
        editionPreferencesOpen,
        footnotePreview,
        highlightOpen,
        noteOpen,
        noteExpanded,
        noteReferenceOpen,
        outlineOpen,
        readerToolsOpen,
        typographyOpen,
        translationOpen,
        wordStudyPreview,
    ]);

    const openFootnote = useCallback(
        (note: NoteNode, trigger: HTMLButtonElement) => {
            if (footnotePreview?.note.id === note.id) {
                setFootnotePreview(undefined);
                return;
            }

            const rect = trigger.getBoundingClientRect();
            const placement =
                window.innerHeight - rect.bottom < 190 ? 'above' : 'below';
            setFootnotePreview({
                note,
                position: {
                    top:
                        placement === 'below'
                            ? rect.bottom + 10
                            : rect.top - 10,
                    left: Math.max(
                        176,
                        Math.min(
                            rect.left + rect.width / 2,
                            window.innerWidth - 176,
                        ),
                    ),
                    placement,
                },
            });
        },
        [footnotePreview?.note.id],
    );

    const openWordStudy = useCallback(
        (strong: string, surface: string, trigger: HTMLElement) => {
            const translation =
                trigger.closest<HTMLElement>('[data-edition]')?.dataset
                    .edition ?? edition.slug;
            if (
                wordStudyPreview?.strong === strong &&
                wordStudyPreview.translation === translation
            ) {
                closeWordStudy();
                return;
            }

            const rect = trigger.getBoundingClientRect();
            const originVerse = trigger.closest<HTMLElement>(
                '[data-verse-number]',
            )?.dataset.verseNumber;
            const placement =
                window.innerHeight - rect.bottom < 420 ? 'above' : 'below';
            const originReference = originVerse
                ? `${book.code}:${chapter}:${originVerse}`
                : undefined;
            const initialCacheKey = `${translation}:${strong}:${originReference ?? ''}::1`;
            const cached = wordStudyCache.current.get(initialCacheKey);
            const preview: WordStudyPreview = {
                strong,
                surface,
                originReference,
                translation,
                loading: !cached,
                entry: cached,
                position: {
                    top:
                        placement === 'below'
                            ? rect.bottom + 10
                            : rect.top - 10,
                    left: Math.max(
                        192,
                        Math.min(
                            rect.left + rect.width / 2,
                            window.innerWidth - 192,
                        ),
                    ),
                    placement,
                },
            };
            setFootnotePreview(undefined);
            setWordStudyClosing(false);
            setWordStudyOccurrencesLoading(false);
            setWordStudyOccurrenceQuery('');
            setWordStudyPreview(preview);
            if (cached) return;

            const initialUrl = new URL(
                `/api/v1/word-study/${strong}`,
                window.location.origin,
            );
            initialUrl.searchParams.set('page', '1');
            initialUrl.searchParams.set('translation', translation);
            if (preview.originReference) {
                initialUrl.searchParams.set('exclude', preview.originReference);
            }
            void fetch(`${initialUrl.pathname}${initialUrl.search}`, {
                headers: { Accept: 'application/json' },
            })
                .then(async (response) => {
                    if (!response.ok)
                        throw new Error('Unable to load word study');
                    return (await response.json()) as WordStudyEntry;
                })
                .then((entry) => {
                    wordStudyCache.current.set(initialCacheKey, entry);
                    setWordStudyPreview((current) =>
                        current?.strong === strong &&
                        current.translation === translation
                            ? { ...current, entry, loading: false }
                            : current,
                    );
                })
                .catch(() => {
                    setWordStudyPreview((current) =>
                        current?.strong === strong &&
                        current.translation === translation
                            ? {
                                  ...current,
                                  loading: false,
                                  error: 'Word-study details could not be loaded.',
                              }
                            : current,
                    );
                });
        },
        [
            book.code,
            chapter,
            closeWordStudy,
            edition.slug,
            wordStudyPreview?.strong,
            wordStudyPreview?.translation,
        ],
    );

    const loadWordStudyOccurrencePage = useCallback(
        (page: number) => {
            if (!wordStudyPreview?.entry || wordStudyOccurrencesLoading) return;
            const { strong, translation } = wordStudyPreview;
            const cacheKey = `${translation}:${strong}:${wordStudyPreview.originReference ?? ''}:${wordStudyOccurrenceQuery}:${page}`;
            const cached = wordStudyCache.current.get(cacheKey);
            const scrollToOccurrences = () => {
                window.requestAnimationFrame(() =>
                    wordStudyOccurrencesRef.current?.scrollIntoView({
                        block: 'start',
                        behavior: window.matchMedia(
                            '(prefers-reduced-motion: reduce)',
                        ).matches
                            ? 'auto'
                            : 'smooth',
                    }),
                );
            };
            if (cached) {
                setWordStudyPreview((current) =>
                    current?.strong === strong &&
                    current.translation === translation
                        ? { ...current, entry: cached }
                        : current,
                );
                scrollToOccurrences();
                return;
            }

            setWordStudyOccurrencesLoading(true);
            const occurrenceUrl = new URL(
                `/api/v1/word-study/${strong}`,
                window.location.origin,
            );
            occurrenceUrl.searchParams.set('page', String(page));
            occurrenceUrl.searchParams.set('translation', translation);
            if (wordStudyOccurrenceQuery.trim()) {
                occurrenceUrl.searchParams.set(
                    'q',
                    wordStudyOccurrenceQuery.trim(),
                );
            }
            if (wordStudyPreview.originReference) {
                occurrenceUrl.searchParams.set(
                    'exclude',
                    wordStudyPreview.originReference,
                );
            }
            void fetch(`${occurrenceUrl.pathname}${occurrenceUrl.search}`, {
                headers: { Accept: 'application/json' },
            })
                .then(async (response) => {
                    if (!response.ok)
                        throw new Error('Unable to load occurrences');
                    return (await response.json()) as WordStudyEntry;
                })
                .then((entry) => {
                    wordStudyCache.current.set(cacheKey, entry);
                    setWordStudyPreview((current) =>
                        current?.strong === strong &&
                        current.translation === translation
                            ? { ...current, entry }
                            : current,
                    );
                    scrollToOccurrences();
                })
                .catch(() =>
                    toast.error('The next occurrences could not be loaded.'),
                )
                .finally(() => setWordStudyOccurrencesLoading(false));
        },
        [
            wordStudyOccurrenceQuery,
            wordStudyOccurrencesLoading,
            wordStudyPreview,
        ],
    );

    useEffect(() => {
        const updateSelection = () => {
            const article = readerArticleRef.current;
            if (!article) return;
            const selection = window.getSelection();
            const anchorElement =
                selection?.anchorNode instanceof Element
                    ? selection.anchorNode
                    : selection?.anchorNode?.parentElement;
            if (anchorElement?.closest('[data-comparison-readonly]')) {
                setPendingHighlight(undefined);
                return;
            }
            setPendingHighlight(captureHighlightSelection(article));
        };

        window.document.addEventListener('mouseup', updateSelection);
        window.document.addEventListener('selectionchange', updateSelection);
        return () => {
            window.document.removeEventListener('mouseup', updateSelection);
            window.document.removeEventListener(
                'selectionchange',
                updateSelection,
            );
        };
    }, []);

    const chapters = useMemo(
        () =>
            Array.from(
                { length: book.chapterCount },
                (_, index) => `${index + 1}`,
            ),
        [book.chapterCount],
    );
    const fullContent = useMemo(
        () => (document ? readingItems(chapterContent(document, chapter)) : []),
        [document, chapter],
    );
    const focusedReference = focusedPassage ?? focusedBookmark;
    const content = useMemo(
        () =>
            focusedReadingItems(
                fullContent,
                focusedReference?.verseStart,
                focusedReference?.verseEnd,
            ),
        [focusedReference, fullContent],
    );
    const firstVerseIndex = content.findIndex((item) => item.kind === 'verse');
    const comparisonContent = useMemo(
        () =>
            comparisonDocument
                ? focusedReadingItems(
                      readingItems(
                          chapterContent(
                              comparisonDocument,
                              comparison?.chapter ?? chapter,
                          ),
                      ),
                      comparison?.mode === 'translation'
                          ? focusedReference?.verseStart
                          : (comparison?.verseStart ?? undefined),
                      comparison?.mode === 'translation'
                          ? focusedReference?.verseEnd
                          : (comparison?.verseEnd ?? undefined),
                  )
                : [],
        [chapter, comparison, comparisonDocument, focusedReference],
    );
    const alignedComparisonRows = useMemo(
        () => comparisonRows(content, comparisonContent),
        [comparisonContent, content],
    );
    const independentComparisonRows = useMemo(
        () => ({
            primary: comparisonRows(content, []),
            comparison: comparisonRows(comparisonContent, []),
        }),
        [comparisonContent, content],
    );
    const comparisonSwapStyles = useMemo(() => {
        if (!comparison) return '';

        const names = alignedComparisonRows.map((_, index) => ({
            left: `comparison-left-${index}`,
            right: `comparison-right-${index}`,
        }));
        const selectors = (side: 'left' | 'right', phase: 'old' | 'new') =>
            [
                `comparison-${side}-label`,
                `comparison-${side}-mobile-label`,
                ...names.map((name) => name[side]),
            ]
                .map(
                    (name) =>
                        `html[data-translation-swap='true']::view-transition-${phase}(${name})`,
                )
                .join(',');
        const groups = [
            'comparison-left-label',
            'comparison-right-label',
            'comparison-left-mobile-label',
            'comparison-right-mobile-label',
            ...names.flatMap(({ left, right }) => [left, right]),
        ]
            .map(
                (name) =>
                    `html[data-translation-swap='true']::view-transition-group(${name})`,
            )
            .join(',');

        return `
            ${groups} { animation: none; }
            ${selectors('left', 'old')} { animation: comparison-fade-out 110ms 0ms ease-in both; }
            ${selectors('right', 'old')} { animation: comparison-fade-out 110ms 70ms ease-in both; }
            ${selectors('left', 'new')} { animation: comparison-fade-in 180ms 210ms ease-out both; }
            ${selectors('right', 'new')} { animation: comparison-fade-in 180ms 280ms ease-out both; }
        `;
    }, [alignedComparisonRows, comparison]);
    const outline = useMemo(() => chapterOutline(content), [content]);
    const targetSection = useMemo(
        () =>
            outline.find(
                (section) =>
                    section.key === targetSectionKey ||
                    section.slug === targetSectionKey,
            ),
        [outline, targetSectionKey],
    );
    useEffect(() => {
        if (!auth.user || !document || loadError || !readerMainRef.current)
            return;

        const sectionKey = focusedPassage
            ? null
            : (targetSection?.slug ?? focusedSectionKey ?? null);
        const historyKey = [
            book.code,
            chapter,
            focusedPassage?.verseStart ?? '',
            focusedPassage?.verseEnd ?? '',
            sectionKey ?? '',
        ].join(':');
        if (recordedHistoryKeysRef.current.has(historyKey)) return;

        const reader = readerMainRef.current;
        let readerVisible = false;
        let timer: number | undefined;

        const cancelTimer = () => {
            if (timer !== undefined) window.clearTimeout(timer);
            timer = undefined;
        };
        const recordPassage = () => {
            recordedHistoryKeysRef.current.add(historyKey);
            const csrfToken = window.document
                .querySelector<HTMLMetaElement>('meta[name="csrf-token"]')
                ?.getAttribute('content');
            if (!csrfToken) {
                recordedHistoryKeysRef.current.delete(historyKey);
                return;
            }

            void fetch('/api/v1/reading-history', {
                method: 'POST',
                credentials: 'same-origin',
                keepalive: true,
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN': csrfToken,
                    'X-Requested-With': 'XMLHttpRequest',
                },
                body: JSON.stringify({
                    book_code: book.code,
                    chapter,
                    verse_start: focusedPassage?.verseStart ?? null,
                    verse_end: focusedPassage?.verseEnd ?? null,
                    section_key: sectionKey,
                }),
            })
                .then((response) => {
                    if (!response.ok) throw new Error('History unavailable');
                })
                .catch(() => recordedHistoryKeysRef.current.delete(historyKey));
        };
        const scheduleIfReading = () => {
            cancelTimer();
            if (
                !readerVisible ||
                window.document.visibilityState !== 'visible'
            ) {
                return;
            }
            timer = window.setTimeout(recordPassage, 4000);
        };
        const observer = new IntersectionObserver(([entry]) => {
            readerVisible = entry?.isIntersecting ?? false;
            scheduleIfReading();
        });
        const onVisibilityChange = () => scheduleIfReading();

        observer.observe(reader);
        window.document.addEventListener(
            'visibilitychange',
            onVisibilityChange,
        );

        return () => {
            cancelTimer();
            observer.disconnect();
            window.document.removeEventListener(
                'visibilitychange',
                onVisibilityChange,
            );
        };
    }, [
        auth.user,
        book.code,
        chapter,
        document,
        focusedPassage,
        focusedSectionKey,
        loadError,
        targetSection?.slug,
    ]);
    const verseNumbers = useMemo(
        () =>
            fullContent.flatMap((item) =>
                item.kind === 'verse' ? [item.number] : [],
            ),
        [fullContent],
    );
    useLayoutEffect(() => {
        if (!window.location.hash.startsWith('#verse-')) return;

        window.scrollTo({ top: 0, behavior: 'auto' });
    }, [book.code, chapter]);
    useEffect(() => {
        if (content.length === 0 || !window.location.hash.startsWith('#verse-'))
            return;

        const targetId = decodeURIComponent(window.location.hash.slice(1));
        const targetKey = `${book.code}:${chapter}:${targetId}`;
        if (resolvedVerseTargetRef.current === targetKey) return;

        let frame = 0;
        const scrollToTarget = () => {
            const target = window.document.getElementById(targetId);
            if (!target) return;

            target.scrollIntoView({
                behavior: window.matchMedia('(prefers-reduced-motion: reduce)')
                    .matches
                    ? 'auto'
                    : 'smooth',
                block: 'start',
            });
            resolvedVerseTargetRef.current = targetKey;
        };
        const delay = bookReadingTransition ? 780 : 0;
        const timeout = window.setTimeout(() => {
            frame = window.requestAnimationFrame(scrollToTarget);
        }, delay);

        return () => {
            window.clearTimeout(timeout);
            window.cancelAnimationFrame(frame);
        };
    }, [book.code, bookReadingTransition, chapter, content]);
    useReaderHighlights(
        readerArticleRef,
        content,
        highlights,
        notes,
        highlightColorValues,
    );

    useEffect(() => {
        const article = readerArticleRef.current;
        const selectionNotes = notes.filter(
            (note) => note.anchorType === 'selection',
        );
        if (!article || selectionNotes.length === 0) {
            setSelectionNotePreview(undefined);
            return;
        }

        const notesAtPoint = (
            clientX: number,
            clientY: number,
            target: EventTarget | null,
        ) => {
            const verseElement =
                target instanceof Element
                    ? target.closest<HTMLElement>('[data-verse-number]')
                    : null;
            if (!verseElement || !article.contains(verseElement)) {
                return [];
            }

            const documentWithCaret = window.document as Document & {
                caretPositionFromPoint?: (
                    x: number,
                    y: number,
                ) => { offsetNode: Node; offset: number } | null;
                caretRangeFromPoint?: (x: number, y: number) => Range | null;
            };
            const caretPosition = documentWithCaret.caretPositionFromPoint?.(
                clientX,
                clientY,
            );
            const fallbackRange = caretPosition
                ? null
                : documentWithCaret.caretRangeFromPoint?.(clientX, clientY);
            const node =
                caretPosition?.offsetNode ?? fallbackRange?.startContainer;
            const nodeOffset =
                caretPosition?.offset ?? fallbackRange?.startOffset;
            if (
                !node ||
                nodeOffset === undefined ||
                !verseElement.contains(node)
            ) {
                return [];
            }

            const offset = textOffset(verseElement, node, nodeOffset);
            const verse = verseElement.dataset.verseNumber;
            return selectionNotes.filter((candidate) =>
                candidate.segments.some(
                    (segment) =>
                        segment.verse === verse &&
                        offset >= segment.startOffset &&
                        offset <= segment.endOffset,
                ),
            );
        };
        const noteAtPoint = (event: PointerEvent) => {
            const note = notesAtPoint(
                event.clientX,
                event.clientY,
                event.target,
            )[0];
            if (!note) {
                setSelectionNotePreview(undefined);
                return;
            }

            setSelectionNotePreview({
                note,
                position: {
                    top:
                        event.clientY > window.innerHeight - 180
                            ? event.clientY - 150
                            : event.clientY + 16,
                    left: Math.max(
                        12,
                        Math.min(event.clientX + 16, window.innerWidth - 332),
                    ),
                },
            });
        };
        const openNoteAtPoint = (event: MouseEvent) => {
            const selection = window.getSelection();
            if (selection && !selection.isCollapsed) return;

            const anchored = notesAtPoint(
                event.clientX,
                event.clientY,
                event.target,
            );
            if (anchored.length === 0) return;

            event.preventDefault();
            setSelectionNotePreview(undefined);
            const first = anchored[0];
            setNoteList(anchored);
            setNoteListAnchor({
                type: 'selection',
                selectedText: first.selectedText ?? undefined,
                segments: first.segments,
                verseStart: first.verseStart ?? first.segments[0]?.verse,
                verseEnd: first.verseEnd ?? first.segments.at(-1)?.verse,
            });
            setNoteMode('list');
            setNoteExpanded(false);
            setNoteReferenceOpen(false);
            setNoteOpen(true);
        };
        const clearPreview = () => setSelectionNotePreview(undefined);

        article.addEventListener('pointermove', noteAtPoint);
        article.addEventListener('click', openNoteAtPoint);
        article.addEventListener('pointerleave', clearPreview);
        return () => {
            article.removeEventListener('pointermove', noteAtPoint);
            article.removeEventListener('click', openNoteAtPoint);
            article.removeEventListener('pointerleave', clearPreview);
        };
    }, [content, notes]);
    useEffect(() => {
        if (noteOpen) setSelectionNotePreview(undefined);
    }, [noteOpen]);
    const chapterIndex = chapters.indexOf(chapter);
    useLayoutEffect(() => {
        const navigationPosition = window.sessionStorage.getItem(
            chapterNavigationPositionKey,
        );
        if (navigationPosition !== 'reader' && navigationPosition !== 'page')
            return;

        // Dock the new chapter before paint so the banner never flashes.
        window.sessionStorage.removeItem(chapterNavigationPositionKey);
        const reader = readerMainRef.current;
        if (navigationPosition === 'reader' && !reader) return;
        const destinationTop =
            navigationPosition === 'reader' && reader
                ? Math.max(
                      0,
                      reader.getBoundingClientRect().top +
                          window.scrollY -
                          (readerToolbarRef.current?.offsetHeight ?? 0),
                  )
                : 0;
        window.scrollTo({ top: destinationTop, behavior: 'instant' });

        if (
            window.document.documentElement.dataset
                .chapterTransitionFallback === 'true'
        ) {
            const direction =
                window.document.documentElement.dataset
                    .chapterTransitionDirection === 'backward'
                    ? 'backward'
                    : 'forward';
            delete window.document.documentElement.dataset
                .chapterTransitionFallback;

            const entranceTargets = [readerArticleRef.current].filter(
                (target): target is HTMLElement => target !== null,
            );
            const entrances = entranceTargets.map((target) =>
                target.animate(
                    [
                        {
                            opacity: 0,
                            transform: `translateX(${direction === 'forward' ? '3rem' : '-3rem'})`,
                        },
                        { opacity: 1, transform: 'translateX(0)' },
                    ],
                    {
                        duration: 240,
                        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                        fill: 'both',
                    },
                ),
            );
            void Promise.allSettled(
                entrances.map((entrance) => entrance.finished),
            ).finally(() => {
                entrances.forEach((entrance) => entrance.cancel());
                delete window.document.documentElement.dataset
                    .chapterTransitionDirection;
                delete window.document.documentElement.dataset
                    .chapterTransitionPosition;
                releaseChapterNavigation();
            });
        }
    }, [book.code, chapter]);
    useEffect(() => {
        setTargetSectionKey(focusedSectionKey ?? null);
    }, [book.code, chapter, focusedSectionKey]);
    const chapterArtwork = useMemo(() => {
        const sectionArtwork = targetSection
            ? artworks.find(
                  (item) =>
                      item.reference.chapter === chapter &&
                      (item.reference.sectionKey === targetSection.key ||
                          (!item.reference.sectionKey &&
                              item.reference.verseStart ===
                                  targetSection.verseStart &&
                              item.reference.verseEnd ===
                                  targetSection.verseEnd)),
              )
            : undefined;
        return sectionArtwork ?? defaultChapterArtwork(artworks, chapter);
    }, [artworks, chapter, targetSection]);
    const imagePosition = chapterArtwork
        ? `${chapterArtwork.focalPoint?.x ?? 50}% ${chapterArtwork.focalPoint?.y ?? 50}%`
        : undefined;
    useReaderParallax(heroArtworkRef, heroTextRef, chapterArtwork);
    const returnToBooks = (event: ReactMouseEvent<HTMLAnchorElement>) => {
        if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        event.preventDefault();
        window.sessionStorage.setItem('book-transition-code', book.code);
        window.sessionStorage.setItem('book-transition-return', 'true');
        window.document.documentElement.dataset.bookReadingTransition =
            'return-books';
        setBookReadingTransition(true);

        const finishTransition = () => {
            delete window.document.documentElement.dataset
                .bookReadingTransition;
        };
        window.setTimeout(finishTransition, 2_000);
        window.requestAnimationFrame(() => {
            router.visit('/books', {
                preserveScroll: true,
                viewTransition: (transition) => {
                    void transition.finished.finally(finishTransition);
                },
            });
        });
    };
    const returnToSearch = (event: ReactMouseEvent<HTMLAnchorElement>) => {
        if (
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
        ) {
            return;
        }

        event.preventDefault();
        window.history.back();
    };
    const switchTranslation = (slug: string) => {
        if (slug === edition.slug) {
            setTranslationOpen(false);
            return;
        }
        const url = new URL(window.location.href);
        url.searchParams.set('translation', slug);
        setTranslationOpen(false);
        router.visit(`${url.pathname}${url.search}`, {
            preserveScroll: true,
        });
    };
    const startComparison = (slug: string) => {
        const url = new URL(window.location.href);
        url.searchParams.set('compare', slug);
        url.searchParams.delete('compare_passage');
        setComparisonOpen(false);
        setMobileComparisonSide('primary');
        setComparisonScrollLinked(true);
        router.visit(`${url.pathname}${url.search}`, {
            preserveScroll: true,
        });
    };
    const startPassageComparison = () => {
        const value = comparisonPassageInput.trim();
        const match = value.match(
            /^(.+?)\s+(\d{1,3})(?:(?:\s*:\s*|\s+)(\d{1,3}[a-z]?)(?:(?:\s*[-–—]\s*|\s+)(\d{1,3}[a-z]?))?)?$/iu,
        );
        if (!match) {
            setComparisonPassageError(
                'Enter a book and chapter, such as Genesis 1.',
            );
            return;
        }

        const normalise = (text: string) =>
            text
                .normalize('NFD')
                .toLowerCase()
                .replace(/[\p{M}\u0640]/gu, '')
                .replace(/[^\p{L}\p{N}]/gu, '');
        const requestedBook = normalise(match[1]!);
        const commonAliases: Record<string, string> = {
            jn: 'JHN',
            jhn: 'JHN',
            mt: 'MAT',
            matt: 'MAT',
            mk: 'MRK',
            lk: 'LUK',
            acts: 'ACT',
            ps: 'PSA',
            psalm: 'PSA',
            psalms: 'PSA',
            rev: 'REV',
            revelations: 'REV',
            '1cor': '1CO',
            '2cor': '2CO',
            '1thess': '1TH',
            '2thess': '2TH',
            '1tim': '1TI',
            '2tim': '2TI',
            '1pet': '1PE',
            '2pet': '2PE',
            '1john': '1JN',
            '2john': '2JN',
            '3john': '3JN',
        };
        const targetBook = libraryBooks.find(
            (libraryBook) =>
                normalise(libraryBook.name) === requestedBook ||
                normalise(libraryBook.code) === requestedBook ||
                commonAliases[requestedBook] === libraryBook.code,
        );
        const targetChapter = Number(match[2]);
        const verseStart = match[3];
        const verseEnd = match[4] ?? verseStart;
        if (
            !targetBook ||
            targetChapter < 1 ||
            targetChapter > targetBook.chapterCount ||
            (verseStart !== undefined &&
                Number.parseInt(verseEnd!, 10) <
                    Number.parseInt(verseStart, 10))
        ) {
            setComparisonPassageError(
                'That passage is not available in this translation.',
            );
            return;
        }
        if (targetBook.code === book.code && `${targetChapter}` === chapter) {
            setComparisonPassageError('Choose a different passage to compare.');
            return;
        }

        const url = new URL(window.location.href);
        url.searchParams.set(
            'compare_passage',
            `${targetBook.code}:${targetChapter}${verseStart ? `:${verseStart}${verseEnd !== verseStart ? `-${verseEnd}` : ''}` : ''}`,
        );
        url.searchParams.delete('compare');
        setComparisonPassageError(undefined);
        setComparisonOpen(false);
        setMobileComparisonSide('primary');
        setComparisonScrollLinked(false);
        router.visit(`${url.pathname}${url.search}`, { preserveScroll: true });
    };
    const closeComparison = () => {
        const url = new URL(window.location.href);
        url.searchParams.delete('compare');
        url.searchParams.delete('compare_passage');
        setMobileComparisonSide('primary');
        setComparisonScrollLinked(true);
        router.visit(`${url.pathname}${url.search}`, {
            preserveScroll: true,
            onFinish: () => {
                window.scrollTo({ top: 0, behavior: 'smooth' });
            },
        });
    };
    const toggleComparisonScrollLink = () => {
        if (comparison?.mode === 'passage') return;

        if (comparisonScrollingLinked) {
            setComparisonRowHeights(
                Object.fromEntries(
                    Array.from(
                        window.document.querySelectorAll<HTMLElement>(
                            '[data-comparison-aligned-row]',
                        ),
                    ).map((row) => [
                        row.dataset.comparisonAlignedRow ?? '',
                        row.getBoundingClientRect().height,
                    ]),
                ),
            );
        }

        const readerTop = readerMainRef.current
            ? readerMainRef.current.getBoundingClientRect().top + window.scrollY
            : 0;
        const rootFontSize = Number.parseFloat(
            window.getComputedStyle(window.document.documentElement).fontSize,
        );
        const dockedScrollTop = Math.max(0, readerTop - rootFontSize * 3.75);
        comparisonScrollOffsetRef.current = comparisonScrollingLinked
            ? Math.max(0, window.scrollY - dockedScrollTop)
            : (window.document.querySelector<HTMLElement>(
                  '[data-comparison-scroll-pane="primary"]',
              )?.scrollTop ?? 0);
        setComparisonScrollLinked((linked) => !linked);
    };
    const handleComparisonHeaderWheel = (
        event: ReactWheelEvent<HTMLDivElement>,
    ) => {
        if (comparison?.mode !== 'passage') return;

        event.preventDefault();
        const comparisonHeading =
            event.currentTarget.querySelector<HTMLElement>(
                '[data-comparison-heading="comparison"]',
            );
        const side =
            comparisonHeading &&
            event.clientX >= comparisonHeading.getBoundingClientRect().left
                ? 'comparison'
                : window.matchMedia('(min-width: 768px)').matches
                  ? 'primary'
                  : mobileComparisonSide;
        const pane = window.document.querySelector<HTMLElement>(
            `[data-comparison-scroll-pane="${side}"]`,
        );
        if (pane) pane.scrollTop += event.deltaY;
    };
    const handleComparisonFrameWheel = (
        event: ReactWheelEvent<HTMLElement>,
    ) => {
        if (comparison?.mode !== 'passage') return;

        const target = event.target as HTMLElement;
        if (target.closest('[data-comparison-scroll-pane]')) return;

        event.preventDefault();
        const panes = Array.from(
            event.currentTarget.querySelectorAll<HTMLElement>(
                '[data-comparison-scroll-pane]',
            ),
        ).filter((pane) => pane.offsetParent !== null);
        if (panes.length === 0) return;

        const pane = panes.reduce((closest, candidate) => {
            const candidateRect = candidate.getBoundingClientRect();
            const closestRect = closest.getBoundingClientRect();
            const candidateDistance = Math.min(
                Math.abs(event.clientX - candidateRect.left),
                Math.abs(event.clientX - candidateRect.right),
            );
            const closestDistance = Math.min(
                Math.abs(event.clientX - closestRect.left),
                Math.abs(event.clientX - closestRect.right),
            );

            return candidateDistance < closestDistance ? candidate : closest;
        });
        pane.scrollTop += event.deltaY;
    };
    const swapTranslations = () => {
        if (!comparison) return;

        const url = new URL(window.location.href);
        if (comparison.mode === 'passage') {
            url.pathname = `/read/${comparison.book.code}/${comparison.chapter}`;
            url.searchParams.set('compare_passage', `${book.code}:${chapter}`);
            url.searchParams.delete('compare');
        } else {
            url.searchParams.set('translation', comparison.edition.slug);
            url.searchParams.set('compare', edition.slug);
        }
        setMobileComparisonSide('primary');
        const navigate = () =>
            new Promise<void>((resolve) => {
                router.visit(`${url.pathname}${url.search}`, {
                    preserveScroll: true,
                    onFinish: () => resolve(),
                });
            });
        const reducedMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (!reducedMotion && window.document.startViewTransition) {
            window.document.documentElement.dataset.translationSwap = 'true';
            const transition = window.document.startViewTransition(navigate);
            void transition.finished.finally(() => {
                delete window.document.documentElement.dataset.translationSwap;
            });
            return;
        }

        void navigate();
    };
    const makeDefaultTranslation = (slug: string) => {
        router.patch(
            '/settings/default-translation',
            { translation: slug },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setTranslationOpen(false);
                    toast.success(`${edition.name} is now your default`);
                },
            },
        );
    };
    const changeChapter = (nextChapter: string, nextBook = book.code) => {
        if (comparison) return;

        const nextUrl = new URL(
            `/read/${nextBook}/${nextChapter}`,
            window.location.origin,
        );
        const currentUrl = new URL(window.location.href);
        for (const parameter of [
            'translation',
            'compare',
            'compare_passage',
            'from_note',
            'from_search',
        ]) {
            const value = currentUrl.searchParams.get(parameter);
            if (value) nextUrl.searchParams.set(parameter, value);
        }
        if (nextBook !== book.code) {
            nextUrl.searchParams.set('translation', edition.slug);
        }
        if (nextUrl.href === currentUrl.href) return;

        const navigationToken = beginChapterNavigation();
        if (!navigationToken) return;

        const nextPath = `${nextUrl.pathname}${nextUrl.search}`;
        const keepReaderDocked =
            (readerMainRef.current?.getBoundingClientRect().top ?? Infinity) <=
            (readerToolbarRef.current?.offsetHeight ?? 0) + 1;
        const isBackward =
            nextBook === book.code
                ? Number(nextChapter) < Number(chapter)
                : libraryBooks.findIndex(({ code }) => code === nextBook) <
                  libraryBooks.findIndex(({ code }) => code === book.code);
        const direction = isBackward ? 'backward' : 'forward';
        const navigationPosition = keepReaderDocked ? 'reader' : 'page';
        if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            window.sessionStorage.setItem(
                chapterNavigationPositionKey,
                navigationPosition,
            );
            window.document.documentElement.dataset.chapterTransitionDirection =
                direction;
            window.document.documentElement.dataset.chapterTransitionPosition =
                navigationPosition;

            const exitTargets = [readerArticleRef.current].filter(
                (target): target is HTMLElement => target !== null,
            );
            const exits = exitTargets.map((target) =>
                target.animate(
                    [
                        { opacity: 1, transform: 'translateX(0)' },
                        {
                            opacity: 0,
                            transform: `translateX(${direction === 'forward' ? '-3rem' : '3rem'})`,
                        },
                    ],
                    { duration: 170, easing: 'ease-in', fill: 'both' },
                ),
            );
            const cancelTransition = () => {
                exits.forEach((exit) => exit.cancel());
                window.sessionStorage.removeItem(chapterNavigationPositionKey);
                const { dataset } = window.document.documentElement;
                delete dataset.chapterTransitionFallback;
                delete dataset.chapterTransitionDirection;
                delete dataset.chapterTransitionPosition;
                releaseChapterNavigation(navigationToken);
            };
            const nextArtwork =
                nextBook === book.code
                    ? defaultChapterArtwork(artworks, nextChapter)
                    : undefined;
            const canFadeArtwork =
                !keepReaderDocked &&
                nextBook === book.code &&
                typeof window.document.startViewTransition === 'function' &&
                chapterArtwork?.imageUrl !== nextArtwork?.imageUrl;

            // Decode the incoming artwork while the current chapter slides out.
            const artworkReady =
                canFadeArtwork && nextArtwork
                    ? (() => {
                          const image = new Image();
                          image.src = nextArtwork.imageUrl;
                          return image.decode().then(
                              () => true,
                              () => false,
                          );
                      })()
                    : Promise.resolve(true);

            const navigate = (fadeArtwork: boolean) => {
                const root = window.document.documentElement;
                root.dataset.chapterTransitionFallback = 'true';
                router.visit(nextPath, {
                    preserveScroll: keepReaderDocked,
                    viewTransition: fadeArtwork
                        ? (transition) => {
                              root.dataset.chapterArtworkTransition = 'true';
                              const clearArtworkTransition = () =>
                                  delete root.dataset.chapterArtworkTransition;
                              void transition.finished.then(
                                  clearArtworkTransition,
                                  clearArtworkTransition,
                              );
                          }
                        : false,
                    onError: cancelTransition,
                    onCancel: cancelTransition,
                });
            };

            const artworkWithinBudget = canFadeArtwork
                ? Promise.race([
                      artworkReady,
                      new Promise<boolean>((resolve) =>
                          window.setTimeout(() => resolve(false), 250),
                      ),
                  ])
                : Promise.resolve(false);

            void Promise.all([
                Promise.allSettled(exits.map((exit) => exit.finished)),
                artworkWithinBudget,
            ]).then(([, fadeArtwork]) => navigate(fadeArtwork));
            return;
        }

        if (keepReaderDocked) {
            window.sessionStorage.setItem(
                chapterNavigationPositionKey,
                'reader',
            );
        } else {
            window.sessionStorage.removeItem(chapterNavigationPositionKey);
        }

        router.visit(nextPath, {
            preserveScroll: keepReaderDocked,
            onCancel: () =>
                window.sessionStorage.removeItem(chapterNavigationPositionKey),
            onFinish: () => releaseChapterNavigation(navigationToken),
        });
    };
    const navigateToChapterFromShortcut = useEffectEvent(
        (targetChapter: string) => changeChapter(targetChapter),
    );
    useEffect(() => {
        const navigateWithKeyboard = (event: KeyboardEvent) => {
            if (
                event.repeat ||
                !event.shiftKey ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                Boolean(comparison) ||
                (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') ||
                editionPreferencesOpen ||
                translationOpen ||
                typographyOpen ||
                outlineOpen ||
                bookmarkOpen ||
                highlightOpen ||
                noteOpen
            ) {
                return;
            }

            const target = event.target;
            if (
                target instanceof HTMLElement &&
                (target.isContentEditable ||
                    target.closest('input, textarea, select, [role="textbox"]'))
            ) {
                return;
            }
            if (
                window.document.querySelector(
                    '[role="listbox"], [role="menu"], [role="dialog"]',
                )
            ) {
                return;
            }

            const targetIndex =
                chapterIndex + (event.key === 'ArrowRight' ? 1 : -1);
            const targetChapter = chapters[targetIndex];
            if (!targetChapter) return;

            event.preventDefault();
            navigateToChapterFromShortcut(targetChapter);
        };

        window.addEventListener('keydown', navigateWithKeyboard);
        return () =>
            window.removeEventListener('keydown', navigateWithKeyboard);
    }, [
        bookmarkOpen,
        chapterIndex,
        chapters,
        comparison,
        editionPreferencesOpen,
        highlightOpen,
        noteOpen,
        outlineOpen,
        translationOpen,
        typographyOpen,
    ]);
    const navigateToSection = (section: OutlineItem) => {
        setOutlineOpen(false);
        setTargetSectionKey(section.key);
        const url = new URL(window.location.href);
        url.searchParams.set('section', section.slug);
        window.history.replaceState(window.history.state, '', url);
        window.requestAnimationFrame(() => {
            window.document
                .getElementById(`section-${section.key}`)
                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    };
    const bookmarkReference = (bookmark: ChapterBookmark) => {
        if (!bookmark.verseStart) return `${book.name} ${chapter}`;
        const verses =
            bookmark.verseStart === bookmark.verseEnd
                ? bookmark.verseStart
                : `${bookmark.verseStart}–${bookmark.verseEnd}`;
        return `${book.name} ${chapter}:${verses}`;
    };
    const currentSection = () => {
        const visible = outline.filter((section) => {
            const element = window.document.getElementById(
                `section-${section.key}`,
            );
            return element && element.getBoundingClientRect().top <= 190;
        });
        return visible.at(-1) ?? outline.at(0);
    };
    const beginCreateBookmark = () => {
        const section = currentSection();
        setEditingBookmark(undefined);
        setBookmarkTitle(section?.title ?? '');
        setBookmarkVerseStart(section?.verseStart ?? '');
        setBookmarkVerseEnd(section?.verseEnd ?? section?.verseStart ?? '');
        setBookmarkError(undefined);
        setBookmarkMode('create');
        setBookmarkOpen(true);
    };
    const beginEditBookmark = (bookmark: ChapterBookmark) => {
        setEditingBookmark(bookmark);
        setBookmarkTitle(bookmark.title ?? '');
        setBookmarkVerseStart(bookmark.verseStart ?? '');
        setBookmarkVerseEnd(bookmark.verseEnd ?? bookmark.verseStart ?? '');
        setBookmarkError(undefined);
        setBookmarkMode('edit');
        setBookmarkOpen(true);
    };
    const signInFromReader = () => {
        const { pathname, search, hash } = window.location;
        router.visit(
            login({ query: { return_to: pathname + search + hash } }).url,
        );
    };
    const openBookmarks = () => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
        setEditionPreferencesOpen(false);
        setTypographyOpen(false);
        setOutlineOpen(false);
        setHighlightOpen(false);
        if (bookmarks.length === 0) beginCreateBookmark();
        else if (bookmarks.length === 1) beginEditBookmark(bookmarks[0]!);
        else {
            setBookmarkMode('list');
            setBookmarkOpen(true);
        }
    };
    const toggleOriginalLanguageTools = () => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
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
    const toggleRedLetterWords = () => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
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
    const saveBookmark = () => {
        const data = {
            bible_book_id: book.id,
            chapter,
            verse_start: bookmarkVerseStart || null,
            verse_end: bookmarkVerseStart
                ? bookmarkVerseEnd || bookmarkVerseStart
                : null,
            title: bookmarkTitle || null,
        };
        const options = {
            preserveScroll: true,
            onStart: () => {
                setBookmarkProcessing(true);
                setBookmarkError(undefined);
            },
            onError: (errors: Record<string, string>) =>
                setBookmarkError(Object.values(errors)[0]),
            onSuccess: () => setBookmarkOpen(false),
            onFinish: () => setBookmarkProcessing(false),
        };

        if (bookmarkMode === 'edit' && editingBookmark) {
            router.patch(`/bookmarks/${editingBookmark.id}`, data, options);
        } else {
            router.post('/bookmarks', data, options);
        }
    };
    const removeBookmark = (bookmark: ChapterBookmark) => {
        if (
            !window.confirm(
                `Remove “${bookmark.title || bookmarkReference(bookmark)}”?`,
            )
        )
            return;
        router.delete(`/bookmarks/${bookmark.id}`, {
            preserveScroll: true,
            onSuccess: () => setBookmarkOpen(false),
        });
    };
    const saveHighlight = (color: HighlightColor) => {
        if (!pendingHighlight || highlightProcessing) return;
        if (!auth.user) {
            signInFromReader();
            return;
        }

        const existingIds = new Set(highlights.map(({ id }) => id));
        router.post(
            '/highlights',
            {
                bible_book_id: book.id,
                chapter,
                color,
                selected_text: pendingHighlight.selectedText,
                segments: pendingHighlight.segments.map((segment) => ({
                    verse: segment.verse,
                    start_offset: segment.startOffset,
                    end_offset: segment.endOffset,
                    exact_text: segment.exactText,
                    prefix: segment.prefix,
                    suffix: segment.suffix,
                })),
            },
            {
                preserveScroll: true,
                onStart: () => setHighlightProcessing(true),
                onSuccess: (page) => {
                    const nextHighlights = (page.props.highlights ??
                        []) as ScriptureHighlight[];
                    const created = nextHighlights.find(
                        ({ id }) => !existingIds.has(id),
                    );
                    setPendingHighlight(undefined);
                    setHighlightOpen(false);
                    window.getSelection()?.removeAllRanges();
                    toast.success('Highlight saved', {
                        action: created
                            ? {
                                  label: 'Undo',
                                  onClick: () =>
                                      router.delete(
                                          `/highlights/${created.id}`,
                                          { preserveScroll: true },
                                      ),
                              }
                            : undefined,
                    });
                },
                onError: () => toast.error('Unable to save highlight'),
                onFinish: () => setHighlightProcessing(false),
            },
        );
    };
    const updateHighlightColor = (
        highlight: ScriptureHighlight,
        color: HighlightColor,
    ) => {
        router.patch(
            `/highlights/${highlight.id}`,
            { color },
            {
                preserveScroll: true,
                onSuccess: () => toast.success('Highlight colour updated'),
            },
        );
    };
    const removeHighlight = (highlight: ScriptureHighlight) => {
        router.delete(`/highlights/${highlight.id}`, {
            preserveScroll: true,
            onSuccess: () => toast.success('Highlight removed'),
        });
    };
    const openHighlights = () => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
        setEditionPreferencesOpen(false);
        setTypographyOpen(false);
        setOutlineOpen(false);
        setBookmarkOpen(false);
        setHighlightOpen((open) => !open);
    };

    const sectionForVerse = (verse: string) => {
        const number = Number.parseInt(verse, 10);
        const containsVerse = (item: OutlineItem) => {
            const start = Number.parseInt(item.verseStart ?? '', 10);
            const end = Number.parseInt(
                item.verseEnd ?? item.verseStart ?? '',
                10,
            );
            return Number.isFinite(number) && number >= start && number <= end;
        };

        return (
            outline.find(
                (item) => !item.style.startsWith('ms') && containsVerse(item),
            ) ?? outline.find(containsVerse)
        );
    };
    const notesForVerse = (verse: string) =>
        notes.filter((note) => {
            if (
                note.anchorType === 'section' ||
                note.anchorType === 'selection'
            )
                return false;
            if (!note.verseStart) return false;
            const value = Number.parseInt(verse, 10);
            const start = Number.parseInt(note.verseStart, 10);
            const end = Number.parseInt(note.verseEnd ?? note.verseStart, 10);
            return value >= start && value <= end;
        });
    const notesForSection = (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
    ) => {
        const title = inlinePlainText(heading.content);
        return notes.filter(
            (note) =>
                note.anchorType === 'section' &&
                (note.sectionKey === heading.key ||
                    (!note.sectionKey && note.sectionTitle === title)),
        );
    };
    const beginCreateNote = (anchor: NoteAnchor) => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
        const section = anchor.verseStart
            ? sectionForVerse(anchor.verseStart)
            : undefined;
        const resolvedAnchor =
            anchor.type === 'section' && section
                ? {
                      ...anchor,
                      sectionKey: section.key,
                      sectionTitle: section.title,
                      verseStart: section.verseStart,
                      verseEnd: section.verseEnd,
                  }
                : anchor;
        setEditingNote(undefined);
        setNoteOriginVerse(anchor.verseStart);
        setNoteAnchor(resolvedAnchor);
        setNoteTitle(
            anchor.type === 'selection'
                ? (section?.title ?? 'Passage note')
                : anchor.type === 'section'
                  ? (section?.title ?? 'Section note')
                  : `${book.name} ${chapter}:${anchor.verseStart}`,
        );
        setNoteTitleAutomatic(true);
        setNoteBody('');
        setNoteTagNames([]);
        setNoteError(undefined);
        setNoteMode('create');
        setNoteExpanded(false);
        setNoteReferenceOpen(false);
        setNoteOpen(true);
        setPendingHighlight(undefined);
        window.getSelection()?.removeAllRanges();
    };
    const openNotesAt = (verse: string) => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
        const anchored = notesForVerse(verse);
        if (anchored.length === 0) {
            setNoteList([]);
            setNoteListAnchor(undefined);
            beginCreateNote({
                type: 'verse',
                verseStart: verse,
                verseEnd: verse,
            });
        } else {
            setNoteList(anchored);
            setNoteListAnchor({
                type: 'verse',
                verseStart: verse,
                verseEnd: verse,
            });
            setNoteMode('list');
            setNoteExpanded(false);
            setNoteReferenceOpen(false);
            setNoteOpen(true);
        }
    };
    const openNotesForSection = (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
    ) => {
        if (!auth.user) {
            signInFromReader();
            return;
        }
        const section = outline.find((item) => item.key === heading.key);
        if (!section?.verseStart) return;

        const anchor: NoteAnchor = {
            type: 'section',
            verseStart: section.verseStart,
            verseEnd: section.verseEnd,
            sectionKey: section.key,
            sectionTitle: section.title,
        };
        const anchored = notesForSection(heading);
        if (anchored.length === 0) {
            setNoteList([]);
            setNoteListAnchor(undefined);
            beginCreateNote(anchor);
            return;
        }

        setNoteList(anchored);
        setNoteListAnchor(anchor);
        setNoteMode('list');
        setNoteExpanded(false);
        setNoteReferenceOpen(false);
        setNoteOpen(true);
    };
    const updateNoteAnchorType = (type: NoteAnchorType) => {
        if (type === 'selection' || !noteOriginVerse) return;
        const section = sectionForVerse(noteOriginVerse);
        const nextAnchor: NoteAnchor =
            type === 'section' && section
                ? {
                      type,
                      verseStart: section.verseStart,
                      verseEnd: section.verseEnd,
                      sectionKey: section.key,
                      sectionTitle: section.title,
                  }
                : type === 'range'
                  ? {
                        type,
                        verseStart: noteOriginVerse,
                        verseEnd: noteOriginVerse,
                    }
                  : {
                        type: 'verse',
                        verseStart: noteOriginVerse,
                        verseEnd: noteOriginVerse,
                    };
        setNoteAnchor(nextAnchor);
        if (noteTitleAutomatic) {
            setNoteTitle(
                type === 'section' && section
                    ? section.title
                    : `${book.name} ${chapter}:${noteOriginVerse}`,
            );
        }
    };
    const updateNoteRange = (edge: 'start' | 'end', value: string) => {
        const start =
            edge === 'start' ? value : (noteAnchor.verseStart ?? value);
        const end = edge === 'end' ? value : (noteAnchor.verseEnd ?? value);
        const startIndex = verseNumbers.indexOf(start);
        const endIndex = verseNumbers.indexOf(end);
        const normalizedEnd = endIndex < startIndex ? start : end;
        setNoteAnchor({
            type: 'range',
            verseStart: start,
            verseEnd: normalizedEnd,
        });
        if (noteTitleAutomatic) {
            setNoteTitle(
                `${book.name} ${chapter}:${start}${normalizedEnd !== start ? `–${normalizedEnd}` : ''}`,
            );
        }
    };
    const saveNote = () => {
        if (!noteTitle.trim() || !noteBody.trim()) {
            setNoteError('Add a title and some note text before saving.');
            return;
        }
        const data = {
            bible_book_id: book.id,
            chapter,
            anchor_type: noteAnchor.type,
            title: noteTitle.trim(),
            body_markdown: noteBody,
            selected_text: noteAnchor.selectedText ?? null,
            section_key: noteAnchor.sectionKey ?? null,
            section_title: noteAnchor.sectionTitle ?? null,
            verse_start:
                noteAnchor.verseStart ??
                noteAnchor.segments?.[0]?.verse ??
                null,
            verse_end:
                noteAnchor.verseEnd ??
                noteAnchor.segments?.at(-1)?.verse ??
                null,
            segments: (noteAnchor.segments ?? []).map((segment) => ({
                verse: segment.verse,
                start_offset: segment.startOffset,
                end_offset: segment.endOffset,
                exact_text: segment.exactText,
                prefix: segment.prefix,
                suffix: segment.suffix,
            })),
            tags: noteTagNames,
        };
        const options = {
            preserveScroll: true,
            onStart: () => {
                setNoteProcessing(true);
                setNoteError(undefined);
            },
            onError: (errors: Record<string, string>) =>
                setNoteError(Object.values(errors)[0]),
            onSuccess: () => {
                closeNoteDrawer();
                toast.success(
                    noteMode === 'edit' ? 'Note updated' : 'Note saved',
                );
            },
            onFinish: () => setNoteProcessing(false),
        };
        if (noteMode === 'edit' && editingNote)
            router.patch(`/notes/${editingNote.id}`, data, options);
        else router.post('/notes', data, options);
    };
    const removeNote = (note: ScriptureNote) => {
        if (!window.confirm(`Delete “${note.title}”?`)) return;
        router.delete(`/notes/${note.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                closeNoteDrawer();
                toast.success('Note removed');
            },
        });
    };

    useEffect(() => {
        if (!focusedNoteId) return;
        const note = notes.find(({ id }) => id === focusedNoteId);
        if (note) beginEditNote(note, focusedNoteExpanded);
        // Open only when arriving via a focused note URL.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [focusedNoteExpanded, focusedNoteId]);

    const readerSurface =
        typography.theme === 'dark'
            ? 'bg-[#211f1b] text-[#eee8dd]'
            : 'bg-[#fffdf9] text-[#25221e]';
    const readerHeaderSurface =
        typography.theme === 'dark'
            ? 'border-stone-700 bg-[#211f1b]/95'
            : 'border-stone-200 bg-[#fffdf9]/95';
    const readerControl = `cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] ${typography.theme === 'dark' ? 'hover:bg-white/12' : 'hover:bg-black/6'}`;
    const readerBorderedControl = `${readerControl} ${typography.theme === 'dark' ? 'border-stone-600' : 'border-stone-300'}`;
    const readerPanelControl = `${readerControl} border transition-[background-color,border-color]`;
    const readerPanelControlState = (open: boolean) =>
        open
            ? typography.theme === 'dark'
                ? 'border-stone-500 bg-white/8'
                : 'border-stone-300 bg-black/[0.035]'
            : 'border-transparent';
    const readerMutedText =
        typography.theme === 'dark' ? 'text-stone-400' : 'text-stone-500';
    const parallelReferences = (
        heading: Extract<ReadingItem, { kind: 'heading' }>,
        translation: ParallelPassage['edition'] = edition,
    ) => (
        <ParallelPassageLinks
            references={heading.parallelReferences}
            books={libraryBooks}
            className={readerMutedText}
            onOpen={(passages, index, trigger) => {
                setParallelPassage({
                    passages,
                    index,
                    edition: translation,
                    trigger,
                });
                setParallelPassageOpen(true);
            }}
        />
    );

    const readerDivider =
        typography.theme === 'dark' ? 'border-stone-700' : 'border-stone-200';
    const readerDividerBackground =
        typography.theme === 'dark'
            ? 'before:bg-stone-700'
            : 'before:bg-stone-200';
    const readerSectionDivider =
        typography.theme === 'dark'
            ? 'before:border-stone-700'
            : 'before:border-stone-200';
    const highlightLabel = (colour: HighlightColor): string =>
        highlightLabels[colour]?.trim() ||
        highlightColors.find(({ value }) => value === colour)?.label ||
        colour;
    const outlineSurface =
        typography.theme === 'dark'
            ? 'border-stone-700 bg-[#292621] text-[#f3ede3]'
            : 'border-stone-200 bg-[#fffdf9] text-stone-950';
    const outlineItemHover =
        typography.theme === 'dark' ? 'hover:bg-white/8' : 'hover:bg-black/5';
    const topbarSurface =
        typography.theme === 'dark'
            ? 'border-stone-700 bg-[#191a17] text-stone-100'
            : 'border-stone-400 bg-[#f7f3eb] text-stone-800';
    const topbarControl =
        typography.theme === 'dark'
            ? 'text-stone-200 hover:bg-white/10'
            : 'text-stone-800 hover:bg-black/6';
    const topbarControlActive =
        typography.theme === 'dark'
            ? 'border-stone-600 bg-white/10 text-stone-100'
            : 'border-[#c9b69e] bg-[#eee4d6] text-stone-950';
    const studyActionClass = `fixed z-40 rounded-full max-sm:bottom-[max(1rem,env(safe-area-inset-bottom))] max-sm:border max-sm:shadow-lg sm:top-2.5 sm:border-transparent ${topbarSurface}`;
    const studyPanelClass = `fixed z-50 overflow-y-auto overscroll-contain rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] max-sm:right-4 max-sm:bottom-[calc(max(1rem,env(safe-area-inset-bottom))+3.5rem)] max-sm:max-h-[calc(100dvh-max(1rem,env(safe-area-inset-bottom))-4.5rem)] max-sm:w-[calc(100%-2rem)] sm:absolute sm:top-12 sm:left-0 sm:max-h-[calc(100dvh-5rem)] ${outlineSurface}`;
    const topbarCountBorder =
        typography.theme === 'dark' ? 'border-[#191a17]' : 'border-[#f7f3eb]';
    const articleFontSize = {
        small: '1.12rem',
        medium: '1.3rem',
        large: '1.5rem',
    }[typography.fontSize];
    const articleLineHeight = {
        compact: 1.38,
        comfortable: 1.52,
        relaxed: 1.72,
    }[typography.lineSpacing];
    const noteStartVerse =
        noteAnchor.verseStart ?? noteAnchor.segments?.[0]?.verse;
    const noteEndVerse =
        noteAnchor.verseEnd ??
        noteAnchor.segments?.at(-1)?.verse ??
        noteStartVerse;
    const noteReference = noteStartVerse
        ? `${book.name} ${chapter}:${noteStartVerse}${noteEndVerse && noteEndVerse !== noteStartVerse ? `–${noteEndVerse}` : ''}`
        : `${book.name} ${chapter}`;
    const notePassage = fullContent.filter((item) => {
        if (item.kind !== 'verse' || !noteStartVerse) return false;
        const value = Number.parseInt(item.number, 10);
        const start = Number.parseInt(noteStartVerse, 10);
        const end = Number.parseInt(noteEndVerse ?? noteStartVerse, 10);
        return value >= start && value <= end;
    });
    const pageTitle = `${book.name} ${chapter} — ${edition.name}`;
    const openingSection = outline[0]?.title;
    const pageDescription = `Read ${book.name} chapter ${chapter}${openingSection ? ` — ${openingSection}` : ''} online in the ${edition.name} (${edition.abbreviation}).`;
    const chapterText = fullContent
        .filter(
            (item): item is Extract<ReadingItem, { kind: 'verse' }> =>
                item.kind === 'verse',
        )
        .map((item) => inlinePlainText(item.content))
        .join(' ');
    const bookUrl = new URL(`/books/${book.code}`, canonicalUrl).toString();
    const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
            {
                '@type': 'WebPage',
                '@id': `${canonicalUrl}#webpage`,
                url: canonicalUrl,
                name: pageTitle,
                description: pageDescription,
                inLanguage: edition.language,
                mainEntity: { '@id': `${canonicalUrl}#chapter` },
            },
            {
                '@type': 'Chapter',
                '@id': `${canonicalUrl}#chapter`,
                name: `${book.name} ${chapter}`,
                headline: openingSection ?? `${book.name} chapter ${chapter}`,
                position: Number(chapter),
                text: chapterText,
                inLanguage: edition.language,
                isPartOf: {
                    '@type': 'Book',
                    '@id': `${bookUrl}#book`,
                    name: book.longName ?? book.name,
                    url: bookUrl,
                },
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
                        item: bookUrl,
                    },
                    {
                        '@type': 'ListItem',
                        position: 3,
                        name: `Chapter ${chapter}`,
                        item: canonicalUrl,
                    },
                ],
            },
        ],
    };

    const renderIndependentComparisonColumn = (
        side: 'primary' | 'comparison',
    ) => (
        <div
            data-comparison-scroll-pane={side}
            className={`${comparison?.mode === 'passage' ? 'h-full min-h-0 max-h-full' : ''} overflow-y-auto overscroll-contain pb-8 [scrollbar-gutter:stable] md:block ${mobileComparisonSide === side ? 'block' : 'hidden'}`}
            style={
                comparison?.mode === 'passage'
                    ? undefined
                    : { maxHeight: 'calc(100vh - 13rem)' }
            }
        >
            {independentComparisonRows[side].map((row, rowIndex) => {
                const headings = row.primaryHeadings;
                const verse = row.primary;
                const activeEdition =
                    side === 'primary' ? edition : comparison?.edition;

                return (
                    <div
                        key={`${side}-${row.number}`}
                        lang={activeEdition?.language}
                        dir={activeEdition?.language === 'ar' ? 'rtl' : 'ltr'}
                        className="py-4"
                        style={{
                            ...(rowIndex > 0
                                ? {
                                      borderTop:
                                          '1px dashed color-mix(in srgb, var(--reader-accent) 24%, transparent)',
                                  }
                                : {}),
                            ...(comparison?.mode === 'translation' &&
                            comparisonRowHeights[row.number]
                                ? {
                                      minHeight: `${comparisonRowHeights[row.number]}px`,
                                  }
                                : {}),
                        }}
                    >
                        {headings.map((heading) => (
                            <div
                                key={heading.key}
                                className="group/section ms-[1.625rem] mb-4 flex items-center gap-3"
                            >
                                <div className="min-w-0">
                                    <h2
                                        data-heading-style={heading.style}
                                        className={
                                            heading.style === 'd'
                                                ? `font-serif text-sm italic ${readerMutedText}`
                                                : heading.style === 'sp'
                                                  ? 'font-serif text-xs font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase'
                                                  : isMajorHeading(heading)
                                                    ? 'font-serif text-lg leading-tight font-semibold'
                                                    : `font-sans text-[0.68rem] font-semibold tracking-[0.24em] uppercase ${readerMutedText}`
                                        }
                                    >
                                        {renderInlineSequence(
                                            heading.content,
                                            openFootnote,
                                        )}
                                    </h2>
                                    {parallelReferences(
                                        heading,
                                        activeEdition ?? edition,
                                    )}
                                </div>
                                {side === 'primary' &&
                                    notesForSection(heading).length > 0 && (
                                        <NoteMarker
                                            notes={notesForSection(heading)}
                                            variant="section"
                                            onClick={() =>
                                                openNotesForSection(heading)
                                            }
                                        />
                                    )}
                            </div>
                        ))}
                        <div className="group/verse grid grid-cols-[1.25rem_minmax(0,1fr)_2rem] items-start gap-x-1.5">
                            <span
                                className={`pt-1 text-end font-sans text-sm tabular-nums ${readerMutedText}`}
                            >
                                {row.number}
                            </span>
                            <p
                                data-verse-number={row.number}
                                data-edition={activeEdition?.slug}
                            >
                                {verse
                                    ? renderStyledVerseContent(
                                          verse,
                                          openFootnote,
                                          originalLanguageToolsEnabled &&
                                              activeEdition?.capabilities
                                                  .originalLanguageTools
                                              ? openWordStudy
                                              : undefined,
                                      )
                                    : '—'}
                            </p>
                            <NoteMarker
                                notes={notesForVerse(row.number).filter(
                                    (note) =>
                                        side === 'primary' ||
                                        note.anchorType !== 'selection',
                                )}
                                onClick={() => openNotesAt(row.number)}
                            />
                        </div>
                    </div>
                );
            })}
        </div>
    );

    return (
        <>
            <Head title={pageTitle}>
                <meta head-key="robots" name="robots" content="index,follow" />
                <meta
                    head-key="description"
                    name="description"
                    content={pageDescription}
                />
                <link
                    head-key="canonical"
                    rel="canonical"
                    href={canonicalUrl}
                />
                <meta head-key="og:type" property="og:type" content="article" />
                <meta
                    head-key="og:site_name"
                    property="og:site_name"
                    content="Open Bible"
                />
                <meta
                    head-key="og:title"
                    property="og:title"
                    content={pageTitle}
                />
                <meta
                    head-key="og:description"
                    property="og:description"
                    content={pageDescription}
                />
                <meta
                    head-key="og:url"
                    property="og:url"
                    content={canonicalUrl}
                />
                {chapterArtwork && (
                    <meta
                        head-key="og:image"
                        property="og:image"
                        content={new URL(
                            chapterArtwork.imageUrl,
                            canonicalUrl,
                        ).toString()}
                    />
                )}
                <meta
                    head-key="twitter:card"
                    name="twitter:card"
                    content={chapterArtwork ? 'summary_large_image' : 'summary'}
                />
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: serialiseStructuredData(structuredData),
                    }}
                />
                {comparisonSwapStyles && <style>{comparisonSwapStyles}</style>}
            </Head>
            <div
                className={`min-h-screen [overflow-anchor:none] lg:pl-(--ob-nav-width) ${typography.theme === 'dark' ? 'bg-[#141512] text-stone-100' : 'bg-[#eee9df] text-[#25221e]'}`}
            >
                <aside
                    className={`fixed inset-y-0 left-0 z-40 hidden w-(--ob-nav-width) border-r lg:block ${typography.theme === 'dark' ? 'border-white/12' : 'border-stone-200'}`}
                >
                    <ReaderLibrary
                        activeBookCode={book.code}
                        books={libraryBooks}
                        dark={typography.theme === 'dark'}
                    />
                </aside>

                <header
                    ref={readerToolbarRef}
                    data-reader-toolbar
                    className={`fixed top-0 right-0 left-0 z-30 flex h-[3.75rem] items-center justify-end border-b px-2 sm:px-6 shadow-[0_8px_24px_rgba(67,56,43,0.12)] lg:left-(--ob-nav-width) lg:px-12 ${typography.theme === 'dark' ? 'border-white/12 bg-[#191a17]' : 'border-stone-200/70 bg-[#f7f3eb]'}`}
                >
                    <div
                        className={`flex items-center gap-2.5 sm:gap-5 ${typography.theme === 'dark' ? 'text-stone-100' : 'text-stone-950'}`}
                    >
                        <Link
                            href="/search"
                            aria-label="Search"
                            className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-950"
                        >
                            <Search className="size-5" />
                        </Link>
                        {edition.variantProfile === 'oeb' && (
                            <div
                                ref={editionPreferencesRef}
                                className="relative"
                            >
                                <button
                                    type="button"
                                    aria-label="Edition preferences"
                                    aria-expanded={editionPreferencesOpen}
                                    onClick={() => {
                                        setEditionPreferencesOpen(
                                            (open) => !open,
                                        );
                                        setTypographyOpen(false);
                                        setOutlineOpen(false);
                                        setHighlightOpen(false);
                                    }}
                                    className="cursor-pointer rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-stone-950"
                                >
                                    <MoreHorizontal className="size-5" />
                                </button>
                                {editionPreferencesOpen && (
                                    <section className="absolute top-10 right-0 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-[#fffdf9] p-5 text-stone-900 shadow-[0_20px_60px_rgba(41,37,36,0.2)]">
                                        <div className="mb-5">
                                            <p className="font-serif text-xl font-semibold">
                                                {edition.abbreviation}{' '}
                                                preferences
                                            </p>
                                            <p className="mt-1 text-xs text-stone-500">
                                                Options supplied by{' '}
                                                {edition.name}
                                            </p>
                                        </div>
                                        <div className="grid gap-4">
                                            <PreferenceSelect
                                                label="Spelling"
                                                value={
                                                    preferences.spelling ?? 'us'
                                                }
                                                options={[
                                                    {
                                                        value: 'cth',
                                                        label: 'Commonwealth',
                                                    },
                                                    {
                                                        value: 'us',
                                                        label: 'American',
                                                    },
                                                ]}
                                                onChange={(value) =>
                                                    updatePreference(
                                                        'spelling',
                                                        value as 'cth' | 'us',
                                                    )
                                                }
                                            />
                                            <PreferenceSelect
                                                label="Gender language"
                                                value={
                                                    preferences.gender ?? 'neut'
                                                }
                                                options={[
                                                    {
                                                        value: 'neut',
                                                        label: 'Gender neutral',
                                                    },
                                                    {
                                                        value: 'masc',
                                                        label: 'Traditional masculine',
                                                    },
                                                ]}
                                                onChange={(value) =>
                                                    updatePreference(
                                                        'gender',
                                                        value as
                                                            'neut' | 'masc',
                                                    )
                                                }
                                            />
                                            <PreferenceSelect
                                                label="Versification"
                                                value={
                                                    preferences.versification ??
                                                    'nrsv'
                                                }
                                                options={[
                                                    {
                                                        value: 'nrsv',
                                                        label: 'NRSV',
                                                    },
                                                    {
                                                        value: 'jps',
                                                        label: 'JPS',
                                                    },
                                                ]}
                                                onChange={(value) =>
                                                    updatePreference(
                                                        'versification',
                                                        value as 'nrsv' | 'jps',
                                                    )
                                                }
                                            />
                                            <PreferenceSelect
                                                label="Gehenna"
                                                value={
                                                    preferences.gehenna ??
                                                    'gehenna'
                                                }
                                                options={[
                                                    {
                                                        value: 'gehenna',
                                                        label: 'Gehenna',
                                                    },
                                                    {
                                                        value: 'pit',
                                                        label: 'The Pit',
                                                    },
                                                ]}
                                                onChange={(value) =>
                                                    updatePreference(
                                                        'gehenna',
                                                        value as
                                                            'gehenna' | 'pit',
                                                    )
                                                }
                                            />
                                            <PreferenceSelect
                                                label="Ioudaioi"
                                                value={
                                                    preferences.ioudaioi ??
                                                    'ioudaioi'
                                                }
                                                options={[
                                                    {
                                                        value: 'ioudaioi',
                                                        label: 'Contextual',
                                                    },
                                                    {
                                                        value: 'jew',
                                                        label: 'The Jews',
                                                    },
                                                ]}
                                                onChange={(value) =>
                                                    updatePreference(
                                                        'ioudaioi',
                                                        value as
                                                            'ioudaioi' | 'jew',
                                                    )
                                                }
                                            />
                                        </div>
                                    </section>
                                )}
                            </div>
                        )}
                        <Sheet
                            open={readerNavOpen}
                            onOpenChange={setReaderNavOpen}
                        >
                            <SheetTrigger asChild>
                                <button
                                    type="button"
                                    aria-label="Open navigation"
                                    className={`grid size-7 shrink-0 place-items-center rounded-full sm:size-10 lg:hidden ${readerControl}`}
                                >
                                    <Menu className="size-5" />
                                </button>
                            </SheetTrigger>
                            <SheetContent
                                side="left"
                                aria-describedby={undefined}
                                className="w-[min(84vw,320px)] p-0 motion-reduce:animate-none lg:hidden"
                            >
                                <SheetTitle className="sr-only">
                                    Reader navigation
                                </SheetTitle>
                                <ReaderLibrary
                                    activeBookCode={book.code}
                                    books={libraryBooks}
                                    dark={typography.theme === 'dark'}
                                    onNavigate={() => setReaderNavOpen(false)}
                                />
                            </SheetContent>
                        </Sheet>
                    </div>
                </header>

                <section
                    className="relative h-[max(14rem,36svh)] overflow-hidden sm:h-[30rem] lg:h-[25.5rem]"
                    style={
                        bookReadingTransition
                            ? { viewTransitionName: 'book-card' }
                            : undefined
                    }
                >
                    <div
                        data-reader-hero-artwork
                        className="absolute inset-0 overflow-hidden"
                    >
                        {chapterArtwork ? (
                            <div
                                ref={heroArtworkRef}
                                className={`absolute inset-x-0 -bottom-[18%] will-change-transform ${chapterArtwork.focalPoint?.y != null ? 'top-[3.75rem]' : '-top-[18%]'}`}
                            >
                                <img
                                    src={chapterArtwork.imageUrl}
                                    alt={chapterArtwork.altText}
                                    className="size-full object-cover"
                                    style={{ objectPosition: imagePosition }}
                                />
                            </div>
                        ) : (
                            <div
                                aria-hidden="true"
                                className="absolute inset-0"
                                style={{
                                    backgroundColor:
                                        typography.theme === 'dark'
                                            ? bookGradient.darkBackgroundColor
                                            : bookGradient.backgroundColor,
                                    backgroundImage:
                                        typography.theme === 'dark'
                                            ? bookGradient.darkBackgroundImage
                                            : bookGradient.backgroundImage,
                                }}
                            />
                        )}
                        <div
                            aria-hidden="true"
                            className={`absolute inset-0 ${typography.theme === 'dark' ? 'bg-[linear-gradient(90deg,rgba(7,8,7,0.82)_0%,rgba(7,8,7,0.5)_43%,rgba(7,8,7,0.36)_72%,rgba(7,8,7,0.5)_100%)]' : 'bg-gradient-to-r from-[#f5ead5]/95 via-[#f5ead5]/38 to-transparent'}`}
                        />
                    </div>
                    <div
                        ref={heroTextRef}
                        data-reader-hero-text
                        className="absolute inset-x-0 bottom-12 z-10 px-7 will-change-transform sm:bottom-[4.25rem] sm:px-12 lg:bottom-15 lg:px-[3.4rem]"
                    >
                        <p
                            className="inline-flex rounded-full bg-black/60 px-3 py-1.5 text-[0.67rem] font-semibold tracking-[0.24em] text-[#fff4e7] uppercase shadow-sm backdrop-blur-[2px]"
                            style={
                                bookReadingTransition
                                    ? { viewTransitionName: 'book-category' }
                                    : undefined
                            }
                        >
                            {bookMetadata.category}
                        </p>
                        <h1
                            lang={edition.language}
                            dir="auto"
                            className="mt-3 text-left font-serif text-[clamp(2rem,9.5vw,4.4rem)] [overflow-wrap:anywhere] leading-none font-black tracking-[-0.04em] lg:text-[4.8rem] [&:lang(ar)]:leading-[1.4]"
                            style={
                                bookReadingTransition
                                    ? { viewTransitionName: 'book-title' }
                                    : undefined
                            }
                        >
                            {book.name}
                        </h1>
                        <div className="mt-5 h-0.5 w-16 bg-[#bd6b32]" />
                        <p className="mt-4 font-serif text-xl">
                            Chapter {chapter}
                        </p>
                    </div>
                </section>

                <main
                    ref={readerMainRef}
                    data-reader-main
                    data-red-letter-words={
                        redLetterWordsEnabled ? 'true' : undefined
                    }
                    className={`relative z-20 -mt-7 min-h-screen rounded-t-[2rem] shadow-[0_-8px_30px_rgba(62,49,30,0.06)] lg:rounded-t-[1.8rem] ${readerSurface}`}
                    style={
                        {
                            '--reader-accent':
                                typography.theme === 'dark'
                                    ? '#f29a5a'
                                    : '#b85c26',
                            '--reader-words-of-jesus':
                                typography.theme === 'dark'
                                    ? '#f08a82'
                                    : '#a33a32',
                            viewTransitionName: bookReadingTransition
                                ? 'reader-panel'
                                : undefined,
                        } as CSSProperties
                    }
                >
                    <div
                        className={`mx-auto px-3 sm:px-7 lg:px-14 ${comparison ? 'min-h-screen max-w-[86rem] pb-0' : 'max-w-[52rem] pb-24'}`}
                    >
                        <div
                            className={`sticky top-[3.75rem] z-20 -mx-2 flex h-[5.4rem] items-center justify-between gap-1 rounded-t-[2rem] border-b px-2 backdrop-blur-[2px] lg:rounded-t-[1.8rem] ${readerHeaderSurface}`}
                        >
                            <div className="flex min-w-0 flex-1 items-center gap-1 sm:gap-3">
                                <a
                                    href={
                                        backUrl ??
                                        (typeof window !== 'undefined' &&
                                        new URLSearchParams(
                                            window.location.search,
                                        ).has('from_search')
                                            ? '/search'
                                            : '/books')
                                    }
                                    onClick={
                                        backUrl
                                            ? undefined
                                            : typeof window !== 'undefined' &&
                                                new URLSearchParams(
                                                    window.location.search,
                                                ).has('from_search')
                                              ? returnToSearch
                                              : returnToBooks
                                    }
                                    aria-label={
                                        backUrl
                                            ? 'Back to note'
                                            : typeof window !== 'undefined' &&
                                                new URLSearchParams(
                                                    window.location.search,
                                                ).has('from_search')
                                              ? 'Back to search results'
                                              : 'Back to books'
                                    }
                                    className={`grid size-9 shrink-0 place-items-center rounded-full ${readerControl}`}
                                >
                                    <ArrowLeft className="size-5" />
                                </a>
                                <PassagePicker
                                    key={`${edition.slug}:${book.code}:${chapter}`}
                                    book={book}
                                    chapter={chapter}
                                    books={libraryBooks}
                                    language={edition.language}
                                    disabled={Boolean(comparison)}
                                    onNavigate={(code, number) =>
                                        changeChapter(number, code)
                                    }
                                />
                                {typeof window !== 'undefined' &&
                                    createPortal(
                                        <div className="fixed top-2.5 left-2 z-40 flex items-center gap-1 sm:left-4 lg:left-[16.5rem]">
                                            <div
                                                ref={translationRef}
                                                className={`relative flex h-10 w-[5.5rem] shrink-0 items-center rounded-full border p-1 ${topbarSurface}`}
                                            >
                                                <button
                                                    type="button"
                                                    aria-label={`Translation ${edition.abbreviation}: ${edition.name}`}
                                                    aria-haspopup="dialog"
                                                    aria-expanded={
                                                        translationOpen
                                                    }
                                                    onClick={() => {
                                                        setTranslationOpen(
                                                            (open) => !open,
                                                        );
                                                        setTypographyOpen(
                                                            false,
                                                        );
                                                        setOutlineOpen(false);
                                                        setEditionPreferencesOpen(
                                                            false,
                                                        );
                                                        setHighlightOpen(false);
                                                    }}
                                                    className={`flex h-8 w-full cursor-pointer items-center justify-between gap-1 rounded-full border border-transparent px-2 text-xs font-semibold tracking-[0.08em] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] ${topbarControl} ${readerPanelControlState(translationOpen)}`}
                                                >
                                                    {edition.abbreviation}
                                                    <ChevronDown
                                                        className={`size-3.5 shrink-0 transition-transform ${translationOpen ? 'rotate-180' : ''}`}
                                                    />
                                                </button>
                                                {translationOpen && (
                                                    <section
                                                        role="dialog"
                                                        aria-label="Choose translation"
                                                        className={`fixed top-[5rem] right-4 left-4 z-50 overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] sm:absolute sm:top-12 sm:right-auto sm:left-0 sm:w-[23rem] ${outlineSurface}`}
                                                    >
                                                        <div
                                                            className={`border-b px-5 py-4 ${readerDivider}`}
                                                        >
                                                            <div className="flex items-center justify-between gap-3">
                                                                <h2 className="font-serif text-xl font-semibold">
                                                                    Bible
                                                                    translation
                                                                </h2>
                                                                <Link
                                                                    href="/translations"
                                                                    aria-label="See all Bible translations"
                                                                    className="shrink-0 rounded-sm text-xs font-semibold text-[var(--reader-accent)] underline decoration-current/45 underline-offset-4 hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2"
                                                                >
                                                                    See all
                                                                </Link>
                                                            </div>
                                                            <p
                                                                className={`mt-1 text-xs ${readerMutedText}`}
                                                            >
                                                                Switch this
                                                                reading session
                                                                without changing
                                                                your default.
                                                            </p>
                                                        </div>
                                                        <div className="grid gap-1 p-2">
                                                            {availableEditions.map(
                                                                (available) => {
                                                                    const selected =
                                                                        available.slug ===
                                                                        edition.slug;
                                                                    return (
                                                                        <button
                                                                            key={
                                                                                available.slug
                                                                            }
                                                                            type="button"
                                                                            onClick={() =>
                                                                                switchTranslation(
                                                                                    available.slug,
                                                                                )
                                                                            }
                                                                            className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--reader-accent)] ${selected ? (typography.theme === 'dark' ? 'bg-white/10' : 'bg-[#f4eadc]') : outlineItemHover}`}
                                                                        >
                                                                            <span className="grid h-8 w-16 shrink-0 place-items-center rounded-lg border border-current/15 px-2 font-serif text-xs font-bold whitespace-nowrap">
                                                                                {
                                                                                    available.abbreviation
                                                                                }
                                                                            </span>
                                                                            <span className="min-w-0 flex-1">
                                                                                <span className="block font-serif text-sm font-semibold">
                                                                                    {
                                                                                        available.name
                                                                                    }
                                                                                </span>
                                                                                <span
                                                                                    className={`mt-0.5 block text-[0.68rem] ${readerMutedText}`}
                                                                                >
                                                                                    {
                                                                                        available.language
                                                                                    }
                                                                                    {available.slug ===
                                                                                    defaultEditionSlug
                                                                                        ? ' · Default'
                                                                                        : ''}
                                                                                </span>
                                                                            </span>
                                                                            {selected && (
                                                                                <Check className="size-4 shrink-0" />
                                                                            )}
                                                                        </button>
                                                                    );
                                                                },
                                                            )}
                                                        </div>
                                                        {auth.user &&
                                                            edition.slug !==
                                                                defaultEditionSlug && (
                                                                <div
                                                                    className={`border-t px-4 py-3 ${readerDivider}`}
                                                                >
                                                                    <button
                                                                        type="button"
                                                                        onClick={() =>
                                                                            makeDefaultTranslation(
                                                                                edition.slug,
                                                                            )
                                                                        }
                                                                        className="w-full cursor-pointer rounded-xl px-3 py-2 text-left text-xs font-semibold text-[var(--reader-accent)] transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)]"
                                                                    >
                                                                        Make{' '}
                                                                        {
                                                                            edition.abbreviation
                                                                        }{' '}
                                                                        my
                                                                        default
                                                                        translation
                                                                    </button>
                                                                </div>
                                                            )}
                                                    </section>
                                                )}
                                            </div>
                                            <div
                                                ref={comparisonRef}
                                                className="relative shrink-0"
                                            >
                                                <button
                                                    type="button"
                                                    aria-label="Compare passages"
                                                    aria-haspopup="dialog"
                                                    aria-expanded={
                                                        comparisonOpen
                                                    }
                                                    onClick={() => {
                                                        setComparisonOpen(
                                                            (open) => !open,
                                                        );
                                                        setTranslationOpen(
                                                            false,
                                                        );
                                                        setReaderToolsOpen(
                                                            false,
                                                        );
                                                        setEditionPreferencesOpen(
                                                            false,
                                                        );
                                                    }}
                                                    className={`grid size-10 cursor-pointer place-items-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36] ${comparison || comparisonOpen ? topbarControlActive : `border-transparent ${topbarControl}`}`}
                                                >
                                                    <Columns2 className="size-5" />
                                                </button>

                                                {comparisonOpen && (
                                                    <section
                                                        role="dialog"
                                                        aria-labelledby="comparison-title"
                                                        className={`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-12 sm:left-0 sm:w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] ${outlineSurface}`}
                                                    >
                                                        <div
                                                            className={`flex items-start justify-between gap-3 border-b px-5 py-4 ${readerDivider}`}
                                                        >
                                                            <div>
                                                                <h2
                                                                    id="comparison-title"
                                                                    className="font-serif text-xl font-semibold"
                                                                >
                                                                    Compare
                                                                </h2>
                                                                <p
                                                                    className={`mt-1 text-xs leading-5 ${readerMutedText}`}
                                                                >
                                                                    Read another
                                                                    translation
                                                                    or passage
                                                                    beside this
                                                                    one.
                                                                </p>
                                                            </div>
                                                            {comparison && (
                                                                <button
                                                                    type="button"
                                                                    onClick={
                                                                        closeComparison
                                                                    }
                                                                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold text-[var(--reader-accent)] focus-visible:outline-2 focus-visible:outline-[#805a36] ${outlineItemHover}`}
                                                                >
                                                                    <X className="size-3.5" />
                                                                    Close
                                                                </button>
                                                            )}
                                                        </div>
                                                        <div className="p-3">
                                                            <div
                                                                className={`grid grid-cols-2 rounded-full p-1 ${typography.theme === 'dark' ? 'bg-white/8' : 'bg-[#eee4d6]'}`}
                                                            >
                                                                {(
                                                                    [
                                                                        [
                                                                            'translation',
                                                                            'Translation',
                                                                        ],
                                                                        [
                                                                            'passage',
                                                                            'Passage',
                                                                        ],
                                                                    ] as const
                                                                ).map(
                                                                    ([
                                                                        value,
                                                                        label,
                                                                    ]) => (
                                                                        <button
                                                                            key={
                                                                                value
                                                                            }
                                                                            type="button"
                                                                            onClick={() =>
                                                                                setComparisonTab(
                                                                                    value,
                                                                                )
                                                                            }
                                                                            className={`cursor-pointer rounded-full px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[#805a36] ${comparisonTab === value ? (typography.theme === 'dark' ? 'bg-white/12 text-stone-100 shadow-sm' : 'bg-[#fffdf9] shadow-sm') : typography.theme === 'dark' ? 'text-stone-400 hover:text-stone-100' : 'text-stone-600 hover:text-stone-950'}`}
                                                                        >
                                                                            {
                                                                                label
                                                                            }
                                                                        </button>
                                                                    ),
                                                                )}
                                                            </div>

                                                            {comparisonTab ===
                                                            'translation' ? (
                                                                <div className="mt-3 grid gap-1">
                                                                    {availableEditions
                                                                        .filter(
                                                                            (
                                                                                available,
                                                                            ) =>
                                                                                available.slug !==
                                                                                edition.slug,
                                                                        )
                                                                        .map(
                                                                            (
                                                                                available,
                                                                            ) => (
                                                                                <button
                                                                                    key={
                                                                                        available.slug
                                                                                    }
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        startComparison(
                                                                                            available.slug,
                                                                                        )
                                                                                    }
                                                                                    className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-3 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#805a36] ${outlineItemHover}`}
                                                                                >
                                                                                    <span className="grid h-9 w-16 shrink-0 place-items-center rounded-lg border border-stone-300 px-2 font-serif text-xs font-bold whitespace-nowrap">
                                                                                        {
                                                                                            available.abbreviation
                                                                                        }
                                                                                    </span>
                                                                                    <span>
                                                                                        <span className="block font-serif text-sm font-semibold">
                                                                                            {
                                                                                                available.name
                                                                                            }
                                                                                        </span>
                                                                                        <span
                                                                                            className={`text-xs ${readerMutedText}`}
                                                                                        >
                                                                                            {
                                                                                                available.language
                                                                                            }
                                                                                        </span>
                                                                                    </span>
                                                                                </button>
                                                                            ),
                                                                        )}
                                                                    {availableEditions.length <=
                                                                        1 && (
                                                                        <p className="px-3 py-4 text-sm text-stone-500">
                                                                            No
                                                                            other
                                                                            translation
                                                                            contains
                                                                            this
                                                                            passage.
                                                                        </p>
                                                                    )}
                                                                </div>
                                                            ) : (
                                                                <form
                                                                    className="mt-4"
                                                                    onSubmit={(
                                                                        event,
                                                                    ) => {
                                                                        event.preventDefault();
                                                                        startPassageComparison();
                                                                    }}
                                                                >
                                                                    <label
                                                                        htmlFor="comparison-passage"
                                                                        className="text-xs font-semibold tracking-[0.16em] text-stone-500 uppercase"
                                                                    >
                                                                        Passage
                                                                    </label>
                                                                    <div className="mt-2 flex gap-2">
                                                                        <input
                                                                            id="comparison-passage"
                                                                            value={
                                                                                comparisonPassageInput
                                                                            }
                                                                            onChange={(
                                                                                event,
                                                                            ) => {
                                                                                setComparisonPassageInput(
                                                                                    event
                                                                                        .target
                                                                                        .value,
                                                                                );
                                                                                setComparisonPassageError(
                                                                                    undefined,
                                                                                );
                                                                            }}
                                                                            placeholder="Genesis 1"
                                                                            className={`min-w-0 flex-1 rounded-xl border px-3 py-2.5 text-sm focus:border-[#805a36] focus:outline-none ${typography.theme === 'dark' ? 'border-stone-600 bg-black/20 text-stone-100 placeholder:text-stone-500' : 'border-stone-300 bg-white'}`}
                                                                        />
                                                                        <button
                                                                            type="submit"
                                                                            className="cursor-pointer rounded-xl bg-[#9a5428] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#7f4320] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36]"
                                                                        >
                                                                            Compare
                                                                        </button>
                                                                    </div>
                                                                    {comparisonPassageError && (
                                                                        <p
                                                                            role="alert"
                                                                            className="mt-2 text-xs text-red-700"
                                                                        >
                                                                            {
                                                                                comparisonPassageError
                                                                            }
                                                                        </p>
                                                                    )}
                                                                </form>
                                                            )}
                                                        </div>
                                                    </section>
                                                )}
                                            </div>
                                        </div>,
                                        window.document.body,
                                    )}
                            </div>
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    aria-label="Previous chapter"
                                    title={
                                        comparison
                                            ? 'Close comparison to change chapter'
                                            : undefined
                                    }
                                    disabled={
                                        Boolean(comparison) || chapterIndex <= 0
                                    }
                                    onClick={() =>
                                        changeChapter(
                                            chapters[chapterIndex - 1]!,
                                        )
                                    }
                                    className={`grid size-9 place-items-center rounded-full border disabled:cursor-not-allowed disabled:opacity-35 sm:size-10 ${readerBorderedControl}`}
                                >
                                    <ArrowLeft className="size-4" />
                                </button>
                                <button
                                    type="button"
                                    aria-label="Next chapter"
                                    title={
                                        comparison
                                            ? 'Close comparison to change chapter'
                                            : undefined
                                    }
                                    disabled={
                                        Boolean(comparison) ||
                                        chapterIndex === -1 ||
                                        chapterIndex >= chapters.length - 1
                                    }
                                    onClick={() =>
                                        changeChapter(
                                            chapters[chapterIndex + 1]!,
                                        )
                                    }
                                    className={`grid size-9 place-items-center rounded-full border disabled:cursor-not-allowed disabled:opacity-35 sm:size-10 ${readerBorderedControl}`}
                                >
                                    <ArrowRight className="size-4" />
                                </button>
                                <div
                                    ref={typographyRef}
                                    className="sm:relative"
                                >
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setTypographyOpen((open) => !open);
                                            setEditionPreferencesOpen(false);
                                            setOutlineOpen(false);
                                            setHighlightOpen(false);
                                        }}
                                        aria-label="Typography settings"
                                        aria-expanded={typographyOpen}
                                        className={`grid size-11 place-items-center rounded-full ${readerPanelControl} ${readerPanelControlState(typographyOpen)}`}
                                    >
                                        <span className="font-serif text-lg font-medium">
                                            Aa
                                        </span>
                                    </button>
                                    {typographyOpen && (
                                        <section className="absolute top-full right-0 z-50 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-stone-200 bg-[#fffdf9] p-5 font-sans text-stone-900 shadow-[0_20px_60px_rgba(41,37,36,0.2)] sm:top-12">
                                            <p className="sr-only">
                                                Reading appearance
                                            </p>
                                            <div className="grid gap-5">
                                                <TypographyChoice
                                                    label="Text size"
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
                                                            value,
                                                        )
                                                    }
                                                />
                                                <TypographyChoice
                                                    label="Line spacing"
                                                    value={
                                                        typography.lineSpacing
                                                    }
                                                    options={[
                                                        {
                                                            value: 'compact',
                                                            label: 'Compact',
                                                        },
                                                        {
                                                            value: 'comfortable',
                                                            label: 'Comfortable',
                                                        },
                                                        {
                                                            value: 'relaxed',
                                                            label: 'Relaxed',
                                                        },
                                                    ]}
                                                    onChange={(value) =>
                                                        updateTypography(
                                                            'lineSpacing',
                                                            value,
                                                        )
                                                    }
                                                />
                                            </div>
                                        </section>
                                    )}
                                </div>
                                <div ref={outlineRef} className="sm:relative">
                                    <button
                                        type="button"
                                        aria-label="Chapter outline"
                                        aria-expanded={outlineOpen}
                                        onClick={() => {
                                            setOutlineOpen((open) => !open);
                                            setTypographyOpen(false);
                                            setEditionPreferencesOpen(false);
                                            setHighlightOpen(false);
                                        }}
                                        className={`grid size-9 place-items-center rounded-full sm:size-11 ${readerPanelControl} ${readerPanelControlState(outlineOpen)}`}
                                    >
                                        <List className="size-5" />
                                    </button>
                                    {outlineOpen && (
                                        <section
                                            aria-labelledby="chapter-outline-title"
                                            className={`absolute top-full right-0 z-50 w-[min(28rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] sm:top-12 ${outlineSurface}`}
                                        >
                                            <div
                                                className={`flex items-start justify-between border-b px-5 py-4 ${readerDivider}`}
                                            >
                                                <div>
                                                    <h2
                                                        id="chapter-outline-title"
                                                        className="font-serif text-xl font-semibold"
                                                    >
                                                        Chapter outline
                                                    </h2>
                                                    <p
                                                        className={`mt-1 text-xs ${readerMutedText}`}
                                                    >
                                                        {book.name} · Chapter{' '}
                                                        {chapter}
                                                    </p>
                                                </div>
                                                <button
                                                    type="button"
                                                    aria-label="Close chapter outline"
                                                    onClick={() =>
                                                        setOutlineOpen(false)
                                                    }
                                                    className={`grid size-9 cursor-pointer place-items-center rounded-full ${readerControl}`}
                                                >
                                                    <X className="size-4" />
                                                </button>
                                            </div>
                                            <div className="max-h-[min(30rem,60vh)] overflow-y-auto p-2">
                                                {outline.length ? (
                                                    outline.map((section) => {
                                                        const verseRange =
                                                            section.verseStart &&
                                                            section.verseEnd
                                                                ? section.verseStart ===
                                                                  section.verseEnd
                                                                    ? section.verseStart
                                                                    : `${section.verseStart}–${section.verseEnd}`
                                                                : undefined;

                                                        return (
                                                            <button
                                                                key={
                                                                    section.key
                                                                }
                                                                type="button"
                                                                onClick={() =>
                                                                    navigateToSection(
                                                                        section,
                                                                    )
                                                                }
                                                                data-heading-style={
                                                                    section.style
                                                                }
                                                                className={`grid w-full cursor-pointer grid-cols-[4.5rem_minmax(0,1fr)] items-start gap-3 rounded-xl px-3 text-left focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--reader-accent)] ${section.style.startsWith('ms') ? 'mt-1 py-3.5' : 'py-3 pl-5'} ${outlineItemHover}`}
                                                            >
                                                                <span
                                                                    className={`pt-0.5 text-xs tabular-nums ${readerMutedText}`}
                                                                >
                                                                    {section.style.startsWith(
                                                                        'ms',
                                                                    )
                                                                        ? 'DIVISION'
                                                                        : verseRange
                                                                          ? `vv. ${verseRange}`
                                                                          : '—'}
                                                                </span>
                                                                <span
                                                                    className={`font-serif leading-snug font-semibold ${section.style.startsWith('ms') ? 'text-lg' : 'text-base'}`}
                                                                >
                                                                    {
                                                                        section.title
                                                                    }
                                                                </span>
                                                            </button>
                                                        );
                                                    })
                                                ) : (
                                                    <p
                                                        className={`px-3 py-6 text-sm ${readerMutedText}`}
                                                    >
                                                        No section headings are
                                                        available for this
                                                        chapter.
                                                    </p>
                                                )}
                                            </div>
                                        </section>
                                    )}
                                </div>
                                {typeof window !== 'undefined' &&
                                    createPortal(
                                        <div
                                            ref={highlightRef}
                                            className={`${studyActionClass} max-sm:right-[4.5rem] sm:left-[9.375rem] lg:left-[25.375rem]`}
                                        >
                                            <button
                                                type="button"
                                                aria-label={
                                                    highlights.length
                                                        ? `${highlights.length} highlights in this chapter`
                                                        : 'Highlights'
                                                }
                                                aria-expanded={highlightOpen}
                                                onPointerDown={(event) => {
                                                    if (pendingHighlight)
                                                        event.preventDefault();
                                                }}
                                                onClick={openHighlights}
                                                className={`relative grid size-[2.875rem] cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a95624] sm:size-10 ${topbarControl}`}
                                            >
                                                {highlights.length ? (
                                                    <FilledHighlighter className="size-5" />
                                                ) : (
                                                    <Highlighter className="size-5" />
                                                )}
                                                {highlights.length > 0 && (
                                                    <span
                                                        className={`absolute top-0 right-0 grid size-4 place-items-center rounded-full border bg-[#a64f24] font-sans text-[0.62rem] font-bold text-white shadow-sm ${topbarCountBorder}`}
                                                    >
                                                        {highlights.length}
                                                    </span>
                                                )}
                                            </button>

                                            {highlightOpen && (
                                                <section
                                                    aria-labelledby="highlights-panel-title"
                                                    className={`${studyPanelClass} sm:w-[25rem]`}
                                                >
                                                    <div
                                                        className={`flex items-start justify-between border-b px-5 py-4 ${readerDivider}`}
                                                    >
                                                        <div>
                                                            <h2
                                                                id="highlights-panel-title"
                                                                className="font-serif text-xl font-semibold"
                                                            >
                                                                {pendingHighlight
                                                                    ? 'Highlight selection'
                                                                    : 'Highlights'}
                                                            </h2>
                                                            <p
                                                                className={`mt-1 text-xs ${readerMutedText}`}
                                                            >
                                                                {book.name} ·
                                                                Chapter{' '}
                                                                {chapter}
                                                            </p>
                                                        </div>
                                                        <button
                                                            type="button"
                                                            aria-label="Close highlights"
                                                            onClick={() =>
                                                                setHighlightOpen(
                                                                    false,
                                                                )
                                                            }
                                                            className={`grid size-9 cursor-pointer place-items-center rounded-full ${readerControl}`}
                                                        >
                                                            <X className="size-4" />
                                                        </button>
                                                    </div>

                                                    {pendingHighlight && (
                                                        <div
                                                            className={`border-b p-5 ${readerDivider}`}
                                                        >
                                                            <p className="line-clamp-3 font-serif text-sm italic">
                                                                “
                                                                {
                                                                    pendingHighlight.selectedText
                                                                }
                                                                ”
                                                            </p>
                                                            <p
                                                                className={`mt-4 text-xs font-semibold tracking-[0.16em] uppercase ${readerMutedText}`}
                                                            >
                                                                Choose a colour
                                                                to save
                                                            </p>
                                                            <div className="mt-3 grid gap-2 sm:grid-cols-2">
                                                                {highlightColors.map(
                                                                    (color) => (
                                                                        <button
                                                                            key={
                                                                                color.value
                                                                            }
                                                                            type="button"
                                                                            disabled={
                                                                                highlightProcessing
                                                                            }
                                                                            onPointerDown={(
                                                                                event,
                                                                            ) =>
                                                                                event.preventDefault()
                                                                            }
                                                                            onClick={() =>
                                                                                saveHighlight(
                                                                                    color.value,
                                                                                )
                                                                            }
                                                                            aria-label={`Save as ${highlightLabel(color.value)}`}
                                                                            className={`flex min-w-0 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] disabled:opacity-50 ${readerDivider}`}
                                                                        >
                                                                            <span
                                                                                aria-hidden="true"
                                                                                className={`size-6 shrink-0 rounded-full border-2 border-white shadow-sm ring-1 ring-black/20 ${color.className}`}
                                                                            />
                                                                            <span className="truncate">
                                                                                {highlightLabel(
                                                                                    color.value,
                                                                                )}
                                                                            </span>
                                                                        </button>
                                                                    ),
                                                                )}
                                                            </div>
                                                        </div>
                                                    )}

                                                    <div className="max-h-[min(27rem,55vh)] overflow-y-auto p-2">
                                                        {highlights.length ? (
                                                            highlights.map(
                                                                (highlight) => {
                                                                    const first =
                                                                        highlight
                                                                            .segments[0];
                                                                    const last =
                                                                        highlight.segments.at(
                                                                            -1,
                                                                        );
                                                                    const reference =
                                                                        first?.verse ===
                                                                        last?.verse
                                                                            ? `${book.name} ${chapter}:${first?.verse}`
                                                                            : `${book.name} ${chapter}:${first?.verse}–${last?.verse}`;

                                                                    return (
                                                                        <article
                                                                            key={
                                                                                highlight.id
                                                                            }
                                                                            className={`rounded-xl p-3 ${outlineItemHover}`}
                                                                        >
                                                                            <p className="line-clamp-2 font-serif text-sm leading-relaxed">
                                                                                “
                                                                                {
                                                                                    highlight.selectedText
                                                                                }

                                                                                ”
                                                                            </p>
                                                                            {highlightLabels[
                                                                                highlight
                                                                                    .color
                                                                            ]?.trim() && (
                                                                                <span
                                                                                    className={`mt-2 inline-flex rounded-full border px-2 py-0.5 text-[0.65rem] font-semibold ${readerDivider}`}
                                                                                >
                                                                                    {highlightLabel(
                                                                                        highlight.color,
                                                                                    )}
                                                                                </span>
                                                                            )}
                                                                            <div className="mt-3 flex items-center gap-2">
                                                                                <span
                                                                                    className={`mr-auto text-xs ${readerMutedText}`}
                                                                                >
                                                                                    {
                                                                                        reference
                                                                                    }
                                                                                </span>
                                                                                {highlightColors.map(
                                                                                    (
                                                                                        color,
                                                                                    ) => (
                                                                                        <button
                                                                                            key={
                                                                                                color.value
                                                                                            }
                                                                                            type="button"
                                                                                            onClick={() =>
                                                                                                updateHighlightColor(
                                                                                                    highlight,
                                                                                                    color.value,
                                                                                                )
                                                                                            }
                                                                                            aria-label={`Change to ${highlightLabel(color.value)}`}
                                                                                            title={highlightLabel(
                                                                                                color.value,
                                                                                            )}
                                                                                            aria-pressed={
                                                                                                highlight.color ===
                                                                                                color.value
                                                                                            }
                                                                                            className={`size-5 rounded-full ${color.className} ${highlight.color === color.value ? 'ring-2 ring-[var(--reader-accent)] ring-offset-2' : 'ring-1 ring-black/20'}`}
                                                                                        />
                                                                                    ),
                                                                                )}
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        removeHighlight(
                                                                                            highlight,
                                                                                        )
                                                                                    }
                                                                                    aria-label={`Remove highlight: ${highlight.selectedText}`}
                                                                                    className="ml-1 grid size-7 place-items-center rounded-full text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-950/50"
                                                                                >
                                                                                    <Trash2 className="size-3.5" />
                                                                                </button>
                                                                            </div>
                                                                        </article>
                                                                    );
                                                                },
                                                            )
                                                        ) : (
                                                            <p
                                                                className={`px-3 py-6 text-center text-sm leading-6 ${readerMutedText}`}
                                                            >
                                                                Select words in
                                                                the reading
                                                                text, then
                                                                choose a colour
                                                                to save your
                                                                first highlight.
                                                            </p>
                                                        )}
                                                    </div>
                                                </section>
                                            )}
                                        </div>,
                                        window.document.body,
                                    )}
                                {typeof window !== 'undefined' &&
                                    createPortal(
                                        <div
                                            ref={bookmarkRef}
                                            className={`${studyActionClass} max-sm:right-4 sm:left-[12rem] lg:left-[28rem]`}
                                        >
                                            <button
                                                type="button"
                                                aria-label={
                                                    bookmarks.length
                                                        ? `${bookmarks.length} bookmarks in this chapter`
                                                        : 'Save a passage'
                                                }
                                                aria-expanded={bookmarkOpen}
                                                onClick={openBookmarks}
                                                className={`relative grid size-[2.875rem] cursor-pointer place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#a95624] sm:size-10 ${topbarControl}`}
                                            >
                                                <Bookmark
                                                    className={`size-5 ${bookmarks.length ? 'fill-current' : ''}`}
                                                />
                                                {bookmarks.length > 1 && (
                                                    <span
                                                        className={`absolute top-0 right-0 grid size-4 place-items-center rounded-full border bg-[#a64f24] font-sans text-[0.62rem] font-bold text-white shadow-sm ${topbarCountBorder}`}
                                                    >
                                                        {bookmarks.length}
                                                    </span>
                                                )}
                                            </button>

                                            {bookmarkOpen && (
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
                                                                {bookmarkMode ===
                                                                'list'
                                                                    ? `Bookmarks in ${book.name} ${chapter}`
                                                                    : bookmarkMode ===
                                                                        'edit'
                                                                      ? 'Edit bookmark'
                                                                      : 'Save passage'}
                                                            </h2>
                                                            {bookmarkMode !==
                                                                'list' && (
                                                                <p
                                                                    className={`mt-1 text-xs ${readerMutedText}`}
                                                                >
                                                                    {book.name}{' '}
                                                                    · Chapter{' '}
                                                                    {chapter}
                                                                </p>
                                                            )}
                                                        </div>
                                                        <button
                                                            type="button"
                                                            aria-label="Close bookmarks"
                                                            onClick={() =>
                                                                setBookmarkOpen(
                                                                    false,
                                                                )
                                                            }
                                                            className={`grid size-9 shrink-0 place-items-center rounded-full ${readerControl}`}
                                                        >
                                                            <X className="size-4" />
                                                        </button>
                                                    </div>

                                                    {bookmarkMode === 'list' ? (
                                                        <div className="max-h-[min(30rem,65vh)] overflow-y-auto p-3">
                                                            <div className="grid gap-2">
                                                                {bookmarks.map(
                                                                    (
                                                                        bookmark,
                                                                    ) => (
                                                                        <article
                                                                            key={
                                                                                bookmark.id
                                                                            }
                                                                            className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${readerDivider}`}
                                                                        >
                                                                            <div className="min-w-0">
                                                                                <p className="font-serif text-base font-semibold">
                                                                                    {bookmark.title ||
                                                                                        bookmarkReference(
                                                                                            bookmark,
                                                                                        )}
                                                                                </p>
                                                                                <p
                                                                                    className={`mt-1 text-xs ${readerMutedText}`}
                                                                                >
                                                                                    {bookmarkReference(
                                                                                        bookmark,
                                                                                    )}
                                                                                </p>
                                                                            </div>
                                                                            <div className="flex shrink-0 gap-1">
                                                                                <button
                                                                                    type="button"
                                                                                    onClick={() =>
                                                                                        beginEditBookmark(
                                                                                            bookmark,
                                                                                        )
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
                                                                                    onClick={() =>
                                                                                        removeBookmark(
                                                                                            bookmark,
                                                                                        )
                                                                                    }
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
                                                                    ),
                                                                )}
                                                            </div>
                                                            <button
                                                                type="button"
                                                                onClick={
                                                                    beginCreateBookmark
                                                                }
                                                                className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-positive px-4 py-3 text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive"
                                                            >
                                                                <Plus className="size-4" />
                                                                Save another
                                                                passage
                                                            </button>
                                                            <Link
                                                                href="/bookmarks"
                                                                className={`mt-2 block rounded-lg py-2 text-center text-xs font-semibold ${readerMutedText}`}
                                                            >
                                                                View all
                                                                bookmarks
                                                            </Link>
                                                        </div>
                                                    ) : (
                                                        <div className="grid gap-4 p-5">
                                                            <label className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                                                <span
                                                                    className={
                                                                        readerMutedText
                                                                    }
                                                                >
                                                                    Title{' '}
                                                                    <span className="normal-case">
                                                                        (optional)
                                                                    </span>
                                                                </span>
                                                                <input
                                                                    value={
                                                                        bookmarkTitle
                                                                    }
                                                                    onChange={(
                                                                        event,
                                                                    ) =>
                                                                        setBookmarkTitle(
                                                                            event
                                                                                .target
                                                                                .value,
                                                                        )
                                                                    }
                                                                    maxLength={
                                                                        120
                                                                    }
                                                                    placeholder={`${book.name} ${chapter}`}
                                                                    className={`rounded-xl border bg-transparent px-3 py-2.5 text-sm font-normal tracking-normal normal-case outline-none focus:border-[var(--reader-accent)] focus:ring-2 focus:ring-[var(--reader-accent)]/20 ${readerDivider}`}
                                                                />
                                                            </label>
                                                            <div className="grid grid-cols-2 gap-3">
                                                                <div className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                                                    <span
                                                                        className={
                                                                            readerMutedText
                                                                        }
                                                                    >
                                                                        From
                                                                        verse
                                                                    </span>
                                                                    <CustomSelect
                                                                        label="From verse"
                                                                        value={
                                                                            bookmarkVerseStart
                                                                        }
                                                                        onChange={(
                                                                            value,
                                                                        ) => {
                                                                            setBookmarkVerseStart(
                                                                                value,
                                                                            );
                                                                            if (
                                                                                !value
                                                                            )
                                                                                setBookmarkVerseEnd(
                                                                                    '',
                                                                                );
                                                                            else if (
                                                                                !bookmarkVerseEnd
                                                                            )
                                                                                setBookmarkVerseEnd(
                                                                                    value,
                                                                                );
                                                                        }}
                                                                        options={[
                                                                            {
                                                                                value: '',
                                                                                label: 'Whole chapter',
                                                                            },
                                                                            ...verseNumbers.map(
                                                                                (
                                                                                    verse,
                                                                                ) => ({
                                                                                    value: verse,
                                                                                    label: verse,
                                                                                }),
                                                                            ),
                                                                        ]}
                                                                        theme={
                                                                            typography.theme
                                                                        }
                                                                        triggerClassName="text-sm font-normal tracking-normal normal-case"
                                                                    />
                                                                </div>
                                                                <div className="grid gap-1.5 text-xs font-semibold tracking-wide uppercase">
                                                                    <span
                                                                        className={
                                                                            readerMutedText
                                                                        }
                                                                    >
                                                                        To verse
                                                                    </span>
                                                                    <CustomSelect
                                                                        label="To verse"
                                                                        value={
                                                                            bookmarkVerseEnd
                                                                        }
                                                                        disabled={
                                                                            !bookmarkVerseStart
                                                                        }
                                                                        onChange={(
                                                                            value,
                                                                        ) =>
                                                                            setBookmarkVerseEnd(
                                                                                value,
                                                                            )
                                                                        }
                                                                        options={verseNumbers.map(
                                                                            (
                                                                                verse,
                                                                            ) => ({
                                                                                value: verse,
                                                                                label: verse,
                                                                            }),
                                                                        )}
                                                                        theme={
                                                                            typography.theme
                                                                        }
                                                                        triggerClassName="text-sm font-normal tracking-normal normal-case"
                                                                    />
                                                                </div>
                                                            </div>
                                                            {bookmarkError && (
                                                                <p
                                                                    role="alert"
                                                                    className="text-sm text-red-700"
                                                                >
                                                                    {
                                                                        bookmarkError
                                                                    }
                                                                </p>
                                                            )}
                                                            <div className="flex gap-2">
                                                                <button
                                                                    type="button"
                                                                    disabled={
                                                                        bookmarkProcessing
                                                                    }
                                                                    onClick={
                                                                        saveBookmark
                                                                    }
                                                                    className="flex-1 rounded-xl bg-positive px-4 py-3 text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive disabled:opacity-60"
                                                                >
                                                                    {bookmarkProcessing
                                                                        ? 'Saving…'
                                                                        : bookmarkMode ===
                                                                            'edit'
                                                                          ? 'Save changes'
                                                                          : 'Save bookmark'}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() =>
                                                                        bookmarks.length >
                                                                        1
                                                                            ? setBookmarkMode(
                                                                                  'list',
                                                                              )
                                                                            : setBookmarkOpen(
                                                                                  false,
                                                                              )
                                                                    }
                                                                    className={`rounded-xl px-4 py-3 text-sm font-semibold ${outlineItemHover}`}
                                                                >
                                                                    Cancel
                                                                </button>
                                                            </div>
                                                            {bookmarkMode ===
                                                                'edit' &&
                                                                editingBookmark && (
                                                                    <div className="grid gap-2 border-t border-[var(--reader-border)] pt-4 sm:grid-cols-2">
                                                                        <button
                                                                            type="button"
                                                                            onClick={
                                                                                beginCreateBookmark
                                                                            }
                                                                            className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold ${outlineItemHover}`}
                                                                        >
                                                                            <Plus className="size-4" />
                                                                            Save
                                                                            another
                                                                            passage
                                                                        </button>
                                                                        <button
                                                                            type="button"
                                                                            onClick={() =>
                                                                                removeBookmark(
                                                                                    editingBookmark,
                                                                                )
                                                                            }
                                                                            className="flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 dark:text-red-300 dark:hover:bg-red-950/50"
                                                                        >
                                                                            <Trash2 className="size-4" />
                                                                            Remove
                                                                            bookmark
                                                                        </button>
                                                                    </div>
                                                                )}
                                                        </div>
                                                    )}
                                                </section>
                                            )}
                                        </div>,
                                        window.document.body,
                                    )}
                                {(canUseOriginalLanguageTools ||
                                    edition.capabilities.redLetterWords) &&
                                    typeof window !== 'undefined' &&
                                    createPortal(
                                        <div
                                            ref={readerToolsRef}
                                            className="fixed top-2.5 left-[9rem] z-40 sm:left-[14.625rem] lg:left-[30.625rem]"
                                        >
                                            <button
                                                type="button"
                                                aria-label="Translation tools settings"
                                                aria-expanded={readerToolsOpen}
                                                onClick={() => {
                                                    setReaderToolsOpen(
                                                        (open) => !open,
                                                    );
                                                    setEditionPreferencesOpen(
                                                        false,
                                                    );
                                                    setTranslationOpen(false);
                                                    setTypographyOpen(false);
                                                    setOutlineOpen(false);
                                                    setHighlightOpen(false);
                                                    setBookmarkOpen(false);
                                                }}
                                                className={`grid size-10 cursor-pointer place-items-center rounded-full border transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36] ${readerToolsOpen ? topbarControlActive : `border-transparent ${topbarControl}`}`}
                                            >
                                                <Settings className="size-5" />
                                            </button>

                                            {readerToolsOpen && (
                                                <section
                                                    aria-labelledby="translation-tools-title"
                                                    className={`fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:top-12 sm:left-0 sm:w-[min(23rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border font-sans shadow-[0_20px_60px_rgba(41,37,36,0.22)] ${outlineSurface}`}
                                                >
                                                    <div
                                                        className={`border-b px-5 py-4 ${readerDivider}`}
                                                    >
                                                        <h2
                                                            id="translation-tools-title"
                                                            className="font-serif text-xl font-semibold"
                                                        >
                                                            Translation tools
                                                        </h2>
                                                        <p
                                                            className={`mt-1 text-xs leading-5 ${readerMutedText}`}
                                                        >
                                                            Features available
                                                            in {edition.name}
                                                        </p>
                                                    </div>
                                                    <div className="grid gap-1 p-2">
                                                        {canUseOriginalLanguageTools && (
                                                            <button
                                                                type="button"
                                                                role="switch"
                                                                aria-checked={
                                                                    originalLanguageToolsEnabled
                                                                }
                                                                disabled={
                                                                    originalLanguageToolsSaving
                                                                }
                                                                onClick={
                                                                    toggleOriginalLanguageTools
                                                                }
                                                                className={`flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-xl px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#805a36] disabled:cursor-wait disabled:opacity-60 ${outlineItemHover}`}
                                                            >
                                                                <span className="min-w-0 flex-1">
                                                                    <span className="block font-serif text-sm font-semibold">
                                                                        Original-language
                                                                        tools
                                                                    </span>
                                                                    <span
                                                                        className={`mt-0.5 block text-xs leading-4 ${readerMutedText}`}
                                                                    >
                                                                        Explore
                                                                        Hebrew
                                                                        and
                                                                        Greek
                                                                        word
                                                                        data.
                                                                    </span>
                                                                </span>
                                                                <span
                                                                    aria-hidden="true"
                                                                    className={`relative h-7 w-12 shrink-0 rounded-full border transition ${originalLanguageToolsEnabled ? 'border-[#704827] bg-[#805a36]' : typography.theme === 'dark' ? 'border-stone-600 bg-stone-700' : 'border-[#c8beb1] bg-[#d8d0c5]'}`}
                                                                >
                                                                    <span
                                                                        className={`absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform ${originalLanguageToolsEnabled ? 'translate-x-[1.375rem]' : 'translate-x-0'}`}
                                                                    />
                                                                </span>
                                                            </button>
                                                        )}
                                                        {edition.capabilities
                                                            .redLetterWords && (
                                                            <button
                                                                type="button"
                                                                role="switch"
                                                                aria-checked={
                                                                    redLetterWordsEnabled
                                                                }
                                                                disabled={
                                                                    redLetterWordsSaving
                                                                }
                                                                onClick={
                                                                    toggleRedLetterWords
                                                                }
                                                                className={`flex min-h-16 w-full cursor-pointer items-center gap-4 rounded-xl px-3 py-2 text-left transition focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#a33a32] disabled:cursor-wait disabled:opacity-60 ${outlineItemHover}`}
                                                            >
                                                                <span className="min-w-0 flex-1">
                                                                    <span className="block font-serif text-sm font-semibold">
                                                                        Words of
                                                                        Jesus
                                                                    </span>
                                                                    <span
                                                                        className={`mt-0.5 block text-xs leading-4 ${readerMutedText}`}
                                                                    >
                                                                        Show
                                                                        tagged
                                                                        words of
                                                                        Jesus in
                                                                        red.
                                                                    </span>
                                                                </span>
                                                                <span
                                                                    aria-hidden="true"
                                                                    className={`relative h-7 w-12 shrink-0 rounded-full border transition ${redLetterWordsEnabled ? 'border-[#8f302b] bg-[#a33a32]' : typography.theme === 'dark' ? 'border-stone-600 bg-stone-700' : 'border-[#c8beb1] bg-[#d8d0c5]'}`}
                                                                >
                                                                    <span
                                                                        className={`absolute top-1/2 left-0.5 size-5 -translate-y-1/2 rounded-full bg-white shadow-sm transition-transform ${redLetterWordsEnabled ? 'translate-x-[1.375rem]' : 'translate-x-0'}`}
                                                                    />
                                                                </span>
                                                            </button>
                                                        )}
                                                    </div>
                                                </section>
                                            )}
                                        </div>,
                                        window.document.body,
                                    )}
                            </div>
                        </div>

                        {focusedPassage && (
                            <div
                                className={`sticky top-[9.15rem] z-20 -mx-2 flex flex-col gap-3 border-b px-3 py-4 font-sans backdrop-blur-[2px] sm:flex-row sm:items-center sm:justify-between ${readerDivider} ${readerHeaderSurface}`}
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--reader-accent)_14%,transparent)] text-[var(--reader-accent)]">
                                        <Search className="size-4" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="font-serif font-semibold">
                                            {focusedPassage.label}
                                        </p>
                                        <p
                                            className={`font-sans text-xs ${readerMutedText}`}
                                        >
                                            Search result
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href={`/read/${book.code}/${chapter}?translation=${edition.slug}#verse-${focusedPassage.verseStart}`}
                                    className={`inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full border px-4 py-2 font-sans text-sm font-semibold sm:self-auto ${readerBorderedControl}`}
                                >
                                    <BookOpen className="size-4" />
                                    Read in context
                                </Link>
                            </div>
                        )}

                        {focusedBookmark?.verseStart && (
                            <div
                                className={`flex flex-col gap-3 border-b px-1 py-4 sm:flex-row sm:items-center sm:justify-between ${readerDivider}`}
                            >
                                <div className="flex min-w-0 items-center gap-3">
                                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-[color-mix(in_srgb,var(--reader-accent)_14%,transparent)] text-[var(--reader-accent)]">
                                        <Bookmark className="size-4 fill-current" />
                                    </span>
                                    <div className="min-w-0">
                                        <p className="truncate font-serif font-semibold">
                                            {focusedBookmark.title ||
                                                bookmarkReference(
                                                    focusedBookmark,
                                                )}
                                        </p>
                                        <p
                                            className={`font-sans text-xs ${readerMutedText}`}
                                        >
                                            {bookmarkReference(focusedBookmark)}
                                        </p>
                                    </div>
                                </div>
                                <Link
                                    href={`/read/${book.code}/${chapter}`}
                                    className={`inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full border px-4 py-2 font-sans text-sm font-semibold sm:self-auto ${readerBorderedControl}`}
                                >
                                    <BookOpen className="size-4" />
                                    Read full chapter
                                </Link>
                            </div>
                        )}

                        {comparison && (
                            <div
                                onWheel={handleComparisonHeaderWheel}
                                className={`sticky z-20 -mx-2 border-b px-2 py-3 font-sans backdrop-blur-[2px] ${focusedPassage ? 'top-[16.5rem] sm:top-[13.4rem]' : 'top-[9.15rem]'} ${readerDivider} ${readerHeaderSurface}`}
                                aria-label={
                                    comparison.mode === 'passage'
                                        ? 'Compared passages'
                                        : 'Compared translations'
                                }
                            >
                                <div
                                    className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_2.25rem] items-center gap-2 md:hidden"
                                    style={{
                                        viewTransitionName:
                                            'comparison-mobile-labels',
                                    }}
                                >
                                    {(
                                        [
                                            [
                                                'primary',
                                                comparison.mode === 'passage'
                                                    ? `${book.name} ${chapter}`
                                                    : edition.abbreviation,
                                                comparison.mode === 'passage'
                                                    ? `${book.name}, chapter ${chapter}`
                                                    : edition.name,
                                            ],
                                            [
                                                'comparison',
                                                comparison.mode === 'passage'
                                                    ? comparison.label
                                                    : comparison.edition
                                                          .abbreviation,
                                                comparison.mode === 'passage'
                                                    ? comparison.label
                                                    : comparison.edition.name,
                                            ],
                                        ] as const
                                    ).map(([side, abbreviation, name]) => (
                                        <button
                                            key={side}
                                            type="button"
                                            style={{
                                                viewTransitionName: `comparison-${side === 'primary' ? 'left' : 'right'}-mobile-label`,
                                            }}
                                            onClick={() =>
                                                setMobileComparisonSide(side)
                                            }
                                            aria-pressed={
                                                mobileComparisonSide === side
                                            }
                                            className={`cursor-pointer rounded-xl border px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-[var(--reader-accent)] ${mobileComparisonSide === side ? 'border-[var(--reader-accent)] bg-[color-mix(in_srgb,var(--reader-accent)_12%,transparent)] text-[var(--reader-accent)]' : readerBorderedControl}`}
                                        >
                                            <span className="block">
                                                {abbreviation}
                                            </span>
                                            <span className="sr-only">
                                                {name}
                                            </span>
                                        </button>
                                    ))}
                                    <button
                                        type="button"
                                        onClick={closeComparison}
                                        aria-label="Close comparison"
                                        title="Close comparison"
                                        className="grid size-9 cursor-pointer place-items-center rounded-full text-[var(--reader-accent)] opacity-75 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                                <div className="hidden grid-cols-[4.5rem_minmax(0,1fr)_2.25rem] items-center md:grid">
                                    <div className="flex items-center justify-start gap-2">
                                        <button
                                            type="button"
                                            onClick={swapTranslations}
                                            aria-label={
                                                comparison.mode === 'passage'
                                                    ? `Swap passages: show ${comparison.label} first and ${book.name} ${chapter} second`
                                                    : `Swap translations: show ${comparison.edition.name} first and ${edition.name} second`
                                            }
                                            title={
                                                comparison.mode === 'passage'
                                                    ? 'Swap passages'
                                                    : 'Swap translations'
                                            }
                                            className="flex h-8 w-8 cursor-pointer items-center justify-start text-[var(--reader-accent)] opacity-75 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                                        >
                                            <SwapTranslationsIcon className="size-[1.1rem]" />
                                        </button>
                                        <button
                                            type="button"
                                            onClick={toggleComparisonScrollLink}
                                            disabled={
                                                comparison.mode === 'passage'
                                            }
                                            aria-pressed={
                                                comparisonScrollingLinked
                                            }
                                            aria-label={
                                                comparison.mode === 'passage'
                                                    ? 'Passage comparisons scroll independently'
                                                    : comparisonScrollingLinked
                                                      ? 'Unlink column scrolling'
                                                      : 'Link column scrolling'
                                            }
                                            title={
                                                comparison.mode === 'passage'
                                                    ? 'Passage comparisons scroll independently'
                                                    : comparisonScrollingLinked
                                                      ? 'Unlink column scrolling'
                                                      : 'Link column scrolling'
                                            }
                                            className={`grid size-8 place-items-center rounded-full text-[var(--reader-accent)] transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)] ${comparison.mode === 'passage' ? 'cursor-not-allowed opacity-35' : comparisonScrollingLinked ? 'cursor-pointer bg-[color-mix(in_srgb,var(--reader-accent)_14%,transparent)] opacity-100' : 'cursor-pointer opacity-60 hover:opacity-100'}`}
                                        >
                                            {comparisonScrollingLinked ? (
                                                <LinkIcon className="size-[1.05rem]" />
                                            ) : (
                                                <Unlink className="size-[1.05rem]" />
                                            )}
                                        </button>
                                    </div>
                                    <div
                                        className={`relative grid grid-cols-2 items-center gap-x-8 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:w-px before:-translate-x-1/2 ${readerDividerBackground}`}
                                    >
                                        <div
                                            data-comparison-heading="primary"
                                            className="flex items-baseline pl-[1.625rem]"
                                            style={{
                                                viewTransitionName:
                                                    'comparison-left-label',
                                            }}
                                        >
                                            <span className="font-serif text-lg font-semibold">
                                                {comparison.mode === 'passage'
                                                    ? `${book.name} ${chapter}`
                                                    : edition.name}
                                            </span>
                                            <span
                                                className={`ml-2 text-xs ${readerMutedText}`}
                                            >
                                                {edition.abbreviation}
                                            </span>
                                        </div>
                                        <div
                                            data-comparison-heading="comparison"
                                            className="flex items-baseline pl-[1.625rem]"
                                            style={{
                                                viewTransitionName:
                                                    'comparison-right-label',
                                            }}
                                        >
                                            <span className="font-serif text-lg font-semibold">
                                                {comparison.mode === 'passage'
                                                    ? comparison.label
                                                    : comparison.edition.name}
                                            </span>
                                            <span
                                                className={`ml-2 text-xs ${readerMutedText}`}
                                            >
                                                {
                                                    comparison.edition
                                                        .abbreviation
                                                }
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={closeComparison}
                                        aria-label="Close comparison"
                                        title="Close comparison"
                                        className="grid size-9 cursor-pointer place-items-center rounded-full text-[var(--reader-accent)] opacity-75 transition hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--reader-accent)]"
                                    >
                                        <X className="size-4" />
                                    </button>
                                </div>
                            </div>
                        )}

                        <article
                            ref={readerArticleRef}
                            data-reader-chapter-content
                            lang={edition.language}
                            dir={
                                !comparison && edition.language === 'ar'
                                    ? 'rtl'
                                    : 'ltr'
                            }
                            data-edition={edition.slug}
                            onWheelCapture={handleComparisonFrameWheel}
                            className={`${comparison ? 'pt-0' : 'pt-8'} ${comparison?.mode === 'passage' ? (focusedPassage ? 'sticky top-[22.25rem] h-[calc(100vh-22.25rem)] overflow-hidden sm:top-[19.15rem] sm:h-[calc(100vh-19.15rem)]' : 'sticky top-[14.9rem] h-[calc(100vh-14.9rem)] overflow-hidden') : ''} font-serif`}
                            style={{
                                fontSize: articleFontSize,
                                lineHeight: articleLineHeight,
                            }}
                        >
                            {loadError && (
                                <p className="rounded-xl bg-red-50 p-4 font-sans text-sm text-red-800">
                                    {loadError}
                                </p>
                            )}
                            {!document && !loadError && <ReaderTextSkeleton />}
                            {comparison ? (
                                <div
                                    className={
                                        comparison.mode === 'passage'
                                            ? 'h-full min-h-0'
                                            : undefined
                                    }
                                >
                                    {comparisonLoadError && (
                                        <p className="mb-5 rounded-xl bg-red-50 p-4 font-sans text-sm text-red-800">
                                            {comparisonLoadError}
                                        </p>
                                    )}
                                    {document &&
                                        !comparisonDocument &&
                                        !comparisonLoadError && (
                                            <ReaderTextSkeleton comparison />
                                        )}
                                    {comparisonDocument &&
                                        (comparisonScrollingLinked ? (
                                            <div className="relative">
                                                {comparison.mode ===
                                                    'translation' && (
                                                    <div
                                                        data-comparison-chapter-number
                                                        className={`pointer-events-none sticky z-10 hidden h-0 w-16 md:block ${focusedPassage ? 'top-[20.75rem] sm:top-[17.65rem]' : 'top-[13.4rem]'}`}
                                                    >
                                                        <span
                                                            className={`-mt-1 block font-serif leading-none text-[var(--reader-accent)] ${chapter.length >= 3 ? 'text-xl sm:text-[2.75rem]' : 'text-3xl sm:text-[3.5rem]'}`}
                                                        >
                                                            {chapter}
                                                        </span>
                                                    </div>
                                                )}
                                                <div className="md:mr-[2.25rem] md:ml-[4.5rem]">
                                                    {alignedComparisonRows.map(
                                                        (row, rowIndex) => (
                                                            <div
                                                                key={row.number}
                                                                data-comparison-aligned-row={
                                                                    row.number
                                                                }
                                                                className="grid gap-0 py-4 md:grid-cols-2 md:gap-8"
                                                                style={
                                                                    rowIndex > 0
                                                                        ? {
                                                                              borderTop:
                                                                                  '1px dashed color-mix(in srgb, var(--reader-accent) 24%, transparent)',
                                                                          }
                                                                        : undefined
                                                                }
                                                            >
                                                                <div
                                                                    lang={
                                                                        edition.language
                                                                    }
                                                                    dir={
                                                                        edition.language ===
                                                                        'ar'
                                                                            ? 'rtl'
                                                                            : 'ltr'
                                                                    }
                                                                    className={`${mobileComparisonSide === 'primary' ? 'block' : 'hidden'} md:block`}
                                                                    style={{
                                                                        viewTransitionName: `comparison-left-${rowIndex}`,
                                                                    }}
                                                                >
                                                                    {row.primaryHeadings.map(
                                                                        (
                                                                            heading,
                                                                        ) => (
                                                                            <div
                                                                                key={
                                                                                    heading.key
                                                                                }
                                                                                id={`section-${heading.key}`}
                                                                                className={`group/section ms-[1.625rem] flex items-center gap-3 scroll-mt-[9rem] ${isMajorHeading(heading) ? 'mt-1 mb-2' : 'mb-4'}`}
                                                                            >
                                                                                <div className="min-w-0">
                                                                                    <h2
                                                                                        data-heading-style={
                                                                                            heading.style
                                                                                        }
                                                                                        className={
                                                                                            heading.style ===
                                                                                            'd'
                                                                                                ? `font-serif text-sm italic ${readerMutedText}`
                                                                                                : heading.style ===
                                                                                                    'sp'
                                                                                                  ? 'font-serif text-xs font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase'
                                                                                                  : isMajorHeading(
                                                                                                          heading,
                                                                                                      )
                                                                                                    ? 'font-serif text-lg leading-tight font-semibold'
                                                                                                    : `font-sans text-[0.68rem] font-semibold tracking-[0.24em] uppercase ${readerMutedText}`
                                                                                        }
                                                                                    >
                                                                                        {renderInlineSequence(
                                                                                            heading.content,
                                                                                            openFootnote,
                                                                                        )}
                                                                                    </h2>
                                                                                    {parallelReferences(
                                                                                        heading,
                                                                                    )}
                                                                                </div>
                                                                                {notesForSection(
                                                                                    heading,
                                                                                )
                                                                                    .length >
                                                                                    0 && (
                                                                                    <NoteMarker
                                                                                        notes={notesForSection(
                                                                                            heading,
                                                                                        )}
                                                                                        variant="section"
                                                                                        onClick={() =>
                                                                                            openNotesForSection(
                                                                                                heading,
                                                                                            )
                                                                                        }
                                                                                    />
                                                                                )}
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                    <div className="group/verse grid grid-cols-[1.25rem_minmax(0,1fr)_2rem] items-start gap-x-1.5">
                                                                        <span
                                                                            className={`pt-1 text-end font-sans text-sm tabular-nums ${readerMutedText}`}
                                                                        >
                                                                            {
                                                                                row.number
                                                                            }
                                                                        </span>
                                                                        <p
                                                                            data-verse-number={
                                                                                row.number
                                                                            }
                                                                            data-edition={
                                                                                edition.slug
                                                                            }
                                                                        >
                                                                            {row.primary
                                                                                ? renderStyledVerseContent(
                                                                                      row.primary,
                                                                                      openFootnote,
                                                                                      originalLanguageToolsEnabled &&
                                                                                          edition
                                                                                              .capabilities
                                                                                              .originalLanguageTools
                                                                                          ? openWordStudy
                                                                                          : undefined,
                                                                                  )
                                                                                : '—'}
                                                                        </p>
                                                                        <NoteMarker
                                                                            notes={notesForVerse(
                                                                                row.number,
                                                                            )}
                                                                            onClick={() =>
                                                                                openNotesAt(
                                                                                    row.number,
                                                                                )
                                                                            }
                                                                        />
                                                                    </div>
                                                                </div>
                                                                <div
                                                                    data-comparison-readonly
                                                                    lang={
                                                                        comparison
                                                                            .edition
                                                                            .language
                                                                    }
                                                                    dir={
                                                                        comparison
                                                                            .edition
                                                                            .language ===
                                                                        'ar'
                                                                            ? 'rtl'
                                                                            : 'ltr'
                                                                    }
                                                                    className={`${mobileComparisonSide === 'comparison' ? 'block' : 'hidden'} md:block`}
                                                                    style={{
                                                                        viewTransitionName: `comparison-right-${rowIndex}`,
                                                                    }}
                                                                >
                                                                    {row.secondaryHeadings.map(
                                                                        (
                                                                            heading,
                                                                        ) => (
                                                                            <div className="min-w-0">
                                                                                <h2
                                                                                    key={
                                                                                        heading.key
                                                                                    }
                                                                                    data-heading-style={
                                                                                        heading.style
                                                                                    }
                                                                                    className={`ms-[1.625rem] ${heading.style === 'd' ? `mb-4 font-serif text-sm italic ${readerMutedText}` : heading.style === 'sp' ? 'mb-3 font-serif text-xs font-bold tracking-[0.08em] text-[var(--reader-accent)] uppercase' : isMajorHeading(heading) ? 'mt-1 mb-2 font-serif text-lg leading-tight font-semibold' : `mb-4 font-sans text-[0.68rem] font-semibold tracking-[0.24em] uppercase ${readerMutedText}`}`}
                                                                                >
                                                                                    {renderInlineSequence(
                                                                                        heading.content,
                                                                                        openFootnote,
                                                                                    )}
                                                                                </h2>
                                                                                <div className="ms-[1.625rem]">
                                                                                    {parallelReferences(
                                                                                        heading,
                                                                                        comparison.edition,
                                                                                    )}
                                                                                </div>
                                                                            </div>
                                                                        ),
                                                                    )}
                                                                    <div className="group/verse grid grid-cols-[1.25rem_minmax(0,1fr)_2rem] items-start gap-x-1.5">
                                                                        <span
                                                                            className={`pt-1 text-end font-sans text-sm tabular-nums ${readerMutedText}`}
                                                                        >
                                                                            {
                                                                                row.number
                                                                            }
                                                                        </span>
                                                                        <p
                                                                            data-verse-number={
                                                                                row.number
                                                                            }
                                                                            data-edition={
                                                                                comparison
                                                                                    .edition
                                                                                    .slug
                                                                            }
                                                                        >
                                                                            {row.secondary
                                                                                ? renderStyledVerseContent(
                                                                                      row.secondary,
                                                                                      openFootnote,
                                                                                      originalLanguageToolsEnabled &&
                                                                                          comparison
                                                                                              .edition
                                                                                              .capabilities
                                                                                              .originalLanguageTools
                                                                                          ? openWordStudy
                                                                                          : undefined,
                                                                                  )
                                                                                : '—'}
                                                                        </p>
                                                                        <NoteMarker
                                                                            notes={notesForVerse(
                                                                                row.number,
                                                                            ).filter(
                                                                                (
                                                                                    note,
                                                                                ) =>
                                                                                    note.anchorType !==
                                                                                    'selection',
                                                                            )}
                                                                            onClick={() =>
                                                                                openNotesAt(
                                                                                    row.number,
                                                                                )
                                                                            }
                                                                        />
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            <div
                                                className={
                                                    comparison.mode ===
                                                    'passage'
                                                        ? 'relative h-full min-h-0'
                                                        : 'relative'
                                                }
                                            >
                                                {comparison.mode ===
                                                    'translation' && (
                                                    <div
                                                        data-comparison-chapter-number
                                                        className="pointer-events-none absolute top-4 z-10 hidden h-0 w-16 md:block"
                                                    >
                                                        <span
                                                            className={`-mt-1 block font-serif leading-none text-[var(--reader-accent)] ${chapter.length >= 3 ? 'text-xl sm:text-[2.75rem]' : 'text-3xl sm:text-[3.5rem]'}`}
                                                        >
                                                            {chapter}
                                                        </span>
                                                    </div>
                                                )}
                                                <div
                                                    className={`relative grid gap-8 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:hidden before:w-px before:-translate-x-1/2 md:mr-[2.25rem] md:ml-[4.5rem] md:grid-cols-2 md:before:block ${comparison.mode === 'passage' ? 'h-full min-h-0 grid-rows-[minmax(0,1fr)]' : '-mt-1'} ${readerDividerBackground}`}
                                                >
                                                    {renderIndependentComparisonColumn(
                                                        'primary',
                                                    )}
                                                    {renderIndependentComparisonColumn(
                                                        'comparison',
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                </div>
                            ) : (
                                content.map((item, index) =>
                                    item.kind === 'heading' ? (
                                        <div
                                            key={item.key}
                                            id={`section-${item.key}`}
                                            data-heading-style={item.style}
                                            className={`group/section grid scroll-mt-[10rem] grid-cols-[1.5rem_minmax(0,1fr)_2rem] md:grid-cols-[4.5rem_1.5rem_minmax(0,1fr)_2.75rem] items-center gap-x-2 ${readingHeadingLayoutClass(content, index, readerSectionDivider)} ${isMajorHeading(item) ? 'mb-2' : 'mb-4'}`}
                                        >
                                            <div className="col-start-2 min-w-0 md:col-start-3">
                                                <h2
                                                    className={`${headingTextClass(item, readerMutedText)}`}
                                                >
                                                    {renderInlineSequence(
                                                        item.content,
                                                        openFootnote,
                                                    )}
                                                </h2>
                                                {parallelReferences(item)}
                                            </div>
                                            {notesForSection(item).length >
                                                0 && (
                                                <NoteMarker
                                                    notes={notesForSection(
                                                        item,
                                                    )}
                                                    variant="section"
                                                    className="col-start-3 md:col-start-4"
                                                    onClick={() =>
                                                        openNotesForSection(
                                                            item,
                                                        )
                                                    }
                                                />
                                            )}
                                        </div>
                                    ) : item.kind === 'continuation' ? (
                                        <div
                                            key={item.key}
                                            className="grid grid-cols-[1.5rem_minmax(0,1fr)_2rem] md:grid-cols-[4.5rem_1.5rem_minmax(0,1fr)_2.75rem] gap-x-2 py-1.5"
                                        >
                                            <div className="col-start-2 md:col-start-3">
                                                {renderStyledSegments(
                                                    item.key,
                                                    item.content,
                                                    item.segments,
                                                    openFootnote,
                                                    originalLanguageToolsEnabled &&
                                                        edition.capabilities
                                                            .originalLanguageTools
                                                        ? openWordStudy
                                                        : undefined,
                                                )}
                                            </div>
                                        </div>
                                    ) : (
                                        <Fragment key={item.key}>
                                            {index === firstVerseIndex && (
                                                <div
                                                    aria-hidden="true"
                                                    className="mb-3 ps-8 text-5xl leading-none text-[var(--reader-accent)] md:hidden"
                                                >
                                                    {chapter}
                                                </div>
                                            )}
                                            {(item.number === '1' ||
                                                (focusedPassage &&
                                                    item.number ===
                                                        focusedPassage.verseStart)) && (
                                                <div
                                                    className={`pointer-events-none sticky z-10 hidden h-0 w-[4.5rem] md:block ${focusedPassage ? 'top-[17.5rem] sm:top-[14.4rem]' : 'top-[10.15rem]'}`}
                                                >
                                                    <span
                                                        className={`-mt-1 block font-serif leading-none text-[var(--reader-accent)] ${chapter.length >= 3 ? 'text-xl sm:text-[2.75rem]' : 'text-3xl sm:text-[3.5rem]'}`}
                                                    >
                                                        {chapter}
                                                    </span>
                                                </div>
                                            )}
                                            <div
                                                id={`verse-${item.number}`}
                                                className={`group/verse grid scroll-mt-[10rem] grid-cols-[1.5rem_minmax(0,1fr)_2rem] md:grid-cols-[4.5rem_1.5rem_minmax(0,1fr)_2.75rem] items-start gap-x-2 py-1.5 ${item.breakBefore ? 'mt-5' : ''}`}
                                            >
                                                <span
                                                    aria-hidden="true"
                                                    className="hidden md:block"
                                                />
                                                <span
                                                    className={`pt-1 text-end text-sm tabular-nums ${readerMutedText}`}
                                                >
                                                    {item.number}
                                                </span>
                                                <p
                                                    data-verse-number={
                                                        item.number
                                                    }
                                                >
                                                    {renderStyledVerseContent(
                                                        item,
                                                        openFootnote,
                                                        originalLanguageToolsEnabled &&
                                                            edition.capabilities
                                                                .originalLanguageTools
                                                            ? openWordStudy
                                                            : undefined,
                                                    )}
                                                </p>
                                                <NoteMarker
                                                    notes={notesForVerse(
                                                        item.number,
                                                    )}
                                                    onClick={() =>
                                                        openNotesAt(item.number)
                                                    }
                                                />
                                            </div>
                                        </Fragment>
                                    ),
                                )
                            )}
                        </article>
                        {[edition, comparison?.edition]
                            .filter(
                                (item, index) =>
                                    item?.slug === 'osb' &&
                                    (index === 0 || edition.slug !== item.slug),
                            )
                            .map(
                                (item) =>
                                    item && (
                                        <p
                                            key={item.slug}
                                            className={`mt-8 text-sm ${readerMutedText}`}
                                        >
                                            {item.attribution}{' '}
                                            <a
                                                className="underline underline-offset-4"
                                                href="/translation/osb"
                                            >
                                                Source and licence
                                            </a>
                                        </p>
                                    ),
                            )}
                    </div>
                </main>

                {parallelPassage && (
                    <ParallelPassageDrawer
                        target={parallelPassage}
                        open={parallelPassageOpen}
                        onNavigate={(index) =>
                            setParallelPassage((current) =>
                                current ? { ...current, index } : current,
                            )
                        }
                        onClose={() => setParallelPassageOpen(false)}
                    />
                )}

                {noteOpen && (
                    <>
                        <button
                            type="button"
                            aria-label="Close note drawer"
                            onClick={closeNoteDrawer}
                            className={`fixed inset-0 z-[75] cursor-default bg-black/20 transition-[opacity,backdrop-filter] duration-300 motion-reduce:transition-none ${noteClosing ? 'opacity-0' : 'opacity-100'}`}
                            style={{
                                backdropFilter: noteClosing
                                    ? 'blur(0px) grayscale(0%)'
                                    : 'blur(2px) grayscale(55%)',
                            }}
                        />
                        <aside
                            aria-label="Notes"
                            className={`fixed inset-y-0 left-0 z-[80] flex w-full animate-in flex-col border-r border-stone-200 bg-[#fffdf9] text-stone-900 shadow-[18px_0_60px_rgba(30,25,20,0.22)] transition-[transform,max-width] duration-300 ease-out slide-in-from-left motion-reduce:transition-none ${noteExpanded ? 'max-w-none' : 'max-w-[440px]'} ${noteClosing ? '-translate-x-full' : 'translate-x-0'}`}
                        >
                            <header
                                className={`border-b border-stone-200 ${noteExpanded ? 'px-5 py-4 md:px-10 lg:px-16' : 'px-5 py-4'}`}
                            >
                                <div
                                    className={`flex items-center justify-between ${noteExpanded ? 'mx-auto w-full max-w-5xl' : ''}`}
                                >
                                    <div>
                                        <p className="font-sans text-[0.65rem] font-semibold tracking-[0.22em] text-[#9a5428] uppercase">
                                            {book.name} {chapter}
                                        </p>
                                        <h2 className="mt-1 font-serif text-2xl">
                                            {noteMode === 'list'
                                                ? `${noteList.length} ${noteList.length === 1 ? 'note' : 'notes'} here`
                                                : noteMode === 'edit'
                                                  ? 'Edit note'
                                                  : 'New note'}
                                        </h2>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                        {noteMode !== 'list' && (
                                            <>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setNoteReferenceOpen(
                                                            (open) => !open,
                                                        )
                                                    }
                                                    className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-full px-3 font-sans text-sm text-stone-600 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                                    aria-expanded={
                                                        noteReferenceOpen
                                                    }
                                                    aria-controls="note-scripture-reference"
                                                >
                                                    <BookOpen className="size-4" />
                                                    <span className="hidden sm:inline">
                                                        View passage
                                                    </span>
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setNoteExpanded(
                                                            (expanded) =>
                                                                !expanded,
                                                        );
                                                        setNoteReferenceOpen(
                                                            false,
                                                        );
                                                    }}
                                                    className="hidden size-10 cursor-pointer place-items-center rounded-full hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-[#9a5428] sm:grid"
                                                    aria-label={
                                                        noteExpanded
                                                            ? 'Exit fullscreen writing'
                                                            : 'Expand writing area'
                                                    }
                                                    title={
                                                        noteExpanded
                                                            ? 'Exit fullscreen'
                                                            : 'Write fullscreen'
                                                    }
                                                >
                                                    {noteExpanded ? (
                                                        <Minimize2 className="size-5" />
                                                    ) : (
                                                        <Maximize2 className="size-5" />
                                                    )}
                                                </button>
                                            </>
                                        )}
                                        <button
                                            type="button"
                                            onClick={closeNoteDrawer}
                                            className="grid size-10 cursor-pointer place-items-center rounded-full hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                            aria-label="Close notes"
                                        >
                                            <X className="size-5" />
                                        </button>
                                    </div>
                                </div>
                            </header>

                            {noteReferenceOpen && noteMode !== 'list' && (
                                <section
                                    id="note-scripture-reference"
                                    className={`z-10 border-b border-stone-200 bg-[#f7efe3] shadow-[0_18px_45px_rgba(60,45,30,0.13)] ${noteExpanded ? 'absolute top-[89px] right-6 w-[min(28rem,calc(100%-3rem))] rounded-2xl border md:right-10' : ''}`}
                                    aria-label={`Passage: ${noteReference}`}
                                >
                                    <div className="flex items-start justify-between gap-4 px-5 pt-4 pb-3">
                                        <div>
                                            <p className="font-sans text-[0.62rem] font-semibold tracking-[0.2em] text-[#9a5428] uppercase">
                                                Attached passage
                                            </p>
                                            <h3 className="mt-1 font-serif text-lg font-semibold">
                                                {noteAnchor.sectionTitle ??
                                                    noteReference}
                                            </h3>
                                            {noteAnchor.sectionTitle && (
                                                <p className="mt-0.5 font-sans text-xs text-stone-500">
                                                    {noteReference}
                                                </p>
                                            )}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setNoteReferenceOpen(false)
                                            }
                                            className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-black/5 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                            aria-label="Close passage"
                                        >
                                            <X className="size-4" />
                                        </button>
                                    </div>
                                    <div className="max-h-[45vh] overflow-y-auto border-t border-[#dfcdb7] px-5 py-4 font-serif text-[0.98rem] leading-7 text-stone-700">
                                        {noteAnchor.selectedText ? (
                                            <blockquote className="border-l-2 border-[#b66b36] pl-4 italic">
                                                “{noteAnchor.selectedText}”
                                            </blockquote>
                                        ) : notePassage.length ? (
                                            <div className="grid gap-3">
                                                {notePassage.map((item) =>
                                                    item.kind === 'verse' ? (
                                                        <p
                                                            key={item.key}
                                                            className="grid grid-cols-[1.75rem_1fr] gap-2"
                                                        >
                                                            <span className="pt-0.5 font-sans text-xs text-[#9a5428]">
                                                                {item.number}
                                                            </span>
                                                            <span>
                                                                {renderInlineSequence(
                                                                    item.content,
                                                                )}
                                                            </span>
                                                        </p>
                                                    ) : null,
                                                )}
                                            </div>
                                        ) : (
                                            <p className="text-stone-500 italic">
                                                The attached passage will appear
                                                here once selected.
                                            </p>
                                        )}
                                    </div>
                                </section>
                            )}

                            {noteMode === 'list' ? (
                                <div className="flex-1 overflow-y-auto p-5">
                                    <p className="mb-4 font-serif text-sm leading-6 text-stone-500">
                                        {noteList.length === 1
                                            ? 'A note is attached here. Open it to read or edit, or create another note at the same location.'
                                            : 'Several notes are attached here. Choose one to read or edit, or create another at the same location.'}
                                    </p>
                                    <div className="grid gap-3">
                                        {noteList.map((note) => (
                                            <article
                                                key={note.id}
                                                className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-50/70 transition hover:border-[#c99d78] hover:bg-[#fbf5eb]"
                                            >
                                                <div className="p-4">
                                                    <h3 className="font-serif text-lg font-semibold">
                                                        {note.title}
                                                    </h3>
                                                    {note.selectedText && (
                                                        <p className="mt-2 border-l-2 border-[#c99d78] pl-3 font-serif text-sm text-stone-500 italic">
                                                            “{note.selectedText}
                                                            ”
                                                        </p>
                                                    )}
                                                    <p className="mt-2 line-clamp-3 font-serif text-sm leading-6 text-stone-600">
                                                        {notePreview(
                                                            note.bodyMarkdown,
                                                        )}
                                                    </p>
                                                </div>
                                                <div className="note-card-actions flex items-center justify-end border-t border-stone-200 px-3 py-2">
                                                    <Link
                                                        href={`/notes/${note.id}`}
                                                        className="note-card-action inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 font-serif text-sm font-semibold text-stone-700 hover:bg-white hover:text-stone-950 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                                    >
                                                        <BookOpen className="size-4" />
                                                        Read
                                                    </Link>
                                                    <span
                                                        aria-hidden="true"
                                                        className="note-card-action-separator mx-1 h-5 w-px bg-stone-300"
                                                    />
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            beginEditNote(note)
                                                        }
                                                        className="note-card-action inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-2 font-serif text-sm font-semibold text-stone-700 hover:bg-white hover:text-stone-950 focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                                    >
                                                        <Pencil className="size-4" />
                                                        Edit
                                                    </button>
                                                </div>
                                            </article>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() =>
                                            noteListAnchor &&
                                            beginCreateNote(noteListAnchor)
                                        }
                                        disabled={!noteListAnchor}
                                        className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full bg-positive px-5 py-2.5 font-serif text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive"
                                    >
                                        <Plus className="size-4" /> Create note
                                    </button>
                                </div>
                            ) : (
                                <div
                                    className={`flex-1 overflow-y-auto ${noteExpanded ? 'px-5 py-8 md:px-10 lg:px-16' : 'px-5 py-5'}`}
                                >
                                    <div
                                        className={
                                            noteExpanded
                                                ? 'mx-auto w-full max-w-5xl'
                                                : ''
                                        }
                                    >
                                        {noteAnchor.selectedText && (
                                            <blockquote className="mb-5 border-l-2 border-[#b66b36] bg-[#f7efe3] px-4 py-3 font-serif text-sm leading-6 text-stone-600">
                                                “{noteAnchor.selectedText}”
                                            </blockquote>
                                        )}
                                        <div
                                            className={
                                                noteExpanded
                                                    ? 'mb-6 grid gap-5 md:grid-cols-[15rem_minmax(0,1fr)] md:items-end'
                                                    : ''
                                            }
                                        >
                                            {noteAnchor.type !==
                                                'selection' && (
                                                <div
                                                    className={`${noteExpanded ? '' : 'mb-4'} grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase`}
                                                >
                                                    <span>Attach to</span>
                                                    <CustomSelect
                                                        label="Attach to"
                                                        value={noteAnchor.type}
                                                        onChange={(value) =>
                                                            updateNoteAnchorType(
                                                                value as NoteAnchorType,
                                                            )
                                                        }
                                                        options={[
                                                            {
                                                                value: 'verse',
                                                                label: 'This verse',
                                                            },
                                                            {
                                                                value: 'range',
                                                                label: 'Verse range',
                                                            },
                                                            {
                                                                value: 'section',
                                                                label: 'This section',
                                                            },
                                                        ]}
                                                        triggerClassName="min-h-[54px] px-4 py-3 font-serif text-lg font-normal tracking-normal normal-case"
                                                    />
                                                </div>
                                            )}
                                            <label className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                                Title
                                                <input
                                                    value={noteTitle}
                                                    onChange={(event) => {
                                                        setNoteTitleAutomatic(
                                                            false,
                                                        );
                                                        setNoteTitle(
                                                            event.target.value,
                                                        );
                                                    }}
                                                    maxLength={180}
                                                    autoFocus
                                                    placeholder="Give this note a title"
                                                    className="rounded-xl border border-stone-300 bg-white px-4 py-3 font-serif text-lg font-normal tracking-normal text-stone-900 normal-case outline-none focus:border-[#9a5428] focus:ring-2 focus:ring-[#9a5428]/15"
                                                />
                                            </label>
                                        </div>
                                        {noteAnchor.type === 'range' && (
                                            <div className="mb-6 grid gap-4 rounded-2xl border border-stone-200 bg-[#faf5ec] p-4 sm:grid-cols-2">
                                                <div className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                                    <span>Start verse</span>
                                                    <CustomSelect
                                                        label="Start verse"
                                                        value={
                                                            noteAnchor.verseStart ??
                                                            noteOriginVerse ??
                                                            verseNumbers[0] ??
                                                            ''
                                                        }
                                                        onChange={(value) =>
                                                            updateNoteRange(
                                                                'start',
                                                                value,
                                                            )
                                                        }
                                                        options={verseNumbers.map(
                                                            (verse) => ({
                                                                value: verse,
                                                                label: `Verse ${verse}`,
                                                            }),
                                                        )}
                                                        triggerClassName="font-serif text-sm font-normal tracking-normal normal-case"
                                                    />
                                                </div>
                                                <div className="grid gap-1.5 font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                                    <span>End verse</span>
                                                    <CustomSelect
                                                        label="End verse"
                                                        value={
                                                            noteAnchor.verseEnd ??
                                                            noteAnchor.verseStart ??
                                                            ''
                                                        }
                                                        onChange={(value) =>
                                                            updateNoteRange(
                                                                'end',
                                                                value,
                                                            )
                                                        }
                                                        options={verseNumbers
                                                            .slice(
                                                                Math.max(
                                                                    0,
                                                                    verseNumbers.indexOf(
                                                                        noteAnchor.verseStart ??
                                                                            '',
                                                                    ),
                                                                ),
                                                            )
                                                            .map((verse) => ({
                                                                value: verse,
                                                                label: `Verse ${verse}`,
                                                            }))}
                                                        triggerClassName="font-serif text-sm font-normal tracking-normal normal-case"
                                                    />
                                                </div>
                                            </div>
                                        )}
                                        <div className="mt-4">
                                            <span className="mb-1.5 block font-sans text-xs font-semibold tracking-wide text-stone-500 uppercase">
                                                Note
                                            </span>
                                            <NoteEditor
                                                value={noteBody}
                                                onChange={setNoteBody}
                                                disabled={noteProcessing}
                                                expanded={noteExpanded}
                                                scriptureBooks={libraryBooks.map(
                                                    (item) => ({
                                                        code: item.code,
                                                        name: item.name,
                                                        chapterCount:
                                                            item.chapterCount,
                                                        editionSlug:
                                                            edition.slug,
                                                    }),
                                                )}
                                            />
                                            <p className="mt-2 font-sans text-xs text-stone-500">
                                                Use the toolbar or Markdown
                                                shortcuts such as{' '}
                                                <code>##</code>,{' '}
                                                <code>**bold**</code>, lists,
                                                and quotes.
                                            </p>
                                        </div>
                                        <div className="mt-5">
                                            <NoteTagsInput
                                                value={noteTagNames}
                                                onChange={setNoteTagNames}
                                                suggestions={noteTags}
                                                disabled={noteProcessing}
                                            />
                                        </div>
                                        {noteError && (
                                            <p
                                                role="alert"
                                                className="mt-4 text-sm text-red-700"
                                            >
                                                {noteError}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            )}

                            {noteMode !== 'list' && (
                                <footer
                                    className={`flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 bg-stone-50/90 px-5 py-4 ${noteExpanded ? 'md:px-10 lg:px-16' : ''}`}
                                >
                                    {editingNote && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                removeNote(editingNote)
                                            }
                                            className="inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-3 font-serif text-sm font-semibold text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-red-700"
                                        >
                                            <Trash2 className="size-4" /> Delete
                                        </button>
                                    )}
                                    <button
                                        type="button"
                                        disabled={noteProcessing}
                                        onClick={saveNote}
                                        className={`ml-auto inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-positive px-5 py-3 font-serif text-sm font-semibold text-positive-foreground hover:bg-positive-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-positive disabled:opacity-55 ${noteExpanded ? 'min-w-40' : ''}`}
                                    >
                                        <Save className="size-4" />{' '}
                                        {noteProcessing
                                            ? 'Saving…'
                                            : 'Save note'}
                                    </button>
                                </footer>
                            )}
                        </aside>
                    </>
                )}

                {pendingHighlight && !highlightOpen && !noteOpen && (
                    <div
                        role="toolbar"
                        aria-label="Highlight selected text"
                        onPointerDown={(event) => event.preventDefault()}
                        className="fixed z-[70] flex -translate-x-1/2 items-center gap-2 rounded-full border border-stone-200 bg-[#fffdf9] p-2 shadow-[0_12px_35px_rgba(41,37,36,0.3)] [@media(pointer:coarse)]:inset-x-0 [@media(pointer:coarse)]:bottom-[max(1rem,env(safe-area-inset-bottom))] [@media(pointer:coarse)]:top-auto! [@media(pointer:coarse)]:left-0! [@media(pointer:coarse)]:mx-auto [@media(pointer:coarse)]:w-max [@media(pointer:coarse)]:translate-x-0"
                        style={{
                            top: pendingHighlight.position.top,
                            left: Math.max(
                                112,
                                Math.min(
                                    pendingHighlight.position.left,
                                    window.document.documentElement
                                        .clientWidth - 112,
                                ),
                            ),
                        }}
                    >
                        <button
                            type="button"
                            onClick={() =>
                                beginCreateNote({
                                    type: 'selection',
                                    selectedText: pendingHighlight.selectedText,
                                    segments: pendingHighlight.segments,
                                    verseStart:
                                        pendingHighlight.segments[0]?.verse,
                                    verseEnd:
                                        pendingHighlight.segments.at(-1)?.verse,
                                })
                            }
                            aria-label="Add a note to selected text"
                            title="Add note"
                            className="grid size-8 cursor-pointer place-items-center rounded-full text-stone-600 hover:bg-stone-100 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                        >
                            <NotebookPen className="size-4" />
                        </button>
                        <span className="h-5 w-px bg-stone-200" />
                        <Highlighter className="mx-1 size-4 text-stone-600" />
                        {highlightColors.map((color) => (
                            <button
                                key={color.value}
                                type="button"
                                disabled={highlightProcessing}
                                onClick={() => saveHighlight(color.value)}
                                aria-label={`Highlight as ${highlightLabel(color.value)}`}
                                title={highlightLabel(color.value)}
                                className={`size-8 rounded-full border-2 border-white shadow-sm ring-1 ring-black/20 transition hover:scale-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9a5428] disabled:opacity-50 ${color.className}`}
                            />
                        ))}
                    </div>
                )}

                {selectionNotePreview && !noteOpen && !pendingHighlight && (
                    <div
                        role="tooltip"
                        className="pointer-events-none fixed z-[70] w-80 rounded-2xl border border-stone-200 bg-[#fffdf9] p-4 text-stone-800 shadow-[0_14px_40px_rgba(41,37,36,0.24)]"
                        style={{
                            top: selectionNotePreview.position.top,
                            left: selectionNotePreview.position.left,
                        }}
                    >
                        <p className="font-sans text-[0.62rem] font-semibold tracking-[0.18em] text-[#9a5428] uppercase">
                            Note on selected text
                        </p>
                        <p className="mt-1.5 font-serif text-base font-semibold text-stone-900">
                            {selectionNotePreview.note.title}
                        </p>
                        <p className="mt-1.5 line-clamp-3 font-serif text-sm leading-5 text-stone-600">
                            {notePreview(
                                selectionNotePreview.note.bodyMarkdown,
                            )}
                        </p>
                    </div>
                )}

                {wordStudyPreview && !noteOpen && (
                    <div
                        className={`fixed inset-0 z-[73] bg-stone-950/25 backdrop-blur-[2px] transition-[opacity,backdrop-filter] duration-300 motion-reduce:transition-none ${wordStudyClosing ? 'opacity-0 backdrop-blur-none' : 'animate-in fade-in opacity-100'}`}
                    >
                        <button
                            type="button"
                            className="absolute inset-0 cursor-default"
                            aria-label="Close word study"
                            onClick={closeWordStudy}
                        />
                        <aside
                            ref={wordStudyRef}
                            role="dialog"
                            aria-modal="true"
                            aria-label={`Word study for ${wordStudyPreview.surface}`}
                            className={`absolute inset-y-0 right-0 flex w-[min(32rem,94vw)] flex-col border-l border-[#d9cbbb] bg-[#fffdf9] text-stone-800 shadow-[-24px_0_70px_rgba(41,37,36,0.24)] transition-transform duration-300 ease-out motion-reduce:transition-none ${wordStudyClosing ? 'translate-x-full' : 'animate-in slide-in-from-right translate-x-0'}`}
                        >
                            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-[#e6ddd1] bg-[#fffdf9]/95 px-6 py-5 backdrop-blur-sm sm:px-8">
                                <div>
                                    <p className="font-sans text-[0.62rem] font-semibold tracking-[0.18em] text-[#9a5428] uppercase">
                                        Original-language study
                                    </p>
                                    <p className="mt-1 font-sans text-xs text-stone-500">
                                        {wordStudyPreview.strong}
                                        {wordStudyPreview.entry
                                            ? ` · ${wordStudyPreview.entry.language}`
                                            : ''}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    aria-label="Close word study"
                                    onClick={closeWordStudy}
                                    className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-full border border-[#ddd0bf] text-stone-500 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                                {wordStudyPreview.loading && (
                                    <div
                                        className="space-y-4 px-5 py-5"
                                        aria-live="polite"
                                    >
                                        <span className="sr-only">
                                            Loading word-study details
                                        </span>
                                        <div className="h-9 w-2/3 animate-pulse rounded-lg bg-stone-200" />
                                        <div className="h-4 w-1/3 animate-pulse rounded bg-stone-200" />
                                        <div className="space-y-2">
                                            <div className="h-3 w-full animate-pulse rounded bg-stone-200" />
                                            <div className="h-3 w-5/6 animate-pulse rounded bg-stone-200" />
                                        </div>
                                    </div>
                                )}
                                {wordStudyPreview.error && (
                                    <p className="px-5 py-5 font-serif text-sm text-[#8f302b]">
                                        {wordStudyPreview.error}
                                    </p>
                                )}
                                {wordStudyPreview.entry && (
                                    <div className="px-6 py-6 sm:px-8 sm:py-8">
                                        <p
                                            className="font-serif text-4xl leading-tight font-semibold"
                                            lang={
                                                wordStudyPreview.entry
                                                    .language === 'Hebrew'
                                                    ? 'he'
                                                    : 'grc'
                                            }
                                            dir={
                                                wordStudyPreview.entry
                                                    .language === 'Hebrew'
                                                    ? 'rtl'
                                                    : 'ltr'
                                            }
                                        >
                                            {wordStudyPreview.entry.lemma}
                                        </p>
                                        <p className="mt-1 font-sans text-sm text-stone-500">
                                            {
                                                wordStudyPreview.entry
                                                    .transliteration
                                            }
                                            {wordStudyPreview.entry
                                                .pronunciation
                                                ? ` · ${wordStudyPreview.entry.pronunciation}`
                                                : ''}
                                        </p>
                                        <p className="mt-4 font-serif text-base leading-6">
                                            {wordStudyPreview.entry
                                                .definition ||
                                                wordStudyPreview.entry.usage}
                                        </p>
                                        {wordStudyPreview.entry.usage && (
                                            <p className="mt-2 font-sans text-xs leading-5 text-stone-500">
                                                Traditionally rendered:{' '}
                                                {wordStudyPreview.entry.usage}
                                            </p>
                                        )}
                                        <div
                                            ref={wordStudyOccurrencesRef}
                                            className="mt-5 scroll-mt-4 border-t border-[#e6ddd1] pt-4"
                                        >
                                            <div className="flex items-baseline justify-between gap-3">
                                                <h3 className="font-serif text-base font-semibold">
                                                    Occurrences
                                                </h3>
                                                <span className="font-sans text-xs text-stone-500">
                                                    {
                                                        wordStudyPreview.entry
                                                            .occurrenceCount
                                                    }{' '}
                                                    {wordStudyPreview.entry
                                                        .occurrenceCount === 1
                                                        ? 'verse'
                                                        : 'verses'}{' '}
                                                    in WEB
                                                </span>
                                            </div>
                                            <form
                                                className="mt-3 flex gap-2"
                                                onSubmit={(event) => {
                                                    event.preventDefault();
                                                    loadWordStudyOccurrencePage(
                                                        1,
                                                    );
                                                }}
                                            >
                                                <label className="min-w-0 flex-1">
                                                    <span className="sr-only">
                                                        Filter occurrences by
                                                        reference or verse text
                                                    </span>
                                                    <input
                                                        type="search"
                                                        value={
                                                            wordStudyOccurrenceQuery
                                                        }
                                                        onChange={(event) =>
                                                            setWordStudyOccurrenceQuery(
                                                                event.target
                                                                    .value,
                                                            )
                                                        }
                                                        placeholder="Filter by reference or verse text"
                                                        className="h-10 w-full rounded-xl border border-[#d8cab8] bg-white px-3 font-serif text-sm outline-none placeholder:text-stone-400 focus:border-[#9a5428] focus:ring-2 focus:ring-[#9a5428]/15"
                                                    />
                                                </label>
                                                <button
                                                    type="submit"
                                                    disabled={
                                                        wordStudyOccurrencesLoading
                                                    }
                                                    className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-xl bg-[#805a36] text-white transition hover:bg-[#684629] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#805a36] disabled:cursor-wait disabled:opacity-60"
                                                    aria-label="Filter occurrences"
                                                >
                                                    <Search className="size-4" />
                                                </button>
                                            </form>
                                            <div className="mt-2 divide-y divide-[#ece4d9]">
                                                {wordStudyPreview.entry.occurrences.map(
                                                    (occurrence) => (
                                                        <a
                                                            key={`${wordStudyPreview.strong}-${occurrence.reference}`}
                                                            href={
                                                                occurrence.url
                                                            }
                                                            className="block py-3 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                                                        >
                                                            <span className="font-sans text-xs font-semibold text-[#9a5428]">
                                                                {
                                                                    occurrence.reference
                                                                }
                                                            </span>
                                                            <span className="mt-1 line-clamp-2 block font-serif text-sm leading-5 text-stone-600">
                                                                {renderOccurrenceText(
                                                                    occurrence.text,
                                                                    occurrence.matches,
                                                                )}
                                                            </span>
                                                        </a>
                                                    ),
                                                )}
                                                {wordStudyPreview.entry
                                                    .occurrences.length ===
                                                    0 && (
                                                    <p className="py-6 text-center font-serif text-sm text-stone-500">
                                                        No other matching
                                                        occurrences found.
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                        <p className="mt-4 border-t border-[#e6ddd1] pt-3 font-sans text-[0.65rem] leading-4 text-stone-400">
                                            {wordStudyPreview.entry.attribution}{' '}
                                            Definitions are concise study aids,
                                            not a substitute for a modern
                                            scholarly lexicon.
                                        </p>
                                    </div>
                                )}
                            </div>
                            {wordStudyPreview.entry && (
                                <footer className="flex shrink-0 items-center justify-between gap-4 border-t border-[#e1d6c8] bg-[#faf4ea] px-6 py-4 shadow-[0_-10px_28px_rgba(61,45,28,0.07)] sm:px-8">
                                    <p
                                        className="font-sans text-xs text-stone-500"
                                        aria-live="polite"
                                    >
                                        {wordStudyOccurrencesLoading
                                            ? 'Loading occurrences…'
                                            : `Showing ${wordStudyPreview.entry.occurrencePagination.from ?? 0}–${wordStudyPreview.entry.occurrencePagination.to ?? 0} of ${wordStudyPreview.entry.occurrenceCount}`}
                                    </p>
                                    <div className="flex items-center gap-2">
                                        <button
                                            type="button"
                                            onClick={() =>
                                                loadWordStudyOccurrencePage(
                                                    wordStudyPreview.entry!
                                                        .occurrencePagination
                                                        .currentPage - 1,
                                                )
                                            }
                                            disabled={
                                                wordStudyOccurrencesLoading ||
                                                wordStudyPreview.entry
                                                    .occurrencePagination
                                                    .currentPage <= 1
                                            }
                                            className="grid size-9 cursor-pointer place-items-center rounded-full border border-[#d8cab8] text-stone-700 transition hover:bg-[#f2e8da] focus-visible:outline-2 focus-visible:outline-[#9a5428] disabled:cursor-not-allowed disabled:opacity-35"
                                            aria-label="Previous occurrences"
                                        >
                                            <ArrowLeft className="size-4" />
                                        </button>
                                        <span className="min-w-16 text-center font-sans text-xs text-stone-500">
                                            Page{' '}
                                            {
                                                wordStudyPreview.entry
                                                    .occurrencePagination
                                                    .currentPage
                                            }{' '}
                                            of{' '}
                                            {
                                                wordStudyPreview.entry
                                                    .occurrencePagination
                                                    .lastPage
                                            }
                                        </span>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                loadWordStudyOccurrencePage(
                                                    wordStudyPreview.entry!
                                                        .occurrencePagination
                                                        .currentPage + 1,
                                                )
                                            }
                                            disabled={
                                                wordStudyOccurrencesLoading ||
                                                wordStudyPreview.entry
                                                    .occurrencePagination
                                                    .currentPage >=
                                                    wordStudyPreview.entry
                                                        .occurrencePagination
                                                        .lastPage
                                            }
                                            className="grid size-9 cursor-pointer place-items-center rounded-full border border-[#d8cab8] text-stone-700 transition hover:bg-[#f2e8da] focus-visible:outline-2 focus-visible:outline-[#9a5428] disabled:cursor-not-allowed disabled:opacity-35"
                                            aria-label="Next occurrences"
                                        >
                                            <ArrowRight className="size-4" />
                                        </button>
                                    </div>
                                </footer>
                            )}
                        </aside>
                    </div>
                )}

                {footnotePreview && !noteOpen && (
                    <div
                        ref={footnoteRef}
                        role="dialog"
                        aria-label={
                            footnotePreview.note.style === 'x'
                                ? 'Cross references'
                                : 'Footnote'
                        }
                        className={`fixed z-[72] w-[min(22rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl border border-stone-200 bg-[#fffdf9] p-4 text-stone-800 shadow-[0_14px_40px_rgba(41,37,36,0.24)] ${footnotePreview.position.placement === 'above' ? '-translate-y-full' : ''}`}
                        style={{
                            top: footnotePreview.position.top,
                            left: footnotePreview.position.left,
                        }}
                    >
                        <div className="flex items-start justify-between gap-4">
                            <div>
                                <p className="font-sans text-[0.62rem] font-semibold tracking-[0.18em] text-[#9a5428] uppercase">
                                    {footnotePreview.note.style === 'x'
                                        ? 'Cross references'
                                        : 'Footnote'}
                                </p>
                                <p className="mt-1 font-sans text-xs text-stone-500">
                                    {noteText(
                                        footnotePreview.note.children.filter(
                                            (field) => field.style === 'fr',
                                        ),
                                    )}
                                </p>
                            </div>
                            <button
                                type="button"
                                aria-label="Close footnote"
                                onClick={() => setFootnotePreview(undefined)}
                                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-full text-stone-500 hover:bg-stone-100 hover:text-stone-950 focus-visible:outline-2 focus-visible:outline-[#9a5428]"
                            >
                                <X className="size-4" />
                            </button>
                        </div>
                        {footnotePreview.note.style === 'x' ? (
                            <div className="mt-3 grid gap-2.5">
                                {crossReferenceTargets(
                                    footnotePreview.note,
                                    libraryBooks,
                                    edition.slug,
                                    book.code,
                                ).length > 0 ? (
                                    crossReferenceTargets(
                                        footnotePreview.note,
                                        libraryBooks,
                                        edition.slug,
                                        book.code,
                                    ).map((target) => (
                                        <CrossReferenceTargetRow
                                            key={target.href}
                                            target={target}
                                            translation={edition.slug}
                                        />
                                    ))
                                ) : (
                                    <p className="font-serif text-base leading-6 text-stone-800">
                                        {noteBodyText(
                                            footnotePreview.note.children,
                                        )}
                                    </p>
                                )}
                            </div>
                        ) : (
                            <p className="mt-3 font-serif text-base leading-6 text-stone-800">
                                {noteBodyText(footnotePreview.note.children)}
                            </p>
                        )}
                    </div>
                )}
            </div>
        </>
    );
}
