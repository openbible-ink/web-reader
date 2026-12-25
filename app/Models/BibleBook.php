<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * @property string $id
 * @property string $edition_id
 * @property string $book_code
 * @property string $name
 * @property string|null $long_name
 * @property string $source_path
 * @property int $chapter_count
 * @property int|null $canon_position
 * @property-read BibleEdition $edition
 */
class BibleBook extends Model
{
    use HasUuids;

    /** @var array<string, array{position: int, name: string}> */
    public const CANON = [
        'GEN' => ['position' => 1, 'name' => 'Genesis'], 'EXO' => ['position' => 2, 'name' => 'Exodus'],
        'LEV' => ['position' => 3, 'name' => 'Leviticus'], 'NUM' => ['position' => 4, 'name' => 'Numbers'],
        'DEU' => ['position' => 5, 'name' => 'Deuteronomy'], 'JOS' => ['position' => 6, 'name' => 'Joshua'],
        'JDG' => ['position' => 7, 'name' => 'Judges'], 'RUT' => ['position' => 8, 'name' => 'Ruth'],
        '1SA' => ['position' => 9, 'name' => '1 Samuel'], '2SA' => ['position' => 10, 'name' => '2 Samuel'],
        '1KI' => ['position' => 11, 'name' => '1 Kings'], '2KI' => ['position' => 12, 'name' => '2 Kings'],
        '1CH' => ['position' => 13, 'name' => '1 Chronicles'], '2CH' => ['position' => 14, 'name' => '2 Chronicles'],
        'EZR' => ['position' => 15, 'name' => 'Ezra'], 'NEH' => ['position' => 16, 'name' => 'Nehemiah'],
        'EST' => ['position' => 17, 'name' => 'Esther'], 'JOB' => ['position' => 18, 'name' => 'Job'],
        'PSA' => ['position' => 19, 'name' => 'Psalms'], 'PRO' => ['position' => 20, 'name' => 'Proverbs'],
        'ECC' => ['position' => 21, 'name' => 'Ecclesiastes'], 'SNG' => ['position' => 22, 'name' => 'Song of Songs'],
        'ISA' => ['position' => 23, 'name' => 'Isaiah'], 'JER' => ['position' => 24, 'name' => 'Jeremiah'],
        'LAM' => ['position' => 25, 'name' => 'Lamentations'], 'EZK' => ['position' => 26, 'name' => 'Ezekiel'],
        'DAN' => ['position' => 27, 'name' => 'Daniel'], 'HOS' => ['position' => 28, 'name' => 'Hosea'],
        'JOL' => ['position' => 29, 'name' => 'Joel'], 'AMO' => ['position' => 30, 'name' => 'Amos'],
        'OBA' => ['position' => 31, 'name' => 'Obadiah'], 'JON' => ['position' => 32, 'name' => 'Jonah'],
        'MIC' => ['position' => 33, 'name' => 'Micah'], 'NAM' => ['position' => 34, 'name' => 'Nahum'],
        'HAB' => ['position' => 35, 'name' => 'Habakkuk'], 'ZEP' => ['position' => 36, 'name' => 'Zephaniah'],
        'HAG' => ['position' => 37, 'name' => 'Haggai'], 'ZEC' => ['position' => 38, 'name' => 'Zechariah'],
        'MAL' => ['position' => 39, 'name' => 'Malachi'], 'MAT' => ['position' => 40, 'name' => 'Matthew'],
        'MRK' => ['position' => 41, 'name' => 'Mark'], 'LUK' => ['position' => 42, 'name' => 'Luke'],
        'JHN' => ['position' => 43, 'name' => 'John'], 'ACT' => ['position' => 44, 'name' => 'Acts'],
        'ROM' => ['position' => 45, 'name' => 'Romans'], '1CO' => ['position' => 46, 'name' => '1 Corinthians'],
        '2CO' => ['position' => 47, 'name' => '2 Corinthians'], 'GAL' => ['position' => 48, 'name' => 'Galatians'],
        'EPH' => ['position' => 49, 'name' => 'Ephesians'], 'PHP' => ['position' => 50, 'name' => 'Philippians'],
        'COL' => ['position' => 51, 'name' => 'Colossians'], '1TH' => ['position' => 52, 'name' => '1 Thessalonians'],
        '2TH' => ['position' => 53, 'name' => '2 Thessalonians'], '1TI' => ['position' => 54, 'name' => '1 Timothy'],
        '2TI' => ['position' => 55, 'name' => '2 Timothy'], 'TIT' => ['position' => 56, 'name' => 'Titus'],
        'PHM' => ['position' => 57, 'name' => 'Philemon'], 'HEB' => ['position' => 58, 'name' => 'Hebrews'],
        'JAS' => ['position' => 59, 'name' => 'James'], '1PE' => ['position' => 60, 'name' => '1 Peter'],
        '2PE' => ['position' => 61, 'name' => '2 Peter'], '1JN' => ['position' => 62, 'name' => '1 John'],
        '2JN' => ['position' => 63, 'name' => '2 John'], '3JN' => ['position' => 64, 'name' => '3 John'],
        'JUD' => ['position' => 65, 'name' => 'Jude'], 'REV' => ['position' => 66, 'name' => 'Revelation'],
    ];

    protected $fillable = [
        'edition_id',
        'book_code',
        'name',
        'long_name',
        'source_path',
        'chapter_count',
        'canon_position',
    ];

    protected function casts(): array
    {
        return [
            'chapter_count' => 'integer',
            'canon_position' => 'integer',
        ];
    }

    public function getRouteKeyName(): string
    {
        return 'book_code';
    }

    /** @return BelongsTo<BibleEdition, $this> */
    public function edition(): BelongsTo
    {
        return $this->belongsTo(BibleEdition::class, 'edition_id');
    }

    /** @return HasMany<Bookmark, $this> */
    public function bookmarks(): HasMany
    {
        return $this->hasMany(Bookmark::class, 'bible_book_id');
    }

    /** @return HasMany<Highlight, $this> */
    public function highlights(): HasMany
    {
        return $this->hasMany(Highlight::class, 'bible_book_id');
    }

    /** @return HasMany<Note, $this> */
    public function notes(): HasMany
    {
        return $this->hasMany(Note::class, 'bible_book_id');
    }
}
