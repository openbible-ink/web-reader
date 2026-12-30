export function isPrivateNoteSearch(query: string): boolean {
    return /(?:^|\s)in:notes?(?=\s|$)/i.test(query);
}

export function removePrivateRecentSearches() {
    const key = 'open-bible:recent-searches';
    try {
        const stored: unknown = JSON.parse(
            window.localStorage.getItem(key) ?? '[]',
        );
        if (!Array.isArray(stored)) return [];
        const publicSearches = stored.filter(
            (item): item is { query: string; translation: string } =>
                typeof item?.query === 'string' &&
                typeof item?.translation === 'string' &&
                !isPrivateNoteSearch(item.query),
        );
        if (publicSearches.length !== stored.length) {
            window.localStorage.setItem(key, JSON.stringify(publicSearches));
        }
        return publicSearches.slice(0, 3);
    } catch {
        return [];
    }
}
