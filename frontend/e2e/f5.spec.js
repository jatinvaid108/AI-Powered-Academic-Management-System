import { expect, test } from '@playwright/test';

test('School Admin examination, results and analytics smoke', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/login');
  await page.getByLabel('Email address').fill('admin@classwise.invalid');
  await page.getByLabel('Password', { exact: true }).fill('DemoPassword!1');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'School overview' })).toBeVisible();

  const navigation = page.getByRole('complementary', { name: 'Workspace navigation' });
  await navigation.getByRole('link', { name: 'Examinations', exact: true }).click();
  await page.getByLabel('Examination name').fill('Synthetic F5 Test Examination');
  const createFields = page.locator('form').first().getByRole('combobox');
  await createFields.nth(0).selectOption({ index: 1 });
  await createFields.nth(1).selectOption({ index: 1 });
  await createFields.nth(2).selectOption({ index: 1 });
  await page.getByLabel('Maximum marks').fill('50');
  await page.getByLabel('Examination date').fill('2026-12-12');
  await page.getByRole('button', { name: 'Create draft' }).click();
  await expect(page.getByText('Examination created.')).toBeVisible();
  await expect(page.getByText('Synthetic F5 Test Examination')).toBeVisible();

  await page.getByRole('button', { name: 'Results', exact: true }).first().click();
  await expect(
    page.getByRole('heading', { name: /Results · Synthetic F5 Test Examination/ }),
  ).toBeVisible();
  await expect(page.getByText('Incomplete', { exact: true }).first()).toBeVisible();

  await navigation.getByRole('link', { name: 'Analytics', exact: true }).click();
  const analyticsFields = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Load analytics' }) })
    .getByRole('combobox');
  await analyticsFields.nth(0).selectOption('0000000000000000000000c9');
  await expect(analyticsFields.nth(0)).toHaveValue('0000000000000000000000c9');
  await analyticsFields.nth(1).selectOption('0000000000000000000000ca');
  await expect(analyticsFields.nth(1)).toHaveValue('0000000000000000000000ca');
  await page.getByRole('button', { name: 'Load analytics' }).click();
  await expect(page.getByRole('heading', { name: 'Attendance trend' })).toBeVisible();
  await expect(page.getByText('N/A').first()).toBeVisible();

  await navigation.getByRole('link', { name: 'Report Cards', exact: true }).click();
  const reportForm = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Preview draft' }) });
  await reportForm
    .getByLabel('Examination')
    .selectOption({ label: 'Synthetic F5 Test Examination \u00b7 DRAFT' });
  await reportForm.getByLabel('Class').selectOption({ index: 1 });
  await reportForm.getByLabel('Student').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Preview draft' }).click();
  await expect(page.getByRole('heading', { name: /Draft preview · not issued/ })).toBeVisible();

  await expect(
    page.getByText(/Synthetic Student 01.*Synthetic F5 Test Examination.*Incomplete/),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Issue official card' })).toHaveCount(0);
  const download = async () => {
    const pending = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Download PDF' }).click();
    const file = await pending;
    expect(file.suggestedFilename()).toBe('classwise-report-card.pdf');
    expect(await file.failure()).toBeNull();
    const stream = await file.createReadStream();
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    expect(Buffer.concat(chunks).subarray(0, 5).toString()).toBe('%PDF-');
  };
  await download();
  const classForm = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Generate class drafts' }) });
  await classForm
    .getByLabel('Examination')
    .selectOption(await reportForm.getByLabel('Examination').inputValue());
  await classForm
    .getByLabel('Class')
    .selectOption(await reportForm.getByLabel('Class').inputValue());
  await classForm.getByRole('button').click();
  await page.getByRole('button', { name: 'Synthetic Student 02', exact: true }).click();
  await expect(
    page.getByText(/Synthetic Student 02.*Synthetic F5 Test Examination.*Incomplete/),
  ).toBeVisible();
  const examId = await reportForm.getByLabel('Examination').inputValue();
  await page.evaluate(async (examId) => {
    const { academicApi: api } = await import('/src/services/academicApi.js');
    const exam = await api.exam(examId);
    const config = exam.classConfigs[0];
    const scope = {
      classId: config.classId,
      sessionId: exam.sessionId,
      subjectId: config.subjects[0].subjectId,
    };
    const transition = async (status) =>
      api.transitionExam(examId, { status, expectedVersion: (await api.exam(examId)).version });
    await transition('OPEN');
    const { roster } = await api.roster(examId, scope);
    await api.saveMarks(examId, {
      ...scope,
      marks: roster.map(({ student }) => ({
        studentId: student._id,
        score: 40,
        absent: false,
        submit: true,
        expectedVersion: 0,
      })),
    });
    await transition('REVIEW');
    await transition('FINALIZED');
  }, examId);
  await page.getByRole('button', { name: 'Preview draft' }).click();
  await page.getByRole('button', { name: 'Issue official card' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Synthetic Student 01' })).toContainText(
    'Synthetic F5 Test Examination',
  );
  await download();

  await navigation.getByRole('link', { name: 'AI insights & remarks', exact: true }).click();
  const insightForm = page
    .locator('form')
    .filter({ has: page.getByRole('button', { name: 'Generate insights' }) })
    .getByRole('combobox');
  await insightForm.nth(0).selectOption({ index: 1 });
  await insightForm.nth(1).selectOption({ index: 1 });
  await insightForm.nth(2).selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Generate insights' }).click();
  await expect(page.getByText(/AI explanations are disabled/)).toBeVisible();
  expect(errors).toEqual([]);
});
