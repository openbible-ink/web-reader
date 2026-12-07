<?php

namespace App\Support;

use App\Models\BibleBook;
use App\Models\RecentPassage;
use Illuminate\Support\Str;

class RecentPassagePresenter
{
    /** @return array<string, mixed>|null */
    public static function serialize(RecentPassage $passage, ?BibleBook $book): ?array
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
            'lastViewedAtIso' => $passage->last_viewed_at?->toISOString(),
            'visitCount' => $passage->visit_count,
        ];
    }
}
