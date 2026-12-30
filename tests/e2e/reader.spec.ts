import { expect, test } from '@playwright/test';

test('reads scripture and navigates between chapters', async ({ page }) => {
    await page.goto('/read/JHN/1');

    await expect(
        page.getByRole('heading', { name: 'John', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('In the beginning the Word was')).toBeVisible();

    await page.getByRole('button', { name: 'Chapter outline' }).click();
    await expect(
        page.getByRole('heading', { name: 'Chapter outline' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /The preparation/i }).click();
    await expect(page).toHaveURL(/\/read\/JHN\/1\?section=the-preparation/);

    await page.getByRole('button', { name: 'Next chapter' }).click();
    await expect(page).toHaveURL(/\/read\/JHN\/2/);
    await expect(
        page.getByText('Two days after this there was a wedding'),
    ).toBeVisible();
});

test('navigates chapters with Shift and arrow keys', async ({ page }) => {
    await page.goto('/read/JHN/2');
    await expect(page.getByText('Two days after this')).toBeVisible();

    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('Shift+ArrowRight');
    await expect(page).toHaveURL(/\/read\/JHN\/3/);
    await expect(
        page.getByText('Now there was a Pharisee named Nicodemus'),
    ).toBeVisible();

    await page.waitForTimeout(300);
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+ArrowLeft');
    await page.keyboard.press('Shift+ArrowLeft');
    await expect(page).toHaveURL(/\/read\/JHN\/2/);
    await expect(page.getByText('Two days after this')).toBeVisible();
});

test('switches translation for the passage without changing its canonical route', async ({
    page,
}) => {
    await page.goto('/read/JHN/1');

    await page.getByRole('button', { name: /Translation OEB:/ }).click();
    await page.getByRole('button', { name: /World English Bible/i }).click();

    await expect(page).toHaveURL(/\/read\/JHN\/1\?translation=webp/);
    await expect(
        page.getByRole('button', { name: /Translation WEB:/ }),
    ).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
        'href',
        /\/read\/JHN\/1$/,
    );
});

test('compares two translations in verse-aligned reader rows', async ({
    page,
}) => {
    await page.goto('/read/JHN/1');

    await page.getByRole('button', { name: 'Compare passages' }).click();
    await page.getByRole('button', { name: /World English Bible/i }).click();

    await expect(page).toHaveURL(/\/read\/JHN\/1\?compare=webp/);
    await expect(page.getByLabel('Compared translations')).toContainText(
        'Open English Bible',
    );
    await expect(page.getByLabel('Compared translations')).toContainText(
        'World English Bible',
    );
    await expect(page.locator('[data-verse-number="1"]')).toHaveCount(2);
    const primaryVerse = page.locator(
        '[data-verse-number="1"][data-edition="oeb"]',
    );
    const comparisonVerse = page.locator(
        '[data-verse-number="1"][data-edition="webp"]',
    );
    const linkedVerseWidth = await primaryVerse.evaluate(
        (verse) => verse.getBoundingClientRect().width,
    );
    const linkedComparisonVerseWidth = await comparisonVerse.evaluate(
        (verse) => verse.getBoundingClientRect().width,
    );

    await page.evaluate(() => {
        const reader =
            document.querySelector<HTMLElement>('[data-reader-main]');
        window.scrollTo({ top: (reader?.offsetTop ?? 0) - 60 + 240 });
    });

    await page.getByRole('button', { name: 'Unlink column scrolling' }).click();
    const primaryPane = page.locator('[data-comparison-scroll-pane="primary"]');
    const comparisonPane = page.locator(
        '[data-comparison-scroll-pane="comparison"]',
    );
    await expect(primaryPane).toBeVisible();
    await expect(comparisonPane).toBeVisible();
    await expect(
        page.locator('[data-comparison-chapter-number]'),
    ).toContainText('1');
    await expect
        .poll(() =>
            primaryVerse.evaluate(
                (verse) => verse.getBoundingClientRect().width,
            ),
        )
        .toBeCloseTo(linkedVerseWidth, 0);
    await expect
        .poll(() =>
            comparisonVerse.evaluate(
                (verse) => verse.getBoundingClientRect().width,
            ),
        )
        .toBeCloseTo(linkedComparisonVerseWidth, 0);
    await expect
        .poll(() => primaryPane.evaluate((pane) => pane.scrollTop))
        .toBeGreaterThan(200);
    const comparisonScrollTop = await comparisonPane.evaluate(
        (pane) => pane.scrollTop,
    );
    await primaryPane.evaluate((pane) => {
        pane.scrollTop += 250;
    });
    await expect
        .poll(() => comparisonPane.evaluate((pane) => pane.scrollTop))
        .toBe(comparisonScrollTop);
    await expect
        .poll(() => primaryPane.evaluate((pane) => pane.scrollTop))
        .toBeGreaterThan(0);
    await page.getByRole('button', { name: 'Link column scrolling' }).click();
    await expect(primaryPane).toHaveCount(0);

    await page
        .getByRole('button', {
            name: /Swap translations: show World English Bible.*first/i,
        })
        .click();
    await expect(page).toHaveURL(/translation=webp/);
    await expect(page).toHaveURL(/compare=oeb/);
    await expect(
        page.getByRole('button', { name: /Translation WEB:/ }),
    ).toBeVisible();

    await expect(
        page.getByRole('button', { name: 'Next chapter' }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: /Chapter: John 1/ }),
    ).toBeDisabled();

    await page.keyboard.press('Shift+ArrowRight');
    await expect(page).toHaveURL(/\/read\/JHN\/1/);
    await expect(page).toHaveURL(/translation=webp/);
    await expect(page).toHaveURL(/compare=oeb/);
});

test('reader appearance controls stay clickable above comparison headers', async ({
    page,
}) => {
    for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        await page.goto('/read/JHN/1?compare=webp');
        await expect(page.getByLabel('Compared translations')).toBeVisible();

        const appearance = page.getByRole('button', {
            name: 'Typography settings',
        });
        await appearance.click();
        const large = page.getByRole('button', { name: 'Large', exact: true });
        const relaxed = page.getByRole('button', {
            name: 'Relaxed',
            exact: true,
        });
        await large.click();
        await relaxed.click();
        await expect(large).toHaveAttribute('aria-pressed', 'true');
        await expect(relaxed).toHaveAttribute('aria-pressed', 'true');
    }
});

