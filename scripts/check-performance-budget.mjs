import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(
    readFileSync(resolve(root, 'public/build/manifest.json'), 'utf8'),
);

const readerKey = 'resources/js/pages/reader.tsx';
const [parserKey, genericParserKey] = [
    '@open-bible/usfm-parser/oeb',
    '@open-bible/usfm-parser',
].map((specifier) =>
    relative(root, fileURLToPath(import.meta.resolve(specifier))),
);

function reachableEntries(key, includeDynamic = false, seen = new Set()) {
    const entry = manifest[key];
    if (seen.has(key) || !entry) return seen;

    seen.add(key);
    for (const dependency of entry.imports ?? []) {
        reachableEntries(dependency, includeDynamic, seen);
    }
    if (includeDynamic) {
        for (const dependency of entry.dynamicImports ?? []) {
            reachableEntries(dependency, includeDynamic, seen);
        }
    }

    return seen;
}

const appKey = 'resources/js/app.tsx';
const eagerAppEntries = reachableEntries(appKey);
const eagerReaderEntries = reachableEntries(readerKey);
const readerOnlyEntries = [...eagerReaderEntries].filter(
    (key) => !eagerAppEntries.has(key),
);

const budgets = [
    ['application shell', [appKey], 60],
    ['reader UI', [readerKey], 40],
    ['initial reader JavaScript beyond the app shell', readerOnlyEntries, 52],
    ['lazy OEB parser fallback', [...reachableEntries(parserKey)], 20],
];

let failed = false;

for (const [label, entries, limitKb] of budgets) {
    if (!entries.length || entries.some((key) => !manifest[key])) {
        console.error(`Missing ${label} entry in the build manifest.`);
        failed = true;
        continue;
    }

    let gzipKb = 0;
    for (const entry of entries) {
        const asset = readFileSync(
            resolve(root, 'public/build', manifest[entry].file),
        );
        gzipKb += gzipSync(asset).byteLength / 1024;
    }
    const status = gzipKb <= limitKb ? 'PASS' : 'FAIL';
    console.log(
        `${status} ${label}: ${gzipKb.toFixed(1)} kB gzip (budget ${limitKb} kB)`,
    );
    failed ||= gzipKb > limitKb;
}

const parserEntries = new Set([
    ...reachableEntries(parserKey),
    ...reachableEntries(genericParserKey),
]);
const parserIsDeferred =
    reachableEntries(readerKey, true).has(parserKey) &&
    manifest[genericParserKey]?.isDynamicEntry === true &&
    [...parserEntries].every((key) => !eagerReaderEntries.has(key));

if (!parserIsDeferred) {
    console.error(
        'FAIL reader delivery: USFM parsers must stay out of the standard reader import graph.',
    );
    failed = true;
} else {
    console.log(
        'PASS reader delivery: standard chapter payload path excludes both USFM parser entry points.',
    );
}

if (failed) process.exitCode = 1;
