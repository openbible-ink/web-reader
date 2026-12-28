# Scripture delivery

The parser remains the source-ingestion boundary; the reader does not parse whole
USFM books during normal use. `npm run scripture:compile` projects the supported
default OEB profile and parses the supported USFM editions into versioned,
chapter-level semantic payloads.

Artifacts are written to `storage/app/private/scripture/v1` as pre-gzipped JSON.
They are derived files and are not committed. The import commands regenerate the
affected edition automatically:

```sh
php artisan bible:import-oeb /path/to/oeb/source
php artisan bible:import-webp /path/to/engwebp_usfm.zip
php artisan bible:import-usfm bsb /path/to/engbsb_usfm.zip
php artisan bible:import-usfm osb /path/to/OSB_Bible_USFM.zip
php artisan bible:import-usfm rv1909 /path/to/spaRV1909_usfm.zip
php artisan bible:import-usfm ylt /path/to/engylt_usfm.zip
php artisan bible:import-usfm arb-vd /path/to/arb-vd_usfm.zip
```

Deployments and fresh checkouts must run the compiler after installing Node
dependencies. The CI quality gate does this before application and browser tests.

The BSB import uses the public-domain eBible.org `engbsb` USFM distribution.
It stores the 66 upstream book files unchanged in `public/bibles/bsb`, using
the project's canonical filenames. After checkout or deployment, run
`php artisan bible:import-usfm bsb public/bibles/bsb` to register the checked-in
files, compile chapter payloads and populate the search index.

The import preserves the upstream wording and markup. The parser recognises
BSB's additional poetry, list, reference and italic markers, including the
closing musical direction in Habakkuk 3.

RV1909 uses the public-domain eBible.org `spaRV1909` USFM distribution.
Run `php artisan bible:import-usfm rv1909 public/bibles/rv1909` to register,
compile and index the bundled source. The original Spanish wording and markup
are preserved. The reader uses the source's Spanish book names, and the index
normalises zero-padded Strong’s identifiers without changing the source files.
Spanish text queries use case-insensitive literal matching, independent of the
English stemming index.

YLT uses the public-domain eBible.org `engylt` USFM distribution.
Run `php artisan bible:import-usfm ylt public/bibles/ylt` to register, compile
and index the bundled source.

Arabic Van Dyck uses the public-domain eBible.org `arb-vd` USFM
distribution. Run `php artisan bible:import-usfm arb-vd public/bibles/arb-vd`
to register, compile and index the bundled source. The reader uses the Arabic
book names and lays out scripture right to left, including within comparison
columns.

The Open Source Bible (OSB) uses the [upstream USFM download](https://www.opensourcebible.org/downloads/).
The bundled book files retain the upstream bytes and are licensed under
[CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Register the
bundled files with `php artisan bible:import-usfm osb public/bibles/osb`.

Both the chapter compiler and search indexer normalise OSB markup before
parsing. Verse boundaries are kept outside red-letter spans, footnotes are
kept separate from the spans around them, reference display labels and
footnote verse numbers are retained, and quotation styling wrappers are removed
while retaining their text and punctuation. This is a projection for the
current parser, so review it when updating the source or parser. Numbering
gaps present in the upstream text are preserved.

## Reader artwork

After the OEB catalogue has been imported, run
`php artisan db:seed --class=ScriptureArtworkSeeder` to load or refresh the
bundled reader banners. The main database seeder also calls this seeder.

Book and chapter placements can be shared across translations. Section
placements belong to a specific edition because section boundaries and
headings vary. The supplied John 1 and OEB “The Preparation” images are
identical and share one WebP asset. The older John olive-branch image is
still used on the book cards. Artwork can store horizontal and vertical focal
coordinates as percentages from the top-left of the image. John 12 uses
`50% 19%` to keep its golden convergence point in the visible banner.

## Public contract

Web and native clients share this endpoint:

```text
GET /api/v1/editions/{edition}/books/{book}/chapters/{chapter}
```

It returns `open-bible-scripture-chapter` schema version `1.0.0`. The payload
contains edition, book and chapter identity plus a chapter-scoped `bible-ast`
document, including semantic nodes, IDs, source ranges, attributes, diagnostics
and rebuildable indexes. Responses are gzip encoded, cacheable, and addressed by
a content fingerprint in web-reader URLs.

OEB's default compiled profile is Commonwealth spelling, neutral/inclusive gender,
NRSV versification, “Gehenna”, and `ioudaioi`. If a reader changes one of those
preferences, the web application lazily loads the raw source and parser for that
chapter view. This compatibility path preserves all existing controls without
penalising the normal reader bundle.

## Original-language word study

WEB, BSB and RV1909 word attributes containing Strong’s identifiers are retained in the chapter
payloads. `php artisan bible:index-search --edition=webp` also projects the
identifiers into the verse search index, which powers the occurrence list in the
reader’s opt-in word-study cards. Use `--edition=bsb` to rebuild the BSB index. The word-study drawer uses the edition of the selected verse for occurrences.

Lexicon definitions are served locally from `resources/bible/strongs/lexicon.json`.
The data comes from the Open Scriptures Hebrew and Greek Strong’s dictionaries;
licensing and retrieval details are recorded beside the data in
`resources/bible/strongs/README.md`. The lexicon is loaded by the server on demand
and is never included in the reader JavaScript bundle.