test('compares two passages in the active translation', async ({ page }) => {
    await page.goto('/read/MAT/6?verses=33-34');

    await page.getByRole('button', { name: 'Compare passages' }).click();
    await page.getByRole('button', { name: 'Passage', exact: true }).click();
    await page.getByPlaceholder('Genesis 1').fill('luke 2');
    await page.getByRole('button', { name: 'Compare', exact: true }).click();

    await expect(page).toHaveURL(/compare_passage=LUK%3A2/);
    await expect(page.getByLabel('Compared passages')).toContainText(
        'Matthew 6',
    );
    await expect(page.getByLabel('Compared passages')).toContainText('Luke 2');
    const primaryPane = page.locator('[data-comparison-scroll-pane="primary"]');
    const comparisonPane = page.locator(
        '[data-comparison-scroll-pane="comparison"]',
    );
    await expect(primaryPane.locator('[data-verse-number]')).toHaveCount(2);
    await expect(primaryPane.locator('[data-verse-number="33"]')).toBeVisible();
    await expect(primaryPane.locator('[data-verse-number="34"]')).toBeVisible();
    await expect(primaryPane.locator('[data-verse-number="1"]')).toHaveCount(0);
    await expect(
        comparisonPane.locator('[data-verse-number="1"]'),
    ).toBeVisible();
    await expect(
        page.getByRole('button', {
            name: 'Passage comparisons scroll independently',
        }),
    ).toBeDisabled();
    await expect(
        page.getByRole('button', { name: 'Close comparison' }),
    ).toBeVisible();
    await expect
        .poll(() =>
            page
                .locator('[data-reader-main]')
                .evaluate((reader) => reader.getBoundingClientRect().top),
        )
        .toBeGreaterThan(58);
    await expect
        .poll(() =>
            page
                .locator('[data-reader-main]')
                .evaluate((reader) => reader.getBoundingClientRect().top),
        )
        .toBeLessThan(62);

    await page
        .getByRole('button', { name: /Swap passages: show Luke 2 first/i })
        .click();
    await expect(page).toHaveURL(/\/read\/LUK\/2/);
    await expect(page).toHaveURL(/compare_passage=MAT%3A6/);

    await page.getByRole('button', { name: 'Close comparison' }).click();
    await expect(page).not.toHaveURL(/compare_passage=/);
    await expect
        .poll(() => page.evaluate(() => window.scrollY))
        .toBeLessThan(2);
});

test('loads raw OEB only when the reader changes a text variant', async ({
    page,
}) => {
    const rawSourceRequests: string[] = [];
    const isRawSource = (url: string) =>
        new URL(url).pathname.endsWith('/43-John.usfm.db');
    page.on('request', (request) => {
        if (isRawSource(request.url())) rawSourceRequests.push(request.url());
    });

    await page.goto('/read/JHN/4');
    const verse = page.locator('[data-verse-number="44"]');
    await expect(verse).toContainText('honoured');
    await page.getByRole('button', { name: 'Edition preferences' }).click();
    await page.getByRole('button', { name: /Spelling:/ }).click();
    expect(rawSourceRequests).toHaveLength(0);

    const rawSource = page.waitForResponse((response) =>
        isRawSource(response.url()),
    );
    await page.getByRole('option', { name: 'American' }).click();
    expect((await rawSource).ok()).toBe(true);
    await expect(verse).toContainText('honored');
});
