import { expect, test } from '@playwright/test';

async function loginAsTeacher(page) {
  await page.goto('/login');
  await page.getByLabel('Email address').fill('teacher@classwise.invalid');
  await page.getByLabel('Password', { exact: true }).fill('DemoPassword!1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Teacher overview' })).toBeVisible();
}

test('teacher dashboard, classes, attendance, marks, student directory and settings smoke', async ({
  page,
}) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await loginAsTeacher(page);
  await page.getByRole('link', { name: 'My Classes', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'My classes' })).toBeVisible();
  await expect(page.getByRole('link', { name: /10.*A/ })).toBeVisible();
  await page.getByRole('link', { name: 'Students', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Assigned students' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Synthetic Student 01/ })).toBeVisible();
  await page.getByRole('link', { name: 'Attendance', exact: true }).click();
  const attendanceForm = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Load register' }) });
  await attendanceForm.getByLabel('Assigned class').selectOption({ label: '10 \u00b7 A' });
  await page.getByRole('button', { name: 'Load register' }).click();
  await expect(page.getByRole('heading', { name: /Daily register/ })).toBeVisible();
  await page.getByLabel('Attendance for Synthetic Student 01').selectOption('PRESENT');
  await page.getByRole('button', { name: 'Save draft' }).click();
  await expect(page.getByText('Attendance draft saved.')).toBeVisible();
  await page.getByRole('button', { name: 'History & summary' }).click();
  await expect(page.getByRole('heading', { name: 'Attendance history' })).toBeVisible();
  await expect(page.getByText('DRAFT', { exact: true })).toBeVisible();
  await page.getByRole('link', { name: 'Examinations & marks', exact: true }).click();
  await page.getByRole('button', { name: /Enter marks/ }).click();
  await expect(page.getByRole('heading', { name: /Synthetic Term Examination/ })).toBeVisible();
  await page.getByLabel('Marks for Synthetic Student 03').fill('0');
  await page.getByRole('button', { name: 'Save marks draft' }).click();
  await expect(page.getByText('Marks draft saved.')).toBeVisible();
  await page.getByRole('link', { name: 'Account settings' }).click();
  await expect(page.getByRole('heading', { name: 'Account settings' })).toBeVisible();
  expect(errors).toEqual([]);
});
