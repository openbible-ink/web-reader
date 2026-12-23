// Keep the distributed USFM intact. Adapt its markup at the parsing boundary.
export function normaliseOsb(source) {
    const text = source
        .replace(/\\ref[ \t]+([^|\\]*)(?:\|[^\\]*)?\\ref\*/gu, '$1')
        .replace(/\\fv[ \t]+([^\\]*)\\fv\*/gu, '$1 ')
        .replace(/\\qt(?:\*|[ \t])/gu, '');

    let redLetter = false;
    return text.replace(
        /\\wj(?:\*|[ \t])|\\v[ \t]+\S+[ \t]*|\\f[ \t][\s\S]*?\\f\*/gu,
        (marker) => {
            if (marker === '\\wj*') {
                redLetter = false;
                return marker;
            }
            if (marker.startsWith('\\wj')) {
                redLetter = true;
                return marker;
            }
            if (!redLetter) return marker;

            return `\\wj*${marker}\\wj `;
        },
    );
}
