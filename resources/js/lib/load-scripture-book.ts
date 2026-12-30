import type { BibleDocument } from '@open-bible/usfm-parser';
import type { OebVariantOptions } from '@open-bible/usfm-parser/oeb';
import { loadScriptureSource } from './scripture-source-cache';

interface SourceEdition {
    slug: string;
    name: string;
    abbreviation: string;
    language: string;
    variantProfile?: string | null;
}

export async function loadScriptureBook(
    book: { sourceUrl: string; code: string },
    edition: SourceEdition,
    variants?: OebVariantOptions,
): Promise<BibleDocument> {
    if (edition.variantProfile === 'oeb') {
        const [{ parseOeb }, source] = await Promise.all([
            import('@open-bible/usfm-parser/oeb'),
            loadScriptureSource(book.sourceUrl),
        ]);

        return parseOeb(source, { variants });
    }

    const [{ parseUsfm }, source] = await Promise.all([
        import('@open-bible/usfm-parser'),
        loadScriptureSource(book.sourceUrl),
    ]);

    return parseUsfm(source, {
        edition: {
            id: edition.slug,
            name: edition.name,
            abbreviation: edition.abbreviation,
            language: edition.language,
        },
        bookCode: book.code,
    });
}
