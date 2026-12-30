<?php

namespace Tests\Feature;

use App\Models\BibleEdition;
use App\Models\RecentPassage;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReadingHistoryTest extends TestCase
{
    use RefreshDatabase;

    public function test_authenticated_reading_history_is_canonical_and_deduplicated(): void
    {
        [$user] = $this->library();

        $payload = [
            'book_code' => 'JHN',
            'chapter' => '1',
            'verse_start' => '1',
            'verse_end' => '5',
        ];

        $this->actingAs($user)->postJson(route('reading-history.store'), $payload)
            ->assertOk()
            ->assertJsonPath('visitCount', 1);
        $this->actingAs($user)->postJson(route('reading-history.store'), $payload)
            ->assertOk()
            ->assertJsonPath('visitCount', 2);

        $this->assertDatabaseCount('recent_passages', 1);
        $this->assertDatabaseHas('recent_passages', [
            'user_id' => $user->id,
            'book_code' => 'JHN',
            'chapter' => '1',
            'verse_start' => '1',
            'verse_end' => '5',
            'visit_count' => 2,
        ]);
    }

    public function test_history_is_opt_in_and_can_be_paused_and_cleared(): void
    {
        [, $edition] = $this->library();
        $user = User::factory()->create();
        $otherUser = User::factory()->create();
        $otherUser->recentPassages()->create([
            'book_code' => $edition->books()->firstOrFail()->book_code,
            'chapter' => '1',
            'last_viewed_at' => now(),
            'visit_count' => 1,
        ]);

        $this->actingAs($user);
        $payload = ['book_code' => 'JHN', 'chapter' => '1'];
        $this->get(route('history.index'))
            ->assertInertia(fn (Assert $page) => $page->where('recordingEnabled', false));
        $this->postJson(route('reading-history.store'), $payload)->assertNoContent();
        $this->patch(route('history.update'), ['enabled' => true])->assertRedirect(route('history.index'));
        $this->postJson(route('reading-history.store'), $payload)->assertOk();
        $this->patch(route('history.update'), ['enabled' => false])->assertRedirect(route('history.index'));
        $this->postJson(route('reading-history.store'), $payload)->assertNoContent();
        $this->assertSame(1, $user->recentPassages()->firstOrFail()->visit_count);

        $this->delete(route('history.destroy'))->assertRedirect(route('history.index'));
        $this->assertSame(0, $user->recentPassages()->count());
        $this->assertSame(1, $otherUser->recentPassages()->count());
        $this->assertFalse($user->fresh()->reading_history_enabled);
    }

    public function test_dashboard_surfaces_recent_passages_with_canonical_reader_links(): void
    {
        [$user] = $this->library();

        $this->actingAs($user)->postJson(route('reading-history.store'), [
            'book_code' => 'JHN',
            'chapter' => '1',
            'section_key' => 'the-word-became-flesh',
        ])->assertOk();
        $this->travel(1)->seconds();
        $this->actingAs($user)->postJson(route('reading-history.store'), [
            'book_code' => 'JHN',
            'chapter' => '3',
            'verse_start' => '16',
            'verse_end' => '16',
        ])->assertOk();

        $this->get(route('dashboard'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('recentPassages', 2)
                ->where('recentPassages.0.reference', 'John 3:16')
                ->where('recentPassages.0.detail', 'Verse 16')
                ->where('recentPassages.0.readerUrl', '/read/JHN/3?verses=16')
                ->where('recentPassages.1.reference', 'John 1')
                ->where('recentPassages.1.detail', 'The Word Became Flesh')
                ->where('recentPassages.1.readerUrl', '/read/JHN/1?section=the-word-became-flesh'));
    }

    public function test_history_keeps_only_the_latest_one_hundred_passages(): void
    {
        [$user] = $this->library();

        foreach (range(1, 100) as $index) {
            RecentPassage::query()->create([
                'user_id' => $user->id,
                'book_code' => 'JHN',
                'chapter' => '1',
                'section_key' => "section-{$index}",
                'last_viewed_at' => now()->subMinutes(101 - $index),
                'visit_count' => 1,
            ]);
        }

        $oldest = $user->recentPassages()->oldest('last_viewed_at')->firstOrFail();

        $this->actingAs($user)->postJson(route('reading-history.store'), [
            'book_code' => 'JHN',
            'chapter' => '2',
        ])->assertOk();

        $this->assertSame(100, $user->recentPassages()->count());
        $this->assertDatabaseMissing('recent_passages', ['id' => $oldest->id]);
    }

    public function test_history_index_is_paginated_newest_first_with_canonical_links(): void
    {
        [$user] = $this->library();

        foreach (range(1, 21) as $index) {
            RecentPassage::query()->create([
                'user_id' => $user->id,
                'book_code' => 'JHN',
                'chapter' => '1',
                'section_key' => "section-{$index}",
                'last_viewed_at' => now()->addSeconds($index),
                'visit_count' => $index,
            ]);
        }

        $this->actingAs($user)->get(route('history.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('history')
                ->where('history.total', 21)
                ->where('history.perPage', 20)
                ->where('history.currentPage', 1)
                ->has('history.data', 20)
                ->where('history.data.0.detail', 'Section 21')
                ->where('history.data.0.readerUrl', '/read/JHN/1?section=section-21'));

        $this->actingAs($user)->get(route('history.index', ['page' => 2]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('history.currentPage', 2)
                ->has('history.data', 1)
                ->where('history.data.0.detail', 'Section 1'));
    }

    public function test_history_index_requires_authentication(): void
    {
        $this->get(route('history.index'))->assertRedirect(route('login'));
    }

    public function test_history_rejects_unavailable_passages_and_guests(): void
    {
        [$user] = $this->library();

        $this->postJson(route('reading-history.store'), [
            'book_code' => 'JHN',
            'chapter' => '1',
        ])->assertUnauthorized();

        $this->actingAs($user)->postJson(route('reading-history.store'), [
            'book_code' => 'JHN',
            'chapter' => '99',
        ])->assertUnprocessable();
    }

    /** @return array{User, BibleEdition} */
    private function library(): array
    {
        $user = User::factory()->create(['reading_history_enabled' => true]);
        $edition = BibleEdition::query()->create([
            'slug' => 'oeb',
            'name' => 'Open English Bible',
            'abbreviation' => 'OEB',
            'language' => 'en',
            'source_format' => 'usfm',
        ]);
        $edition->books()->create([
            'book_code' => 'JHN',
            'name' => 'John',
            'source_path' => '/bibles/oeb/43-John.usfm.db',
            'chapter_count' => 21,
            'canon_position' => 43,
        ]);

        return [$user, $edition];
    }
}
