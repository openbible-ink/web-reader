<?php

namespace Database\Seeders;

use App\Models\User;
use App\Services\OebLibrary;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(OebLibrary $oebLibrary): void
    {
        // User::factory(10)->create();

        User::query()->firstOrCreate(
            ['email' => 'test@example.com'],
            User::factory()->make([
                'username' => 'testuser',
                'name' => 'Test User',
            ])->getAttributes(),
        );

        $oebLibrary->import(public_path('bibles/oeb'));

        $this->call(ScriptureArtworkSeeder::class);
    }
}
