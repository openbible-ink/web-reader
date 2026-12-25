<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\BibleEdition;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;
use Inertia\Response;

class BookIndexController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $user = Auth::user();
        $preferredEditionSlug = $user instanceof User
            ? BibleEdition::query()->whereKey($user->preferred_edition_id)->value('slug')
            : null;
        $availableEditions = BibleEdition::query()
            ->whereHas('books')
            ->orderBy('name')
            ->get(['id', 'slug', 'name', 'abbreviation', 'language'])
            ->keyBy('slug');

        $requestedSlug = $request->string('translation')->toString();
        if ($requestedSlug !== '') {
            $edition = $availableEditions->get($requestedSlug);
            abort_unless($edition !== null, 404);

            $request->session()->put('reader_edition_slug', $edition->slug);
        } else {
            $activeSlug = $request->session()->get('reader_edition_slug')
                ?? $preferredEditionSlug
                ?? 'oeb';

            $edition = $availableEditions->get($activeSlug)
                ?? BibleEdition::query()->where('slug', 'oeb')->firstOrFail();
        }

        $books = $edition->books()->orderBy('canon_position')->get()
            ->map(function (BibleBook $book): array {
                $position = BibleBook::CANON[$book->book_code]['position'] ?? $book->canon_position;

                return [
                    'code' => $book->book_code,
                    'name' => $book->name,
                    'longName' => $book->long_name,
                    'position' => $position,
                    'testament' => $position !== null && $position <= 39 ? 'old' : 'new',
                ];
            });
        $missingBooks = collect(array_diff_key(BibleBook::CANON, $books->keyBy('code')->all()))
            ->map(fn (array $book, string $code) => [
                'code' => $code,
                'name' => $book['name'],
                'position' => $book['position'],
                'testament' => $book['position'] <= 39 ? 'old' : 'new',
            ])->values();

        return Inertia::render('books', [
            'canonicalUrl' => route('books.index'),
            'edition' => [
                'slug' => $edition->slug,
                'name' => $edition->name,
                'abbreviation' => $edition->abbreviation,
                'language' => $edition->language,
            ],
            'availableEditions' => $availableEditions->values()->map(fn (BibleEdition $item) => [
                'slug' => $item->slug,
                'name' => $item->name,
                'abbreviation' => $item->abbreviation,
            ]),
            'books' => $books,
            'missingBooks' => $missingBooks,
        ]);
    }
}
