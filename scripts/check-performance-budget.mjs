import { gzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(import.meta.dirname, '..');
const manifest = JSON.parse(
    readFileSync(resolve(root, 'public/build/manifest.json'), 'utf8'),
);

const parserKey = relative(
    root,
    fileURLToPath(import.meta.resolve('@open-bible/usfm-parser/oeb')),
);

const budgets = [
    ['application shell', 'resources/js/app.tsx', 60],
    ['reader UI', 'resources/js/pages/reader.tsx', 25],
    ['lazy OEB parser fallback', parserKey, 20],
];

let failed = false;

for (const [label, key, limitKb] of budgets) {
    if (!key || !manifest[key]) {
        console.error(`Missing ${label} entry in the build manifest.`);
        failed = true;
        continue;
    }

    const asset = readFileSync(
        resolve(root, 'public/build', manifest[key].file),
    );
    const gzipKb = gzipSync(asset).byteLength / 1024;
    const status = gzipKb <= limitKb ? 'PASS' : 'FAIL';
    console.log(
        `${status} ${label}: ${gzipKb.toFixed(1)} kB gzip (budget ${limitKb} kB)`,
    );
    failed ||= gzipKb > limitKb;
}

const reader = manifest['resources/js/pages/reader.tsx'];
if (
    !reader?.dynamicImports?.includes(parserKey) ||
    reader?.imports?.includes(parserKey)
) {
    console.error(
        'FAIL reader delivery: the OEB parser must be a dynamic fallback, not a standard reader import.',
    );
    failed = true;
} else {
    console.log(
        'PASS reader delivery: standard chapter payload path excludes the OEB parser.',
    );
}

if (failed) process.exitCode = 1;
