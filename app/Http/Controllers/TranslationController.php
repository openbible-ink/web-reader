<?php

namespace App\Http\Controllers;

use App\Models\BibleEdition;
use App\Services\ScriptureChapterRepository;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TranslationController extends Controller
{
    public function index(): Response
    {
        $editions = BibleEdition::query()
            ->whereHas('books')
            ->withCount('books')
            ->orderBy('name')
            ->get();

        return Inertia::render('translations', [
            'canonicalUrl' => route('translations.index'),
            'translations' => $editions->map(fn (BibleEdition $edition) => $this->summary($edition)),
        ]);
    }

    public function show(Request $request, BibleEdition $translation, ScriptureChapterRepository $chapters): Response
    {
        $translation->loadCount('books')->loadSum('books', 'chapter_count');
        abort_unless($translation->books_count > 0, 404);

        $sampleBook = $translation->books()->where('book_code', 'JHN')->first();
        $sample = null;

        // Use the same passage for each edition so readers can compare the wording.
        if ($sampleBook !== null && $sampleBook->chapter_count > 0) {
            $sampleBook->setRelation('edition', $translation);
            $sample = [
                'bookName' => $sampleBook->name,
                'chapter' => '1',
                'startVerse' => '1',
                'endVerse' => '3',
                'document' => $chapters->payload($sampleBook, 1)['document'] ?? null,
                'readerUrl' => route('reader.show', [
                    'book' => $sampleBook->book_code,
                    'chapter' => 1,
                    'translation' => $translation->slug,
                    'verses' => '1-3',
                ]),
            ];
        }

        $user = $request->user();

        return Inertia::render('translation-show', [
            'isDefault' => $user !== null && ($user->preferred_edition_id === null
                ? $translation->slug === 'oeb'
                : $user->preferred_edition_id === $translation->id),
            'canonicalUrl' => route('translations.show', ['translation' => $translation]),
            'translation' => [
                ...$this->summary($translation),
                'slug' => $translation->slug,
                'overview' => config("translation_editorial.{$translation->slug}.overview"),
                'sourceUrl' => config("translation_editorial.{$translation->slug}.source"),
                'sourceLabel' => config("translation_editorial.{$translation->slug}.sourceLabel"),
                'chapterCount' => (int) $translation->books_sum_chapter_count,
                'originalLanguageTools' => $translation->supportsOriginalLanguageTools(),
                'redLetterWords' => $translation->supportsRedLetterWords(),
                'licence' => $translation->licence,
                'licenceUrl' => config("translation_editorial.{$translation->slug}.licenceUrl"),
                'attribution' => $translation->attribution,
            ],
            'sample' => $sample,
        ]);
    }

    /** @return array<string, mixed> */
    private function summary(BibleEdition $edition): array
    {
        return [
            'name' => $edition->name,
            'abbreviation' => $edition->abbreviation,
            'language' => $edition->language,
            'bookCount' => (int) $edition->books_count,
            'summary' => config("translation_editorial.{$edition->slug}.summary"),
            'url' => route('translations.show', ['translation' => $edition]),
            'booksUrl' => route('books.index', ['translation' => $edition->slug]),
        ];
    }
}
