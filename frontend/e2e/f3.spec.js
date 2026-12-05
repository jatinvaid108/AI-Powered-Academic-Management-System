import { expect, test } from '@playwright/test';
const currentDate = () => new Date().toISOString().slice(0, 10);
const year = () => currentDate().slice(0, 4);
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});
async function login(page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill('admin@classwise.invalid');
  await page.getByLabel('Password', { exact: true }).fill('DemoPassword!1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'School overview' })).toBeVisible();
}
const navigation = (page, name) =>
  page
    .getByRole('complementary', { name: 'Workspace navigation' })
    .getByRole('link', { name, exact: true })
    .click();
async function saveDialog(page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
async function confirm(page) {
  await page.getByRole('dialog').getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
}
test('School Admin academic setup, student enrollment/transfer, teacher lifecycle and teaching assignments', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await login(page);
  await navigation(page, 'Academic sessions');
  await page.getByRole('button', { name: 'Add session', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Synthetic Future Session');
  await page
    .getByRole('dialog')
    .getByLabel('Start date')
    .fill(`${Number(year()) + 1}-01-01`);
  await page
    .getByRole('dialog')
    .getByLabel('End date (exclusive)')
    .fill(`${Number(year()) + 2}-01-01`);
  await saveDialog(page);
  await expect(page.getByText('Synthetic Future Session', { exact: true })).toBeVisible();
  await navigation(page, 'Subjects');
  await page.getByRole('button', { name: 'Add subject', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Synthetic Science');
  await page.getByRole('dialog').getByLabel('Subject code').fill('SYN-SCI');
  await saveDialog(page);
  await navigation(page, 'Classes');
  await page.getByRole('button', { name: 'Add class', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Academic session')
    .selectOption({ label: `Synthetic ${year()} session` });
  await page.getByRole('dialog').getByLabel('Class / grade').fill('10');
  await page.getByRole('dialog').getByLabel('Section').fill('C');
  await page
    .getByRole('dialog')
    .getByLabel('Subjects')
    .selectOption({ label: 'Synthetic Science' });
  await saveDialog(page);
  await navigation(page, 'Teachers');
  await page.getByRole('button', { name: 'Provision teacher', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Synthetic New Teacher');
  await page.getByRole('dialog').getByLabel('Work email').fill('newteacher@example.invalid');
  await saveDialog(page);
  await expect(page.getByText(/No email was sent/)).toBeVisible();
  const teacherRow = page.getByRole('row').filter({ hasText: 'Synthetic New Teacher' });
  await teacherRow.getByRole('button', { name: 'Reissue activation' }).click();
  await confirm(page);
  await teacherRow.getByRole('button', { name: 'Disable', exact: true }).click();
  await confirm(page);
  await teacherRow.getByRole('button', { name: 'Restore unactivated', exact: true }).click();
  await confirm(page);
  await navigation(page, 'Students');
  await page.getByRole('button', { name: 'Add student', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Admission identifier').fill('SYN-F3-NEW');
  await page.getByRole('dialog').getByLabel('Name').fill('Synthetic New Student');
  await saveDialog(page);
  await page.getByRole('link', { name: 'Synthetic New Student', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Student details', exact: true })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Synthetic New Student', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Name').fill('Synthetic Updated Student');
  await saveDialog(page);
  await page.getByRole('button', { name: 'Enroll student', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Academic session')
    .selectOption({ label: `Synthetic ${year()} session` });
  await page.getByRole('dialog').getByLabel('Class and section').selectOption({ label: '10 · A' });
  await page.getByRole('dialog').getByLabel('Effective from').fill(`${year()}-01-01`);
  await page.getByRole('dialog').getByLabel('Roll number').fill('99');
  await saveDialog(page);
  await page.getByRole('button', { name: 'Transfer', exact: true }).click();
  await page.getByRole('dialog').getByLabel('Class and section').selectOption({ label: '10 · C' });
  await page.getByRole('dialog').getByLabel('Effective from').fill(currentDate());
  await page.getByRole('dialog').getByLabel('Roll number').fill('01');
  await page
    .getByRole('dialog')
    .getByLabel('Transfer reason')
    .fill('Synthetic demonstration transfer');
  await saveDialog(page);
  await expect(page.getByRole('table').getByText('ENDED', { exact: true })).toBeVisible();
  await navigation(page, 'Teacher assignments');
  await page.getByRole('button', { name: 'Add assignment', exact: true }).click();
  await page
    .getByRole('dialog')
    .getByLabel('Academic session')
    .selectOption({ label: `Synthetic ${year()} session` });
  await page.getByRole('dialog').getByLabel('Class and section').selectOption({ label: '10 · C' });
  await page.getByRole('dialog').getByLabel('Teacher').selectOption({ label: 'Synthetic Teacher' });
  await page.getByRole('dialog').getByLabel('Responsibility').selectOption('SUBJECT');
  await page.getByRole('dialog').getByLabel('Subject').selectOption({ label: 'Synthetic Science' });
  await page.getByRole('dialog').getByLabel('Effective from').fill(currentDate());
  await saveDialog(page);
  await expect(
    page.getByRole('cell', { name: 'Subject teacher · Synthetic Science', exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'End assignment', exact: true }).click();
  const tomorrow = new Date();
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  await page
    .getByRole('dialog')
    .getByLabel('End date (exclusive)')
    .fill(tomorrow.toISOString().slice(0, 10));
  await saveDialog(page);
  await expect(page.getByRole('table').getByText('ENDED', { exact: true })).toBeVisible();
  await page.screenshot({ path: 'test-results/f3-assignments.png', fullPage: true });
  expect(errors).toEqual([]);
});

test('daily attendance drafts, submitted protection, reasoned corrections and history on mobile', async ({
  page,
}) => {
  await login(page);
  await navigation(page, 'Attendance');
  await page.getByLabel('Academic session').selectOption({ label: `Synthetic ${year()} session` });
  await page.getByLabel('Class and section').selectOption({ label: '10 · A' });
  await page.getByRole('button', { name: 'Load register', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Submit register', exact: true })).toBeDisabled();
  await page.getByLabel('Attendance for Synthetic Student 01').selectOption('PRESENT');
  await page.getByRole('button', { name: 'Save draft', exact: true }).click();
  await expect(page.getByText(/Draft saved/)).toBeVisible();
  const inputs = page.getByRole('combobox', { name: /^Attendance for/ });
  await expect(inputs).toHaveCount(12);
  for (let index = 0; index < 12; index += 1) await inputs.nth(index).selectOption('PRESENT');
  await page.getByRole('button', { name: 'Submit register', exact: true }).click();
  await confirm(page);
  await expect(inputs.first()).toBeDisabled();
  await page.getByRole('button', { name: 'Correct submitted register', exact: true }).click();
  await inputs.first().selectOption('ABSENT');
  await page.getByRole('button', { name: 'Save correction', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Save changes', exact: true }).click();
  await expect(page.getByText('A reason is required.')).toBeVisible();
  await page.getByLabel('Correction reason').fill('Synthetic correction after register review');
  await saveDialog(page);
  await expect(page.getByText(/Attendance corrected with an audit reason/)).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.screenshot({ path: 'test-results/f3-attendance-mobile.png', fullPage: true });
  await page.getByRole('button', { name: 'Attendance history', exact: true }).click();
  await expect(page.getByRole('cell', { name: 'SUBMITTED', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation', exact: true }).click();
  await navigation(page, 'Students');
  await expect(page.getByRole('heading', { name: 'Students', exact: true })).toBeVisible();
  expect(await page.locator('body').evaluate((body) => body.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
