import { expect, test } from '@playwright/test';

test('renders the public Classwise landing page', async ({ page }) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Less admin. More time for every learner.' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Book a demo' })).toBeVisible();
});

test('adapts the landing hero without page-width overflow on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Less admin. More time for every learner.' }),
  ).toBeVisible();
  const hasNoPageWidthOverflow = await page
    .locator('body')
    .evaluate((body) => body.scrollWidth <= window.innerWidth);
  expect(hasNoPageWidthOverflow).toBe(true);
});
