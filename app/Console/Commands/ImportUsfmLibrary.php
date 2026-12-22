<?php

namespace App\Console\Commands;

use App\Services\UsfmLibrary;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Process;
use RuntimeException;
use Throwable;

class ImportUsfmLibrary extends Command
{
    protected $signature = 'bible:import-usfm {edition : Supported edition slug} {source : USFM ZIP archive or extracted directory}';

    protected $description = 'Import a supported USFM edition and build chapter and search data';

    public function handle(UsfmLibrary $library): int
    {
        try {
            $slug = $this->argument('edition');
            $source = $this->argument('source');
            if (! is_string($slug) || ! is_string($source)) {
                throw new RuntimeException('Provide an edition slug and a source file or directory.');
            }

            $result = $library->import($slug, $source);
            $compile = Process::path(base_path())
                ->timeout(300)
                ->run(['node', 'scripts/compile-scripture-chapters.mjs', "--edition={$slug}"]);
            if ($compile->failed()) {
                throw new RuntimeException(trim($compile->errorOutput()) ?: 'Unable to compile chapter payloads.');
            }
            if ($this->call('bible:index-search', ['--edition' => $slug]) !== self::SUCCESS) {
                return self::FAILURE;
            }
        } catch (Throwable $exception) {
            $this->error($exception->getMessage());

            return self::FAILURE;
        }

        $this->info("Imported {$result['imported']} books for {$slug}.");
        $this->info('Compiled versioned chapter payloads for the reader and public API.');
        if ($result['ignored'] !== []) {
            $this->line('Ignored non-canonical/supporting files: '.count($result['ignored']));
        }

        return self::SUCCESS;
    }
}
