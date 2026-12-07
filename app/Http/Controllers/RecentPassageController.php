<?php

namespace App\Http\Controllers;

use App\Models\BibleBook;
use App\Models\RecentPassage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RecentPassageController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'book_code' => ['required', 'string', 'max:12'],
            'chapter' => ['required', 'regex:/^[0-9]{1,3}$/'],
            'chapter_end' => ['nullable', 'regex:/^[0-9]{1,3}$/'],
            'verse_start' => ['nullable', 'regex:/^[0-9]{1,3}[a-z]?$/i'],
            'verse_end' => ['nullable', 'regex:/^[0-9]{1,3}[a-z]?$/i'],
            'section_key' => ['nullable', 'string', 'max:255'],
        ]);

        $bookCode = strtoupper($validated['book_code']);
        $chapter = (string) $validated['chapter'];
        $chapterEnd = isset($validated['chapter_end'])
            ? (string) $validated['chapter_end']
            : null;
        $verseStart = $validated['verse_start'] ?? null;
        $verseEnd = $validated['verse_end'] ?? $verseStart;
        $sectionKey = filled($validated['section_key'] ?? null)
            ? trim((string) $validated['section_key'])
            : null;

        $bookExists = BibleBook::query()
            ->where('book_code', $bookCode)
            ->where('chapter_count', '>=', (int) ($chapterEnd ?? $chapter))
            ->exists();

        if (! $bookExists) {
            throw ValidationException::withMessages([
                'book_code' => 'That scripture passage is not available.',
            ]);
        }

        if ($chapterEnd !== null && (int) $chapterEnd < (int) $chapter) {
            throw ValidationException::withMessages([
                'chapter_end' => 'The ending chapter must not precede the starting chapter.',
            ]);
        }

        $user = $request->user();

        $passage = DB::transaction(function () use ($user, $bookCode, $chapter, $chapterEnd, $verseStart, $verseEnd, $sectionKey): RecentPassage {
            $identity = [
                'user_id' => $user->id,
                'book_code' => $bookCode,
                'chapter' => $chapter,
                'chapter_end' => $chapterEnd,
                'verse_start' => $verseStart,
                'verse_end' => $verseEnd,
                'section_key' => $sectionKey,
            ];

            $query = RecentPassage::query();
            foreach ($identity as $column => $value) {
                $value === null
                    ? $query->whereNull($column)
                    : $query->where($column, $value);
            }

            $passage = $query->lockForUpdate()->first();
            if ($passage === null) {
                $passage = RecentPassage::query()->create([
                    ...$identity,
                    'last_viewed_at' => now(),
                    'visit_count' => 1,
                ]);
            } else {
                $passage->forceFill([
                    'last_viewed_at' => now(),
                    'visit_count' => $passage->visit_count + 1,
                ])->save();
            }

            $staleIds = $user->recentPassages()
                ->latest('last_viewed_at')
                ->latest('id')
                ->skip(100)
                ->take(PHP_INT_MAX)
                ->pluck('id');
            if ($staleIds->isNotEmpty()) {
                $user->recentPassages()->whereKey($staleIds)->delete();
            }

            return $passage;
        });

        return response()->json([
            'id' => $passage->id,
            'visitCount' => $passage->visit_count,
        ]);
    }
}
