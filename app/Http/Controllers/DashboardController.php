<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\BibleEdition;
use App\Models\Bookmark;
use App\Models\Highlight;
use App\Models\Note;
use App\Models\RecentPassage;
use App\Support\HighlightLabels;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $savedTab = in_array($request->string('saved')->toString(), ['notes', 'highlights', 'bookmarks'], true)
            ? $request->string('saved')->toString()
            : 'notes';
        $bookmarkQuery = $request->user()->bookmarks();
        $bookmarkCount = (clone $bookmarkQuery)->count();
        $highlightQuery = $request->user()->highlights();
        $highlightCount = (clone $highlightQuery)->count();
        $noteQuery = $request->user()->notes();
        $noteCount = (clone $noteQuery)->count();
        $recentPassages = $request->user()->recentPassages()
            ->latest('last_viewed_at')
            ->limit(5)
            ->get();
        $recentBooks = BibleBook::query()
            ->whereIn('book_code', $recentPassages->pluck('book_code')->unique())
            ->orderBy('canon_position')
            ->get()
            ->unique('book_code')
            ->keyBy('book_code');

        $savedItems = match ($savedTab) {
            'bookmarks' => $bookmarkQuery
                ->with('book.edition')
                ->latest()
                ->paginate(4)
                ->through(fn (Bookmark $bookmark) => $this->serialize($bookmark)),
            'highlights' => $highlightQuery
                ->with(['book.edition', 'segments'])
                ->latest()
                ->paginate(4)
                ->through(fn (Highlight $highlight) => $this->serializeHighlight($highlight)),
            default => $noteQuery
                ->with(['book.edition', 'segments'])
                ->latest('updated_at')
                ->paginate(4)
                ->through(fn (Note $note) => $this->serializeNote($note)),
        };

        return Inertia::render('dashboard', [
            'bookmarkCount' => $bookmarkCount,
            'highlightCount' => $highlightCount,
            'noteCount' => $noteCount,
            'savedTab' => $savedTab,
            'savedItems' => $this->paginationPayload($savedItems),
            'availableEditions' => BibleEdition::query()
                ->whereHas('books')
                ->orderBy('name')
                ->get(['slug', 'name', 'abbreviation'])
                ->map(fn (BibleEdition $edition) => [
                    'slug' => $edition->slug,
                    'name' => $edition->name,
                    'abbreviation' => $edition->abbreviation,
                ]),
            'defaultEditionSlug' => BibleEdition::query()->whereKey($request->user()->preferred_edition_id)->value('slug')
                ?? BibleEdition::query()->where('slug', 'oeb')->value('slug'),
            'highlightLabels' => HighlightLabels::forUser($request->user()),
            'redLetterWords' => (bool) $request->user()->red_letter_words,
            'originalLanguageTools' => (bool) $request->user()->original_language_tools,
            'recentPassages' => $recentPassages
                ->map(fn (RecentPassage $passage) => $this->serializeRecentPassage(
                    $passage,
                    $recentBooks->get($passage->book_code),
                ))
                ->filter()
                ->values(),
        ]);
    }

    /** @return array<string, mixed>|null */
    private function serializeRecentPassage(RecentPassage $passage, ?BibleBook $book): ?array
    {
        if ($book === null) {
            return null;
        }

        $reference = "{$book->name} {$passage->chapter}";
        $detail = 'Full chapter';
        $routeParameters = [
            'book' => $book->book_code,
            'chapter' => $passage->chapter,
        ];

        if ($passage->verse_start !== null) {
            $verses = $passage->verse_start === $passage->verse_end
                ? $passage->verse_start
                : "{$passage->verse_start}–{$passage->verse_end}";
            $reference .= ":{$verses}";
            $detail = $passage->verse_start === $passage->verse_end
                ? "Verse {$passage->verse_start}"
                : "Verses {$verses}";
            $routeParameters['verses'] = $passage->verse_start === $passage->verse_end
                ? $passage->verse_start
                : "{$passage->verse_start}-{$passage->verse_end}";
        } elseif ($passage->section_key !== null) {
            $detail = Str::headline($passage->section_key);
            $routeParameters['section'] = $passage->section_key;
        }

        return [
            'id' => $passage->id,
            'bookCode' => $book->book_code,
            'reference' => $reference,
            'detail' => $detail,
            'readerUrl' => route('reader.show', $routeParameters, absolute: false),
            'lastViewedAt' => $passage->last_viewed_at?->diffForHumans(),
            'visitCount' => $passage->visit_count,
        ];
    }

    /**
     * @param  LengthAwarePaginator<int, array<string, mixed>>  $items
     * @return array<string, mixed>
     */
    private function paginationPayload(LengthAwarePaginator $items): array
    {
        return [
            'data' => $items->items(),
            'currentPage' => $items->currentPage(),
            'lastPage' => $items->lastPage(),
            'perPage' => $items->perPage(),
            'total' => $items->total(),
            'from' => $items->firstItem(),
            'to' => $items->lastItem(),
        ];
    }

    /** @return array<string, mixed> */
    private function serialize(Bookmark $bookmark): array
    {
        /** @var BibleBook $book */
        $book = $bookmark->book;

        return [
            'id' => $bookmark->id,
            'title' => $bookmark->title,
            'reference' => $this->reference($book->name, $bookmark),
            'edition' => $book->edition->abbreviation,
            'readerUrl' => route('reader.show', [
                'book' => $book->book_code,
                'chapter' => $bookmark->chapter,
                'bookmark' => $bookmark->id,
            ], absolute: false),
            'createdAt' => $bookmark->created_at?->format('j M Y'),
        ];
    }

    private function reference(string $bookName, Bookmark $bookmark): string
    {
        if (! $bookmark->verse_start) {
            return "{$bookName} {$bookmark->chapter}";
        }

        $verses = $bookmark->verse_start === $bookmark->verse_end
            ? $bookmark->verse_start
            : "{$bookmark->verse_start}–{$bookmark->verse_end}";

        return "{$bookName} {$bookmark->chapter}:{$verses}";
    }

    /** @return array<string, mixed> */
    private function serializeHighlight(Highlight $highlight): array
    {
        /** @var BibleBook $book */
        $book = $highlight->book;
        $firstVerse = $highlight->segments->first()?->verse;
        $lastVerse = $highlight->segments->last()?->verse;
        $reference = "{$book->name} {$highlight->chapter}";

        if ($firstVerse) {
            $verses = $firstVerse === $lastVerse
                ? $firstVerse
                : "{$firstVerse}–{$lastVerse}";
            $reference .= ":{$verses}";
        }

        return [
            'id' => $highlight->id,
            'selectedText' => $highlight->selected_text,
            'color' => $highlight->color,
            'reference' => $reference,
            'edition' => $book->edition->abbreviation,
            'readerUrl' => route('reader.show', [
                'book' => $book->book_code,
                'chapter' => $highlight->chapter,
            ], absolute: false),
            'createdAt' => $highlight->created_at?->format('j M Y'),
        ];
    }

    /** @return array<string, mixed> */
    private function serializeNote(Note $note): array
    {
        /** @var BibleBook $book */
        $book = $note->book;
        $reference = "{$book->name} {$note->chapter}";
        if ($note->verse_start) {
            $reference .= $note->chapter_end && $note->chapter_end !== $note->chapter
                ? ":{$note->verse_start}–{$note->chapter_end}:{$note->verse_end}"
                : ':'.($note->verse_start === $note->verse_end || ! $note->verse_end
                    ? $note->verse_start
                    : "{$note->verse_start}–{$note->verse_end}");
        }

        return [
            'id' => $note->id,
            'title' => $note->title,
            'bodyMarkdown' => $note->body_markdown,
            'reference' => $reference,
            'edition' => $book->edition->abbreviation,
            'readerUrl' => route('reader.show', [
                'book' => $book->book_code,
                'chapter' => $note->chapter,
                'note' => $note->id,
            ], absolute: false),
            'noteUrl' => route('notes.show', $note, absolute: false),
            'editUrl' => route('reader.show', [
                'book' => $book->book_code,
                'chapter' => $note->chapter,
                'note' => $note->id,
                'fullscreen' => 1,
            ], absolute: false),
            'updatedAt' => $note->updated_at?->format('j M Y'),
        ];
    }
}
