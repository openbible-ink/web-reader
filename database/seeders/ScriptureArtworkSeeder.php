<?php

namespace Database\Seeders;

use App\Models\BibleEdition;
use App\Models\ScriptureArtwork;
use App\Models\ScriptureArtworkPassage;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class ScriptureArtworkSeeder extends Seeder
{
    public function run(): void
    {
        $oeb = BibleEdition::query()->where('slug', 'oeb')->firstOrFail();

        DB::transaction(function () use ($oeb): void {
            $this->place('GEN', '1', 'gen-1', 'Creation', 'Sun and moon above a turbulent sea and a rocky coastline.');
            $this->place('EZK', '37', 'ezk-37', 'The Valley of Dry Bones', 'Dry bones scattered among sprouting plants.');
            $this->place('MAT', '13', 'mat-13', 'The Sower', 'Seeds at successive stages of germination.');
            $this->place('LUK', '10', 'luk-10', 'Luke 10', 'Bread, a clay jug, a bowl and an olive branch on a table.');
            $this->place('1CO', '13', '1co-13', 'The Way of Love', 'Layered folds of woven cloth in cream, gold and blue.');

            $dove = $this->place('JHN', '1', 'jhn-1', 'The Dove', 'A white dove descending over a river valley.');
            $dove->passages()->updateOrCreate([
                'book_code' => 'JHN',
                'chapter' => '1',
                'edition_id' => $oeb->id,
                'section_key' => 'n_000105',
                'role' => 'hero',
            ], [
                'verse_start' => '19',
                'verse_end' => '51',
            ]);

            $this->place('JHN', '1', 'jhn-1-oeb-introduction', 'Introduction', 'A bright sun and olive branches above a valley.', [
                'edition_id' => $oeb->id,
                'section_key' => 'n_000002',
            ], [
                'verse_start' => '1',
                'verse_end' => '18',
            ]);

            $johnChapterArtwork = [
                2 => ['Water into Wine', 'Six stone jars with a cluster of grapes.'],
                3 => ['Light in the Darkness', 'A burning oil lamp with blue lines curling above its flame.'],
                4 => ['Living Water', 'A falling drop sends concentric ripples across blue water.'],
                5 => ['The Pool of Bethesda', 'Stone columns surrounding a still blue pool.'],
                6 => ['Bread and Fish', 'Twelve baskets filled with bread and fish.'],
                7 => ['Streams of Living Water', 'Intersecting blue waves ripple outward from a golden point.'],
                8 => ['The Truth Will Set You Free', 'A tangled red cord unwinds into a single strand.'],
                9 => ['Sight Restored', 'Five blue patterns sharpen from a blur into a bright golden centre.'],
                10 => ['The Good Shepherd', 'A flock of blue and green dots gathers into a sweeping curve.'],
                11 => ['Life Restored', 'A flat trace becomes a heartbeat.'],
                12 => ['Gathered Together', 'Purple lines converge on a single golden point.', ['focal_point_x' => 50, 'focal_point_y' => 19]],
                13 => ['Love One Another', 'Folded strips weave into an open ring.'],
            ];

            foreach ($johnChapterArtwork as $chapter => $artwork) {
                [$title, $alt] = $artwork;
                $this->place('JHN', (string) $chapter, "jhn-{$chapter}", $title, $alt, focalPoint: $artwork[2] ?? []);
            }

            ScriptureArtworkPassage::query()
                ->where('book_code', 'JHN')
                ->where('chapter', '1')
                ->where('role', 'hero')
                ->whereNull('edition_id')
                ->whereNull('section_key')
                ->whereNull('verse_start')
                ->whereNull('verse_end')
                ->whereHas('artwork', fn ($query) => $query->where('image_path', '/images/scripture/john-olive-branch.png'))
                ->delete();
        });
    }

    /**
     * @param  array{edition_id?: string, section_key?: string}  $scope
     * @param  array{verse_start?: string, verse_end?: string}  $range
     * @param  array{focal_point_x?: int, focal_point_y?: int}  $focalPoint
     */
    private function place(
        string $book,
        string $chapter,
        string $file,
        string $title,
        string $alt,
        array $scope = [],
        array $range = [],
        array $focalPoint = [],
    ): ScriptureArtwork {
        $artwork = ScriptureArtwork::query()->updateOrCreate(
            ['image_path' => "/images/scripture/{$file}.webp"],
            ['title' => $title, 'alt_text' => $alt, 'approach' => 'symbolic', ...$focalPoint],
        );

        $artwork->passages()->updateOrCreate([
            'book_code' => $book,
            'chapter' => $chapter,
            'edition_id' => $scope['edition_id'] ?? null,
            'section_key' => $scope['section_key'] ?? null,
            'role' => 'hero',
        ], $range);

        return $artwork;
    }
}
