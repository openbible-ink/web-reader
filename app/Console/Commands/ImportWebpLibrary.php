<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;

class ImportWebpLibrary extends Command
{
    protected $signature = 'bible:import-webp {source : WEB USFM ZIP archive or extracted directory}';

    protected $description = 'Import the World English Bible USFM source and update its book catalogue';

    public function handle(): int
    {
        return $this->call('bible:import-usfm', [
            'edition' => 'webp',
            'source' => $this->argument('source'),
        ]);
    }
}
