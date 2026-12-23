<?php

namespace App\Http\Controllers;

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
            abort_unless($edition, 404);

            $request->session()->put('reader_edition_slug', $edition->slug);
        } else {
            $activeSlug = $request->session()->get('reader_edition_slug')
                ?? $preferredEditionSlug
                ?? 'oeb';

            $edition = $availableEditions->get($activeSlug)
                ?? BibleEdition::query()->where('slug', 'oeb')->firstOrFail();
        }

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
            'books' => $edition->books()
                ->orderBy('canon_position')
                ->get()
                ->map(fn ($book) => [
                    'code' => $book->book_code,
                    'name' => $book->name,
                    'longName' => $book->long_name,
                    'testament' => $book->canon_position !== null && $book->canon_position <= 39
                        ? 'old'
                        : 'new',
                ])
                ->values(),
        ]);
    }
}
