interface TranslationGridPosition {
    url: string;
    language: string | null;
    scrollY: number;
}

let lastCard: TranslationGridPosition | null = null;
let returnPosition: TranslationGridPosition | null = null;

export function rememberTranslationCard(url: string, language: string | null) {
    lastCard = { url, language, scrollY: window.scrollY };
}

export function prepareTranslationReturn(url: string) {
    returnPosition =
        lastCard?.url === url ? lastCard : { url, language: null, scrollY: 0 };
}

export function getTranslationReturn() {
    return returnPosition;
}

export function clearTranslationReturn() {
    returnPosition = null;
}

export function translationViewTransition(transition: ViewTransition) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        transition.skipTransition();
    }
}
