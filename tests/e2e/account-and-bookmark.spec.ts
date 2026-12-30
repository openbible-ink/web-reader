import { expect, test } from '@playwright/test';

test('registers, bookmarks a passage, and sees it on the dashboard', async ({
    page,
}) => {
    const password = 'open-bible-e2e-reader';
    await page.goto('/register');
    await page.getByRole('button', { name: 'Sign up with email' }).click();
    await page.getByLabel('Email').fill('e2e@example.test');
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm').fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByLabel('Username').fill('e2e_reader');
    await page.getByRole('button', { name: 'Start reading' }).click();
    await expect(page).toHaveURL(/\/books/);
    await page.goto('/dashboard');
    await expect(
        page.getByRole('heading', { name: 'Dashboard' }),
    ).toBeVisible();

    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/login');
    await page.getByLabel('Email').fill('e2e@example.test');
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/books/);

    await page.goto('/read/JHN/1');
    await page.getByRole('button', { name: 'Save a passage' }).click();
    await page.getByLabel(/Title/).fill('The Word and the Light');
    await page.getByRole('button', { name: 'Save bookmark' }).click();
    await expect(
        page.getByRole('button', { name: '1 bookmarks in this chapter' }),
    ).toBeVisible();

    await page.goto('/dashboard?saved=bookmarks');
    await expect(
        page.getByRole('tab', { name: 'Bookmarks (1)' }),
    ).toBeVisible();
    await expect(page.getByText('The Word and the Light')).toBeVisible();
});

test('uses private request bodies for note search and can enable or pause history', async ({
    page,
}) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('accessibility@example.test');
    await page.getByLabel('Password', { exact: true }).fill('password');
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(page).toHaveURL(/\/books/);

    await page.goto('/notes');
    const term = 'privacy-check';
    await page
        .getByRole('textbox', { name: 'Search note titles and contents' })
        .fill(term);
    const noteSearch = page.waitForRequest(
        (request) =>
            request.method() === 'POST' &&
            new URL(request.url()).pathname === '/notes/search',
    );
    await page.getByRole('button', { name: 'Search', exact: true }).click();
    expect((await noteSearch).postData()).toContain(term);
    await expect(page.getByText('(0 matching notes)')).toBeVisible();
    await expect(page).toHaveURL(/\/notes\/search$/);

    await page.keyboard.press('ControlOrMeta+k');
    await page
        .getByRole('textbox', { name: 'Search scripture' })
        .fill(`${term} in:notes`);
    const quickResponse = await page.waitForResponse(
        (response) =>
            response.request().method() === 'POST' &&
            new URL(response.url()).pathname === '/search/query',
    );
    expect(quickResponse.ok()).toBe(true);
    expect(new URL(quickResponse.url()).search).toBe('');
    await page.getByRole('button', { name: 'See all results' }).click();
    await expect(page).toHaveURL(/\/search\/query$/);
    await expect(page).toHaveTitle(/^Search/);
    expect(
        (await page.evaluate(() =>
            localStorage.getItem('open-bible:recent-searches'),
        )) ?? '',
    ).not.toContain(term);

    await page.goto('/history');
    await page.getByRole('button', { name: 'Enable reading history' }).click();
    await expect(
        page.getByRole('button', { name: 'Pause reading history' }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Pause reading history' }).click();
    await expect(
        page.getByRole('button', { name: 'Enable reading history' }),
    ).toBeVisible();
});
