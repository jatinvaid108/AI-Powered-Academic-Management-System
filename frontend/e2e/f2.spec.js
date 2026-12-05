import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  // A misconfigured smoke server must never mutate a real backend.
  await page.route('**/api/**', (route) => route.abort());
});

async function signIn(page, password = 'DemoPassword!1') {
  await page.getByLabel('Email address').fill('platform@classwise.invalid');
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible();
}
async function confirm(page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function noOverflow(page) {
  expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

test('synthetic public request, school lifecycle, account management, inbox and password change', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('link', { name: 'See Classwise in action' }).click();
  await page.getByLabel('Full name').fill('Synthetic Smoke Visitor');
  await page.getByLabel('Work email').fill('visitor@example.invalid');
  await page.getByLabel('Institution name').fill('Synthetic Smoke School');
  await page.getByLabel('Your role').selectOption('School leader');
  await page.getByRole('button', { name: 'Request a demo', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Thanks for reaching out.' })).toBeVisible();
  await page.getByRole('link', { name: 'Staff login', exact: true }).click();
  await signIn(page);
  await page.getByRole('link', { name: 'Register school', exact: true }).click();
  await page.getByLabel('School code').fill('SYN-SMOKE');
  await page.getByLabel('School name').fill('Synthetic Smoke School');
  await page.getByRole('button', { name: 'Register school', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Synthetic Smoke School', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit information', exact: true }).click();
  await page.getByLabel('School name').fill('Synthetic Smoke School Updated');
  await page.getByRole('button', { name: 'Save school information' }).click();
  await expect(page.getByRole('heading', { name: 'Synthetic Smoke School Updated' })).toBeVisible();
  await page.getByRole('button', { name: 'Suspend school', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.getByText('ACTIVE', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Suspend school', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('SUSPENDED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Reactivate school', exact: true }).click();
  await confirm(page);
  await page.getByRole('link', { name: 'Manage administrators' }).click();
  await page.getByRole('button', { name: 'Provision School Admin' }).click();
  await page.getByLabel('Administrator name').fill('Synthetic Smoke Admin');
  await page.getByLabel('Administrator email').fill('smokeadmin@example.invalid');
  await page.getByRole('button', { name: 'Provision account' }).click();
  await expect(page.getByText(/No activation email was sent/)).toBeVisible();
  await page.getByRole('button', { name: 'Reissue activation', exact: true }).click();
  await confirm(page);
  await expect(page.getByText(/No email was sent/)).toBeVisible();
  await page.getByRole('button', { name: 'Disable', exact: true }).click();
  await confirm(page);
  await expect(page.getByRole('table').getByText('DISABLED', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Restore unactivated account' }).click();
  await confirm(page);
  await expect(page.getByRole('table').getByText('INVITED', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Demo inquiries', exact: true }).click();
  await page.getByRole('link', { name: 'Synthetic Smoke School', exact: true }).click();
  await page.getByRole('button', { name: 'Mark contacted', exact: true }).click();
  await confirm(page);
  await expect(page.getByText('CONTACTED', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Account settings', exact: true }).first().click();
  await page.getByLabel('Current password').fill('DemoPassword!1');
  await page.getByLabel('New password', { exact: true }).fill('SyntheticPassword!2');
  await page.getByLabel('Confirm new password').fill('SyntheticPassword!2');
  await page.getByRole('button', { name: 'Change password', exact: true }).click();
  await expect(page.getByText('Password changed. Please sign in again.')).toBeVisible();
  await signIn(page, 'SyntheticPassword!2');
  await expect(page.getByText('Registered schools', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/f2-platform-desktop.png', fullPage: true });
  await page.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('mobile public and workspace navigation, filters and pagination', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await noOverflow(page);
  const heroHeight = await page
    .getByRole('link', { name: 'See Classwise in action' })
    .evaluate((element) => element.getBoundingClientRect().height);
  expect(heroHeight).toBeGreaterThanOrEqual(48);
  expect(heroHeight).toBeLessThanOrEqual(52);
  await page.getByRole('button', { name: 'Toggle public navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Primary navigation' })
    .getByRole('link', { name: 'Staff login' })
    .click();
  await signIn(page);
  await noOverflow(page);
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page.getByRole('link', { name: 'Schools', exact: true }).click();
  await expect(page.getByText('12 records')).toBeVisible();
  await noOverflow(page);
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByText('Page 2 of 2')).toBeVisible();
  await page.getByRole('textbox', { name: 'Search records' }).fill('Synthetic School 01');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await expect(page.getByText('1 record', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Synthetic School 01', exact: true }).click();
  await expect(
    page.getByRole('heading', { name: 'Synthetic School 01', exact: true }),
  ).toBeVisible();
  await noOverflow(page);
  await page.screenshot({ path: 'test-results/f2-school-mobile.png', fullPage: true });
});

test('activation, reset and recovery use synthetic links and honest acknowledgements', async ({
  page,
}) => {
  await page.goto(`/activate#token=${'a'.repeat(43)}`);
  await page.getByLabel('New password', { exact: true }).fill('SyntheticPassword!2');
  await page.getByLabel('Confirm new password').fill('SyntheticPassword!2');
  await page.getByRole('button', { name: 'Set password', exact: true }).click();
  await expect(page.getByText('Your password is set. Sign in to continue.')).toBeVisible();
  await expect(page).toHaveURL(/\/activate$/);
  await page.goto(`/reset-password#token=${'r'.repeat(43)}`);
  await page.getByLabel('New password', { exact: true }).fill('SyntheticPassword!3');
  await page.getByLabel('Confirm new password').fill('SyntheticPassword!3');
  await page.getByRole('button', { name: 'Set password', exact: true }).click();
  await expect(page.getByText('Your password is set. Sign in to continue.')).toBeVisible();
  await page.getByRole('link', { name: 'Request password recovery' }).click();
  await page.getByLabel('Email address').fill('synthetic@example.invalid');
  await page.getByRole('button', { name: 'Request recovery instructions' }).click();
  await expect(page.getByText(/Email delivery is not confirmed/)).toBeVisible();
});
