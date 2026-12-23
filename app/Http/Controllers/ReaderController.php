<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\BibleEdition;
use App\Models\Bookmark;
use App\Models\Highlight;
use App\Models\Note;
use App\Models\ScriptureArtworkPassage;
use App\Models\User;
use App\Services\BibleEditionResolver;
use App\Services\ScriptureChapterRepository;
use App\Support\HighlightLabels;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class ReaderController extends Controller
{
    public function __invoke(Request $request, string $book, string $chapter, BibleEditionResolver $resolver, ScriptureChapterRepository $chapters): Response
    {
        $authenticatedUser = Auth::user();
        $user = $authenticatedUser instanceof User ? $authenticatedUser : null;
        $focusedNote = null;
        if ($request->filled('note')) {
            abort_unless($user !== null, 404);
            $focusedNote = $user->notes()
                ->with('book.edition')
                ->whereKey($request->string('note')->toString())
                ->where('chapter', $chapter)
                ->whereHas('book', fn ($query) => $query->where('book_code', strtoupper($book)))
                ->firstOrFail();
        }

        $useNoteBook = $focusedNote !== null && ! $request->filled('translation')
            && ($request->boolean('fullscreen') || $focusedNote->anchor_type === 'selection' || $focusedNote->book_code === null);
        $book = $useNoteBook
            ? $focusedNote->book
            : $resolver->resolveBook($request, $book);
        $edition = $book->edition;

        abort_unless(ctype_digit($chapter) && (int) $chapter >= 1 && (int) $chapter <= $book->chapter_count, 404);

        $focusedBookmark = null;
        if ($request->filled('bookmark')) {
            abort_unless($request->user() !== null, 404);
            $focusedBookmark = $request->user()->bookmarks()
                ->whereKey($request->string('bookmark')->toString())
                ->where(fn ($query) => $query
                    ->where('book_code', $book->book_code)
                    ->orWhere(fn ($legacy) => $legacy
                        ->whereNull('book_code')
                        ->where('bible_book_id', $book->id)))
                ->where('chapter', $chapter)
                ->firstOrFail();
        }

        abort_if(
            $focusedNote
                && ($focusedNote->anchor_type === 'selection' || $focusedNote->book_code === null)
                && $focusedNote->bible_book_id !== $book->id,
            404,
        );
        $focusedNoteId = $focusedNote?->id;
        $focusedNoteExpanded = (bool) $focusedNoteId && $request->boolean('fullscreen');

        $backUrl = null;
        if ($user !== null && $request->filled('from_note')) {
            $originNote = $user->notes()
                ->whereKey($request->string('from_note')->limit(64)->toString())
                ->first();
            if ($originNote !== null) {
                $backUrl = route('notes.show', $originNote, absolute: false);
            }
        }

        $focusedPassage = null;
        $requestedVerses = $request->string('verses')->limit(32)->toString();
        if ($requestedVerses !== '' && preg_match('/^(\d{1,3}[a-z]?)(?:-(\d{1,3}[a-z]?))?$/i', $requestedVerses, $verseMatch)) {
            $verseStart = $verseMatch[1];
            $verseEnd = $verseMatch[2] ?? $verseStart;
            if ((int) $verseEnd >= (int) $verseStart) {
                $focusedPassage = [
                    'verseStart' => $verseStart,
                    'verseEnd' => $verseEnd,
                    'label' => $book->name.' '.$chapter.':'.$verseStart.($verseEnd !== $verseStart ? '–'.$verseEnd : ''),
                ];
            }
        }

        $placements = ScriptureArtworkPassage::query()
            ->with('artwork')
            ->where('book_code', $book->book_code)
            ->where('role', 'hero')
            ->where(fn ($query) => $query
                ->whereNull('edition_id')
                ->orWhere('edition_id', $edition->id))
            ->orderByRaw('case when edition_id = ? then 0 else 1 end', [$edition->id])
            ->orderByRaw('case when section_key is not null then 0 when verse_start is not null then 1 when chapter is not null then 2 else 3 end')
            ->orderBy('sort_order')
            ->get();

        $availableEditions = BibleEdition::query()
            ->whereHas('books', fn ($query) => $query->where('book_code', $book->book_code))
            ->with(['books' => fn ($query) => $query->where('book_code', $book->book_code)])
            ->orderBy('name')
            ->get()
            ->map(fn (BibleEdition $availableEdition) => [
                'slug' => $availableEdition->slug,
                'name' => $availableEdition->name,
                'abbreviation' => $availableEdition->abbreviation,
                'language' => $availableEdition->language,
                'licence' => $availableEdition->licence,
                'attribution' => $availableEdition->attribution,
                'bookCode' => $availableEdition->books->firstOrFail()->book_code,
            ]);

        $comparison = null;
        $comparisonPassage = $request->string('compare_passage')->limit(32)->toString();
        $comparisonSlug = $request->string('compare')->toString();
        if ($comparisonPassage !== '' && preg_match('/^([A-Za-z0-9]{3}):(\d{1,3})(?::(\d{1,3}[a-z]?)(?:-(\d{1,3}[a-z]?))?)?$/i', $comparisonPassage, $comparisonMatch)) {
            $comparisonBook = BibleBook::query()
                ->with('edition')
                ->where('edition_id', $edition->id)
                ->where('book_code', strtoupper($comparisonMatch[1]))
                ->first();
            $comparisonChapter = (int) $comparisonMatch[2];
            $comparisonVerseStart = $comparisonMatch[3] ?? null;
            $comparisonVerseEnd = $comparisonMatch[4] ?? $comparisonVerseStart;

            if ($comparisonBook && $comparisonChapter >= 1 && $comparisonChapter <= $comparisonBook->chapter_count && ($comparisonVerseStart === null || (int) $comparisonVerseEnd >= (int) $comparisonVerseStart)) {
                $comparisonLabel = $comparisonBook->name.' '.$comparisonChapter;
                if ($comparisonVerseStart !== null) {
                    $comparisonLabel .= ':'.$comparisonVerseStart.($comparisonVerseEnd !== $comparisonVerseStart ? '–'.$comparisonVerseEnd : '');
                }
                $comparison = [
                    'mode' => 'passage',
                    'label' => $comparisonLabel,
                    'verseStart' => $comparisonVerseStart,
                    'verseEnd' => $comparisonVerseEnd,
                    'edition' => [
                        'slug' => $edition->slug,
                        'name' => $edition->name,
                        'abbreviation' => $edition->abbreviation,
                        'language' => $edition->language,
                        'attribution' => $edition->attribution,
                        'sourceFormat' => $edition->source_format,
                        'variantProfile' => $edition->variant_profile,
                        'capabilities' => [
                            'originalLanguageTools' => $edition->supportsOriginalLanguageTools(),
                        ],
                    ],
                    'book' => [
                        'code' => $comparisonBook->book_code,
                        'name' => $comparisonBook->name,
                        'sourceUrl' => asset($comparisonBook->source_path),
                        'chapterUrl' => $chapters->url($comparisonBook, $comparisonChapter),
                        'initialDocument' => null,
                    ],
                    'chapter' => (string) $comparisonChapter,
                ];
            }
        } elseif ($comparisonSlug !== '' && $comparisonSlug !== $edition->slug) {
            $comparisonBook = BibleBook::query()
                ->with('edition')
                ->where('book_code', $book->book_code)
                ->whereHas('edition', fn ($query) => $query->where('slug', $comparisonSlug))
                ->first();

            if ($comparisonBook && (int) $chapter <= $comparisonBook->chapter_count) {
                $comparison = [
                    'mode' => 'translation',
                    'label' => $comparisonBook->name.' '.$chapter,
                    'verseStart' => null,
                    'verseEnd' => null,
                    'edition' => [
                        'slug' => $comparisonBook->edition->slug,
                        'name' => $comparisonBook->edition->name,
                        'abbreviation' => $comparisonBook->edition->abbreviation,
                        'language' => $comparisonBook->edition->language,
                        'attribution' => $comparisonBook->edition->attribution,
                        'sourceFormat' => $comparisonBook->edition->source_format,
                        'variantProfile' => $comparisonBook->edition->variant_profile,
                        'capabilities' => [
                            'originalLanguageTools' => $comparisonBook->edition->supportsOriginalLanguageTools(),
                        ],
                    ],
                    'book' => [
                        'code' => $comparisonBook->book_code,
                        'name' => $comparisonBook->name,
                        'sourceUrl' => asset($comparisonBook->source_path),
                        'chapterUrl' => $chapters->url($comparisonBook, $chapter),
                        'initialDocument' => null,
                    ],
                    'chapter' => $chapter,
                ];
            }
        }

        $defaultEdition = $user !== null
            ? BibleEdition::query()->whereKey($user->preferred_edition_id)->first()
            : null;
        $defaultEdition ??= BibleEdition::query()->where('slug', 'oeb')->firstOrFail();

        $libraryBooks = $edition->books()
            ->orderBy('canon_position')
            ->get()
            ->map(fn (BibleBook $libraryBook) => [
                'code' => $libraryBook->book_code,
                'name' => $libraryBook->name,
                'chapterCount' => $libraryBook->chapter_count,
                'testament' => $libraryBook->canon_position !== null && $libraryBook->canon_position <= 39 ? 'old' : 'new',
                'readerUrl' => route('reader.show', [
                    'book' => $libraryBook->book_code,
                    'chapter' => '1',
                ], false),
            ])
            ->values();

        return Inertia::render('reader', [
            'edition' => [
                'slug' => $edition->slug,
                'name' => $edition->name,
                'abbreviation' => $edition->abbreviation,
                'language' => $edition->language,
                'licence' => $edition->licence,
                'attribution' => $edition->attribution,
                'sourceFormat' => $edition->source_format,
                'variantProfile' => $edition->variant_profile,
                'capabilities' => [
                    'originalLanguageTools' => $edition->supportsOriginalLanguageTools(),
                    'redLetterWords' => $edition->supportsRedLetterWords(),
                ],
            ],
            'book' => [
                'id' => $book->id,
                'code' => $book->book_code,
                'name' => $book->name,
                'longName' => $book->long_name,
                'sourceUrl' => asset($book->source_path),
                'chapterUrl' => $chapters->url($book, $chapter),
                'initialDocument' => $chapters->payload($book, $chapter)['document'] ?? null,
                'chapterCount' => $book->chapter_count,
            ],
            'chapter' => $chapter,
            'canonicalUrl' => route('reader.show', [
                'book' => $book->book_code,
                'chapter' => $chapter,
            ]),
            'backUrl' => $backUrl,
            'focusedSectionKey' => $request->filled('section')
                ? $request->string('section')->limit(255)->toString()
                : null,
            'focusedBookmark' => $focusedBookmark ? [
                'id' => $focusedBookmark->id,
                'title' => $focusedBookmark->title,
                'verseStart' => $focusedBookmark->verse_start,
                'verseEnd' => $focusedBookmark->verse_end,
            ] : null,
            'focusedPassage' => $focusedPassage,
            'bookmarks' => $request->user()
                ? $request->user()->bookmarks()
                    ->where(fn ($query) => $query
                        ->where('book_code', $book->book_code)
                        ->orWhere(fn ($legacy) => $legacy
                            ->whereNull('book_code')
                            ->where('bible_book_id', $book->id)))
                    ->where('chapter', $chapter)
                    ->oldest()
                    ->get()
                    ->map(fn (Bookmark $bookmark) => [
                        'id' => $bookmark->id,
                        'title' => $bookmark->title,
                        'verseStart' => $bookmark->verse_start,
                        'verseEnd' => $bookmark->verse_end,
                    ])
                    ->values()
                : [],
            'highlights' => $request->user()
                ? $request->user()->highlights()
                    ->with('segments')
                    ->where(fn ($query) => $query
                        ->where('book_code', $book->book_code)
                        ->orWhere(fn ($legacy) => $legacy
                            ->whereNull('book_code')
                            ->where('bible_book_id', $book->id)))
                    ->where(fn ($query) => $query
                        ->where('anchor_type', '!=', 'selection')
                        ->orWhere('bible_book_id', $book->id))
                    ->where('chapter', $chapter)
                    ->oldest()
                    ->get()
                    ->map(fn (Highlight $highlight) => [
                        'id' => $highlight->id,
                        'color' => $highlight->color,
                        'selectedText' => $highlight->selected_text,
                        'segments' => $highlight->segments->map(fn ($segment) => [
                            'verse' => $segment->verse,
                            'startOffset' => $segment->start_offset,
                            'endOffset' => $segment->end_offset,
                            'exactText' => $segment->exact_text,
                            'prefix' => $segment->prefix,
                            'suffix' => $segment->suffix,
                        ])->values(),
                    ])
                    ->values()
                : [],
            'highlightLabels' => HighlightLabels::forUser($request->user()),
            'redLetterWords' => $user !== null ? $user->red_letter_words : false,
            'originalLanguageTools' => $user !== null ? $user->original_language_tools : false,
            'focusedNoteId' => $focusedNoteId,
            'focusedNoteExpanded' => $focusedNoteExpanded,
            'notes' => $request->user()
                ? $request->user()->notes()
                    ->with(['segments', 'tags'])
                    ->where(fn ($query) => $query
                        ->where('book_code', $book->book_code)
                        ->orWhere(fn ($legacy) => $legacy
                            ->whereNull('book_code')
                            ->where('bible_book_id', $book->id)))
                    ->where(fn ($query) => $query
                        ->where('anchor_type', '!=', 'selection')
                        ->orWhere('bible_book_id', $book->id))
                    ->where('chapter', $chapter)
                    ->oldest()
                    ->get()
                    ->map(fn (Note $note) => [
                        'id' => $note->id,
                        'title' => $note->title,
                        'bodyMarkdown' => $note->body_markdown,
                        'anchorType' => $note->anchor_type,
                        'selectedText' => $note->selected_text,
                        'sectionKey' => $note->section_key,
                        'sectionTitle' => $note->section_title,
                        'verseStart' => $note->verse_start,
                        'verseEnd' => $note->verse_end,
                        'tags' => $note->tags->map(fn ($tag) => [
                            'id' => $tag->id,
                            'name' => $tag->name,
                            'slug' => $tag->slug,
                        ])->values(),
                        'segments' => $note->segments->map(fn ($segment) => [
                            'verse' => $segment->verse,
                            'startOffset' => $segment->start_offset,
                            'endOffset' => $segment->end_offset,
                            'exactText' => $segment->exact_text,
                            'prefix' => $segment->prefix,
                            'suffix' => $segment->suffix,
                        ])->values(),
                    ])
                    ->values()
                : [],
            'noteTags' => $request->user()
                ? $request->user()->tags()->orderBy('name')->pluck('name')->values()
                : [],
            'availableEditions' => $availableEditions,
            'defaultEditionSlug' => $defaultEdition->slug ?? $edition->slug,
            'comparison' => $comparison,
            'libraryBooks' => $libraryBooks,
            'artworks' => $placements->map(fn (ScriptureArtworkPassage $placement) => [
                'id' => $placement->artwork->id,
                'imageUrl' => asset($placement->artwork->image_path),
                'title' => $placement->artwork->title,
                'altText' => $placement->artwork->alt_text,
                'caption' => $placement->artwork->caption,
                'approach' => $placement->artwork->approach,
                'attribution' => $placement->artwork->attribution,
                'license' => $placement->artwork->license,
                'focalPoint' => [
                    'x' => $placement->artwork->focal_point_x,
                    'y' => $placement->artwork->focal_point_y,
                ],
                'reference' => [
                    'book' => $placement->book_code,
                    'chapter' => $placement->chapter,
                    'sectionKey' => $placement->section_key,
                    'verseStart' => $placement->verse_start,
                    'verseEnd' => $placement->verse_end,
                ],
                'role' => $placement->role,
            ])->values(),
        ]);
    }
}
