<?php

namespace Tests\Feature;

use App\Models\BibleEdition;
use App\Models\Bookmark;
use App\Models\Note;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class ReaderNavigationTest extends TestCase
{
    use RefreshDatabase;

    public function test_search_page_is_available(): void
    {
        BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);

        $this->get(route('search'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->component('search'));
    }

    public function test_book_overview_is_scoped_to_an_edition(): void
    {
        $edition = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $book = $edition->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/bibles/oeb/43-John.usfm.db', 'chapter_count' => 21,
        ]);

        $this->get(route('books.show', ['book' => 'JHN']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('book-overview')
                ->where('edition.slug', 'oeb')
                ->where('book.code', 'JHN'));
    }

    public function test_book_binding_cannot_cross_editions(): void
    {
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $other = BibleEdition::query()->create([
            'slug' => 'other', 'name' => 'Other Bible', 'abbreviation' => 'OB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $book = $other->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/other.usfm', 'chapter_count' => 21,
        ]);

        $this->get(route('reader.show', [
            'book' => 'JHN',
            'chapter' => '1',
            'translation' => 'oeb',
        ]))->assertNotFound();
    }

    public function test_chapter_must_be_within_the_book_range(): void
    {
        $edition = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $book = $edition->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/john.usfm', 'chapter_count' => 21,
        ]);

        $this->get(route('reader.show', ['book' => 'JHN', 'chapter' => '22']))->assertNotFound();
    }

    public function test_reader_can_return_to_an_owned_originating_note(): void
    {
        $edition = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $book = $edition->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/john.usfm', 'chapter_count' => 21,
        ]);
        $user = User::factory()->create();
        $note = Note::query()->create([
            'user_id' => $user->id,
            'bible_book_id' => $book->id,
            'book_code' => 'JHN',
            'chapter' => '1',
            'anchor_type' => 'verse',
            'title' => 'Origin note',
            'body_markdown' => 'A linked passage.',
            'verse_start' => '1',
            'verse_end' => '1',
        ]);

        $this->actingAs($user)
            ->get(route('reader.show', [
                'book' => 'JHN',
                'chapter' => '1',
                'from_note' => $note->id,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('backUrl', route('notes.show', $note, absolute: false)));

        $otherUser = User::factory()->create();
        $this->actingAs($otherUser)
            ->get(route('reader.show', [
                'book' => 'JHN',
                'chapter' => '1',
                'from_note' => $note->id,
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('backUrl', null));
    }

    public function test_reader_translation_is_a_session_override_and_does_not_change_the_default(): void
    {
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $web = BibleEdition::query()->create([
            'slug' => 'webp', 'name' => 'World English Bible', 'abbreviation' => 'WEB',
            'language' => 'en-US', 'source_format' => 'usfm',
        ]);
        foreach ([$oeb, $web] as $edition) {
            $edition->books()->create([
                'book_code' => 'JHN', 'name' => 'John',
                'source_path' => "/{$edition->slug}-john.usfm", 'chapter_count' => 21,
            ]);
        }
        $user = User::factory()->create(['preferred_edition_id' => $oeb->id]);

        $this->actingAs($user)
            ->get(route('reader.show', ['book' => 'JHN', 'chapter' => '1', 'translation' => 'webp']))
            ->assertOk()
            ->assertSessionHas('reader_edition_slug', 'webp')
            ->assertInertia(fn (Assert $page) => $page
                ->where('edition.slug', 'webp')
                ->where('defaultEditionSlug', 'oeb'));

        $this->assertSame($oeb->id, $user->refresh()->preferred_edition_id);

        $this->get(route('reader.show', ['book' => 'JHN', 'chapter' => '2']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('edition.slug', 'webp'));
    }

    public function test_reader_can_load_a_second_translation_for_comparison(): void
    {
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $web = BibleEdition::query()->create([
            'slug' => 'webp', 'name' => 'World English Bible', 'abbreviation' => 'WEB',
            'language' => 'en-US', 'source_format' => 'usfm',
        ]);
        foreach ([$oeb, $web] as $edition) {
            $edition->books()->create([
                'book_code' => 'JHN', 'name' => 'John',
                'source_path' => "/{$edition->slug}-john.usfm", 'chapter_count' => 21,
            ]);
        }

        $this->get(route('reader.show', [
            'book' => 'JHN',
            'chapter' => '1',
            'compare' => 'webp',
        ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('edition.slug', 'oeb')
                ->where('comparison.mode', 'translation')
                ->where('comparison.edition.slug', 'webp')
                ->where('comparison.chapter', '1')
                ->where('comparison.book.sourceUrl', url('/webp-john.usfm'))
                ->where('comparison.book.chapterUrl', fn (string $url) => str_contains($url, '/api/v1/editions/webp/books/JHN/chapters/1?v=')));
    }

    public function test_reader_can_compare_two_passages_in_the_same_translation(): void
    {
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $oeb->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/oeb-john.usfm', 'chapter_count' => 21,
        ]);
        $oeb->books()->create([
            'book_code' => 'GEN', 'name' => 'Genesis',
            'source_path' => '/oeb-genesis.usfm', 'chapter_count' => 50,
        ]);

        $this->get(route('reader.show', [
            'book' => 'JHN',
            'chapter' => '1',
            'compare_passage' => 'GEN:1',
        ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('comparison.mode', 'passage')
                ->where('comparison.edition.slug', 'oeb')
                ->where('comparison.book.code', 'GEN')
                ->where('comparison.book.name', 'Genesis')
                ->where('comparison.chapter', '1')
                ->where('comparison.book.chapterUrl', fn (string $url) => str_contains($url, '/api/v1/editions/oeb/books/GEN/chapters/1?v=')));
    }

    public function test_user_can_explicitly_change_their_default_translation(): void
    {
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $web = BibleEdition::query()->create([
            'slug' => 'webp', 'name' => 'World English Bible', 'abbreviation' => 'WEB',
            'language' => 'en-US', 'source_format' => 'usfm',
        ]);
        $user = User::factory()->create(['preferred_edition_id' => $oeb->id]);

        $this->actingAs($user)
            ->from('/dashboard')
            ->patch(route('translation.update'), ['translation' => 'webp'])
            ->assertRedirect('/dashboard')
            ->assertSessionHas('reader_edition_slug', 'webp');

        $this->assertSame($web->id, $user->refresh()->preferred_edition_id);
    }

    public function test_translation_page_shows_the_saved_default_after_updating_it(): void
    {
        $edition = BibleEdition::query()->create([
            'slug' => 'webp', 'name' => 'World English Bible', 'abbreviation' => 'WEB',
            'language' => 'en-US', 'source_format' => 'usfm',
        ]);
        $edition->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/webp-john.usfm', 'chapter_count' => 21,
        ]);
        $user = User::factory()->create(['preferred_edition_id' => null]);
        $url = route('translations.show', ['translation' => $edition]);

        $this->actingAs($user)->get($url)
            ->assertInertia(fn (Assert $page) => $page
                ->component('translation-show')
                ->where('translation.slug', 'webp')
                ->where('isDefault', false));

        $this->from($url)->patch(route('translation.update'), ['translation' => 'webp'])
            ->assertRedirect($url);

        $this->get($url)->assertInertia(fn (Assert $page) => $page->where('isDefault', true));
    }

    public function test_reader_receives_the_edition_book_catalogue_in_canon_order(): void
    {
        $edition = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $john = $edition->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/john.usfm', 'chapter_count' => 21, 'canon_position' => 43,
        ]);
        $edition->books()->create([
            'book_code' => 'GEN', 'name' => 'Genesis',
            'source_path' => '/genesis.usfm', 'chapter_count' => 50, 'canon_position' => 1,
        ]);

        $this->get(route('reader.show', ['book' => 'JHN', 'chapter' => '1']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('libraryBooks.0.code', 'GEN')
                ->where('libraryBooks.0.testament', 'old')
                ->where('libraryBooks.0.readerUrl', '/read/GEN/1')
                ->where('libraryBooks.1.code', 'JHN')
                ->where('libraryBooks.1.testament', 'new'));
    }

    public function test_canonical_attachments_follow_the_passage_across_translations(): void
    {
        $user = User::factory()->create();
        $oeb = BibleEdition::query()->create([
            'slug' => 'oeb', 'name' => 'Open English Bible', 'abbreviation' => 'OEB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $other = BibleEdition::query()->create([
            'slug' => 'other', 'name' => 'Other Bible', 'abbreviation' => 'OB',
            'language' => 'en', 'source_format' => 'usfm',
        ]);
        $sourceBook = $oeb->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/oeb-john.usfm', 'chapter_count' => 21,
        ]);
        $translatedBook = $other->books()->create([
            'book_code' => 'JHN', 'name' => 'John',
            'source_path' => '/other-john.usfm', 'chapter_count' => 21,
        ]);

        Bookmark::query()->create([
            'user_id' => $user->id,
            'bible_book_id' => $sourceBook->id,
            'book_code' => 'JHN',
            'chapter' => '1',
            'verse_start' => '1',
            'verse_end' => '1',
        ]);
        Note::query()->create([
            'user_id' => $user->id,
            'bible_book_id' => $sourceBook->id,
            'book_code' => 'JHN',
            'chapter' => '1',
            'anchor_type' => 'verse',
            'title' => 'Canonical note',
            'body_markdown' => 'Visible in every translation.',
            'verse_start' => '1',
            'verse_end' => '1',
        ]);
        Note::query()->create([
            'user_id' => $user->id,
            'bible_book_id' => $sourceBook->id,
            'book_code' => 'JHN',
            'chapter' => '1',
            'anchor_type' => 'selection',
            'title' => 'Wording-specific note',
            'body_markdown' => 'Only visible in the source translation.',
            'selected_text' => 'the Word',
            'verse_start' => '1',
            'verse_end' => '1',
        ]);

        $this->actingAs($user)
            ->get(route('reader.show', [
                'book' => 'JHN',
                'chapter' => '1',
                'translation' => 'other',
            ]))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('bookmarks', 1)
                ->has('notes', 1)
                ->where('notes.0.title', 'Canonical note'));
    }
}
