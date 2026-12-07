<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\RecentPassage;
use App\Support\RecentPassagePresenter;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReadingHistoryController extends Controller
{
    public function __invoke(Request $request): Response
    {
        $passages = $request->user()->recentPassages()
            ->latest('last_viewed_at')
            ->paginate(20)
            ->withQueryString();
        $books = BibleBook::query()
            ->whereIn('book_code', $passages->getCollection()->pluck('book_code')->unique())
            ->orderBy('canon_position')
            ->get()
            ->unique('book_code')
            ->keyBy('book_code');

        $passages->through(fn (RecentPassage $passage) => RecentPassagePresenter::serialize(
            $passage,
            $books->get($passage->book_code),
        ));

        return Inertia::render('history', [
            'history' => [
                'data' => $passages->items(),
                'currentPage' => $passages->currentPage(),
                'lastPage' => $passages->lastPage(),
                'perPage' => $passages->perPage(),
                'total' => $passages->total(),
                'from' => $passages->firstItem(),
                'to' => $passages->lastItem(),
            ],
        ]);
    }
}
