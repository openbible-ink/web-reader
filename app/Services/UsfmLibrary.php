<?php

namespace App\Services;

use App\Models\BibleBook;
use App\Models\BibleEdition;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use RuntimeException;
use ZipArchive;

class UsfmLibrary
{
    public const EDITIONS = [
        'webp' => [
            'name' => 'World English Bible',
            'abbreviation' => 'WEB',
            'language' => 'en-US',
            'attribution' => 'World English Bible, Public Domain. “World English Bible” is a trademark of eBible.org.',
        ],
        'bsb' => [
            'name' => 'Berean Standard Bible',
            'abbreviation' => 'BSB',
            'language' => 'en',
            'attribution' => 'The Holy Bible, Berean Standard Bible, BSB. Public Domain. Source: eBible.org (engbsb).',
        ],
        'ylt' => [
            'name' => "Young's Literal Translation",
            'abbreviation' => 'YLT',
            'language' => 'en-GB',
            'attribution' => "Young's Literal Translation by Robert Young. Public Domain. Source: eBible.org (engylt).",
        ],
        'arb-vd' => [
            'name' => 'Arabic Van Dyck Bible',
            'abbreviation' => 'AVD',
            'language' => 'ar',
            'attribution' => 'Arabic Van Dyck Bible, Syrian Mission. Public Domain. Source: eBible.org (arb-vd), contributed by American Bible Society.',
        ],
        'osb' => [
            'name' => 'Open Source Bible',
            'abbreviation' => 'OSB',
            'language' => 'en-US',
            'licence' => 'CC BY-SA 4.0',
            'attribution' => '© 2026 Open Source Bible. Licensed under CC BY-SA 4.0.',
        ],
        'rv1909' => [
            'name' => 'Reina-Valera 1909',
            'abbreviation' => 'RV1909',
            'language' => 'es',
            'attribution' => 'Santa Biblia, Reina-Valera 1909. Dominio público. Fuente: eBible.org (spaRV1909).',
        ],
    ];

    /** @return array{imported: int, ignored: list<string>} */
    public function import(string $slug, string $source): array
    {
        $editionMetadata = self::EDITIONS[$slug] ?? throw new RuntimeException("Unsupported USFM edition: {$slug}");
        $entries = $this->readSource($source);
        $books = [];
        $ignored = [];

        foreach ($entries as $filename => $contents) {
            if (! str_ends_with(strtolower($filename), '.usfm')) {
                $ignored[] = $filename;

                continue;
            }

            preg_match('/^\\\\id\s+([^\s]+)/m', $contents, $id);
            $sourceCode = strtoupper(trim($id[1] ?? ''));
            if (! isset(BibleBook::CANON[$sourceCode])) {
                $ignored[] = $filename;

                continue;
            }

            $metadata = $this->metadata($contents);
            if (isset($books[$metadata['code']])) {
                throw new RuntimeException("Duplicate book code {$metadata['code']} in source archive.");
            }
            $books[$metadata['code']] = ['source' => $contents, ...$metadata];
        }

        $missing = array_diff(array_keys(BibleBook::CANON), array_keys($books));
        if ($missing !== []) {
            throw new RuntimeException('USFM archive is incomplete; missing: '.implode(', ', $missing));
        }

        uasort($books, fn (array $left, array $right): int => BibleBook::CANON[$left['code']]['position'] <=> BibleBook::CANON[$right['code']]['position']);
        $capabilities = [
            'original_language_tools' => collect($books)->contains(
                fn (array $book): bool => str_contains($book['source'], 'strong="'),
            ),
            'red_letter_words' => collect($books)->contains(
                fn (array $book): bool => str_contains($book['source'], '\\wj'),
            ),
        ];
        $destination = public_path("bibles/{$slug}");
        File::ensureDirectoryExists($destination);

        return DB::transaction(function () use ($slug, $editionMetadata, $books, $capabilities, $destination, $ignored): array {
            $edition = BibleEdition::query()->updateOrCreate(
                ['slug' => $slug],
                [
                    ...$editionMetadata,
                    'licence' => $editionMetadata['licence'] ?? 'Public Domain',
                    'source_format' => 'usfm',
                    'variant_profile' => null,
                    'capabilities' => $capabilities,
                ],
            );

            foreach ($books as $code => $book) {
                $canonical = BibleBook::CANON[$code];
                $filename = sprintf('%02d-%s.usfm', $canonical['position'], $code);
                $path = $destination.DIRECTORY_SEPARATOR.$filename;
                if (! File::exists($path) || File::get($path) !== $book['source']) {
                    File::replace($path, $book['source']);
                }
                BibleBook::query()->updateOrCreate(
                    ['edition_id' => $edition->id, 'book_code' => $code],
                    [
                        'name' => str_starts_with($editionMetadata['language'], 'en') ? $canonical['name'] : ($book['shortName'] ?? $canonical['name']),
                        'long_name' => $book['longName'],
                        'source_path' => "/bibles/{$slug}/".$filename,
                        'chapter_count' => $book['chapterCount'],
                        'canon_position' => $canonical['position'],
                    ],
                );
            }

            return ['imported' => count($books), 'ignored' => $ignored];
        });
    }

    /** @return array<string, string> */
    private function readSource(string $source): array
    {
        if (File::isDirectory($source)) {
            $entries = [];
            foreach (File::files($source) as $file) {
                $entries[$file->getFilename()] = File::get($file->getPathname());
            }

            return $entries;
        }
        if (! File::isFile($source)) {
            throw new RuntimeException("USFM source does not exist: {$source}");
        }

        $archive = new ZipArchive;
        if ($archive->open($source) !== true) {
            throw new RuntimeException("Unable to open USFM ZIP archive: {$source}");
        }
        $entries = [];
        try {
            for ($index = 0; $index < $archive->numFiles; $index++) {
                $name = $archive->getNameIndex($index);
                if ($name === false || str_ends_with($name, '/')) {
                    continue;
                }
                $contents = $archive->getFromIndex($index);
                if ($contents === false) {
                    throw new RuntimeException("Unable to read {$name} from USFM archive.");
                }
                $entries[basename($name)] = $contents;
            }
        } finally {
            $archive->close();
        }

        return $entries;
    }

    /** @return array{code: string, shortName: string|null, longName: string|null, chapterCount: int} */
    private function metadata(string $source): array
    {
        preg_match('/^\\\\id\s+([^\s]+)/m', $source, $id);
        preg_match('/^\\\\toc1\s+(.+)$/m', $source, $longName);
        preg_match('/^\\\\toc2[ \t]+(.+)$/m', $source, $shortName);
        preg_match_all('/^\\\\c\s+([0-9]+)/m', $source, $chapters);
        $code = strtoupper(trim($id[1] ?? ''));
        $chapterNumbers = array_map('intval', $chapters[1]);
        if ($code === '' || ($chapterNumbers[0] ?? 0) !== 1) {
            throw new RuntimeException('Unable to read complete USFM book metadata.');
        }

        return [
            'code' => $code,
            'shortName' => isset($shortName[1]) ? trim($shortName[1]) : null,
            'longName' => isset($longName[1]) ? trim($longName[1]) : null,
            'chapterCount' => max($chapterNumbers),
        ];
    }
}
