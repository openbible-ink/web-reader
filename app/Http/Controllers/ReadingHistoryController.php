<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\RecentPassage;
use App\Models\User;
use App\Support\RecentPassagePresenter;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
            'recordingEnabled' => (bool) $request->user()->reading_history_enabled,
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

    public function update(Request $request): RedirectResponse
    {
        $request->validate(['enabled' => ['required', 'boolean']]);
        $request->user()->forceFill([
            'reading_history_enabled' => $request->boolean('enabled'),
        ])->save();

        return to_route('history.index');
    }

    public function destroy(Request $request): RedirectResponse
    {
        DB::transaction(function () use ($request): void {
            User::query()->whereKey($request->user()->id)->lockForUpdate()->firstOrFail()
                ->recentPassages()->delete();
        });

        return to_route('history.index');
    }
}
