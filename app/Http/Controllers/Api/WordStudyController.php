<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\BibleEdition;
use App\Models\ScriptureSearchVerse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use RuntimeException;

class WordStudyController extends Controller
{
    public function __invoke(Request $request, string $strong): JsonResponse
    {
        $strong = strtoupper($strong);
        abort_unless(preg_match('/^[GH][0-9]{1,5}$/', $strong) === 1, 404);

        $strong = $strong[0].(int) substr($strong, 1);

        $lexicon = Cache::rememberForever('strongs-lexicon', function (): array {
            $path = resource_path('bible/strongs/lexicon.json');
            if (! is_file($path)) {
                throw new RuntimeException('The Strong’s lexicon has not been installed.');
            }

            $content = file_get_contents($path);
            if ($content === false) {
                throw new RuntimeException('The Strong’s lexicon could not be read.');
            }

            return json_decode($content, true, flags: JSON_THROW_ON_ERROR);
        });
        $entry = $lexicon[$strong] ?? null;
        abort_if($entry === null, 404);

        $translation = $request->string('translation', 'webp')->limit(32)->toString();
        $edition = BibleEdition::query()->where('slug', $translation)->first();
        abort_if($request->has('translation') && $edition === null, 404);
        $query = Str::lower(trim($request->string('q')->limit(80)->toString()));
        $exclude = $request->string('exclude')->limit(32)->toString();
        $excludedReference = preg_match('/^([A-Z0-9]{3}):(\d{1,3}):(\d{1,3}[a-z]?)$/', strtoupper($exclude), $match)
            ? [$match[1], $match[2], $match[3]]
            : null;
        $occurrenceQuery = ScriptureSearchVerse::query()
            ->where('edition_id', $edition?->id)
            ->whereJsonContains('strong_numbers', $strong)
            ->when($excludedReference, fn ($builder) => $builder->where(fn ($query) => $query
                ->where('book_code', '!=', $excludedReference[0])
                ->orWhere('chapter', '!=', $excludedReference[1])
                ->orWhere('verse', '!=', $excludedReference[2])))
            ->when($query !== '', fn ($builder) => $builder->where(fn ($search) => $search
                ->whereRaw('LOWER(text) LIKE ?', ['%'.$this->escapeLike($query).'%'])
                ->orWhereRaw('LOWER(book_name || \' \' || chapter || \':\' || verse) LIKE ?', ['%'.$this->escapeLike($query).'%'])))
            ->orderBy('canon_position')
            ->orderByRaw('CAST(chapter AS INTEGER)')
            ->orderByRaw('CAST(verse AS INTEGER)');

        $occurrenceCount = (clone $occurrenceQuery)->count();
        $perPage = 8;
        $lastPage = max(1, (int) ceil($occurrenceCount / $perPage));
        $currentPage = min(max(1, $request->integer('page', 1)), $lastPage);
        $occurrences = (clone $occurrenceQuery)
            ->forPage($currentPage, $perPage)
            ->get();

        return response()->json([
            'strong' => $strong,
            'language' => str_starts_with($strong, 'H') ? 'Hebrew' : 'Greek',
            'lemma' => $entry['lemma'] ?? null,
            'transliteration' => $entry['translit'] ?? $entry['xlit'] ?? null,
            'pronunciation' => $entry['pron'] ?? null,
            'definition' => trim($entry['strongs_def'] ?? ''),
            'usage' => trim($entry['kjv_def'] ?? ''),
            'derivation' => trim($entry['derivation'] ?? ''),
            'occurrenceCount' => $occurrenceCount,
            'occurrencePagination' => [
                'currentPage' => $currentPage,
                'lastPage' => $lastPage,
                'perPage' => $perPage,
                'from' => $occurrenceCount === 0 ? null : (($currentPage - 1) * $perPage) + 1,
                'to' => $occurrenceCount === 0 ? null : min($currentPage * $perPage, $occurrenceCount),
            ],
            'occurrences' => $occurrences->map(fn (ScriptureSearchVerse $verse) => [
                'reference' => "{$verse->book_name} {$verse->chapter}:{$verse->verse}",
                'text' => $verse->text,
                'matches' => collect($verse->strong_terms[$strong] ?? [])->filter()->unique()->values()->all(),
                'url' => route('reader.show', [
                    'book' => $verse->book_code,
                    'chapter' => $verse->chapter,
                    'translation' => $translation,
                    'verses' => $verse->verse,
                ], absolute: false),
            ])->values(),
            'attribution' => 'Strong’s Dictionaries of Hebrew and Greek, Open Scriptures (CC BY-SA).',
        ]);
    }

    private function escapeLike(string $value): string
    {
        return str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $value);
    }
}
