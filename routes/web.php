<?php

use App\Http\Controllers\Api\ScriptureChapterController;
use App\Http\Controllers\Api\WordStudyController;
use App\Http\Controllers\BookIndexController;
use App\Http\Controllers\BookmarkController;
use App\Http\Controllers\BookOverviewController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\HighlightController;
use App\Http\Controllers\NoteController;
use App\Http\Controllers\ReaderController;
use App\Http\Controllers\ReadingHistoryController;
use App\Http\Controllers\RecentPassageController;
use App\Http\Controllers\SearchController;
use App\Http\Controllers\SitemapController;
use App\Http\Controllers\SubscriptionCheckoutController;
use App\Http\Controllers\TranslationController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', fn () => Inertia::render('welcome'))->name('home');
Route::get('subscription/checkout', [SubscriptionCheckoutController::class, 'show'])
    ->name('subscription.checkout');
Route::post('subscription/checkout', [SubscriptionCheckoutController::class, 'start'])
    ->middleware(['guest', 'throttle:10,1'])
    ->name('subscription.checkout.start');

Route::get('/books/john', fn () => redirect()->route('books.show', [
    'book' => 'JHN',
]))->name('books.john');
Route::get('/read/{book}/{chapter}', ReaderController::class)->name('reader.show');
Route::get('/books', BookIndexController::class)->name('books.index');
Route::get('/books/{book}', BookOverviewController::class)->name('books.show');
Route::get('/translations', [TranslationController::class, 'index'])->name('translations.index');
Route::get('/translation/{translation}', [TranslationController::class, 'show'])->name('translations.show');
Route::get('/sitemap.xml', SitemapController::class)->name('sitemap');
Route::get('/read/{edition}/{book}/{chapter}', fn (Request $request, string $edition, string $book, string $chapter) => redirect()->route(
    'reader.show',
    ['book' => $book, 'chapter' => $chapter, ...$request->query()],
))->name('reader.legacy');
Route::get('/books/{edition}/{book}', fn (string $edition, string $book) => redirect()->route('books.show', [
    'book' => $book,
]))->name('books.legacy');
Route::get('/search', SearchController::class)->name('search');
Route::post('/search/query', [SearchController::class, 'submit'])->middleware('throttle:120,1');
Route::get('/search/query', fn () => to_route('search'));
Route::get('/api/v1/editions/{edition}/books/{book}/chapters/{chapter}', ScriptureChapterController::class)
    ->where(['edition' => '[a-z0-9-]+', 'book' => '[A-Za-z0-9]{3}', 'chapter' => '[0-9]+'])
    ->name('api.scripture.chapter');
Route::get('/api/v1/word-study/{strong}', WordStudyController::class)
    ->where('strong', '[GHgh][0-9]{1,5}')
    ->name('api.word-study');

Route::middleware(['auth', 'verified'])->group(function () {
    Route::get('dashboard', DashboardController::class)->name('dashboard');
    Route::get('history', ReadingHistoryController::class)->name('history.index');
    Route::patch('history', [ReadingHistoryController::class, 'update'])->name('history.update');
    Route::delete('history', [ReadingHistoryController::class, 'destroy'])->name('history.destroy');
    Route::get('bookmarks', [BookmarkController::class, 'index'])->name('bookmarks.index');
    Route::post('bookmarks', [BookmarkController::class, 'store'])->name('bookmarks.store');
    Route::patch('bookmarks/{bookmark}', [BookmarkController::class, 'update'])->name('bookmarks.update');
    Route::delete('bookmarks/{bookmark}', [BookmarkController::class, 'destroy'])->name('bookmarks.destroy');
    Route::get('highlights', [HighlightController::class, 'index'])->name('highlights.index');
    Route::post('highlights', [HighlightController::class, 'store'])->name('highlights.store');
    Route::patch('highlights/{highlight}', [HighlightController::class, 'update'])->name('highlights.update');
    Route::delete('highlights/{highlight}', [HighlightController::class, 'destroy'])->name('highlights.destroy');
    Route::get('notes', [NoteController::class, 'index'])->name('notes.index');
    Route::post('notes/search', [NoteController::class, 'index'])->name('notes.search');
    Route::get('notes/search', fn () => to_route('notes.index'));
    Route::get('notes/{note}/export', [NoteController::class, 'export'])->name('notes.export');
    Route::get('notes/{note}', [NoteController::class, 'show'])->name('notes.show');
    Route::post('notes', [NoteController::class, 'store'])->name('notes.store');
    Route::patch('notes/{note}', [NoteController::class, 'update'])->name('notes.update');
    Route::delete('notes/{note}', [NoteController::class, 'destroy'])->name('notes.destroy');
    Route::post('api/v1/reading-history', [RecentPassageController::class, 'store'])
        ->middleware('throttle:60,1')
        ->name('reading-history.store');
});

require __DIR__.'/settings.php';
