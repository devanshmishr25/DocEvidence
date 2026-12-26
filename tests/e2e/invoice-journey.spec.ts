import { expect, test } from '@playwright/test';

/**
 * End-to-End Journey Spec (requires full running stack: Postgres, Redis, MinIO, AI Service, API, Web).
 * Covers: Register -> Login -> Organization -> Upload Invoice -> Processing -> Review -> Approve -> Export JSON.
 */
test.describe('DocuMind AI Complete Invoice Journey', () => {
  test('registers, creates organization, uploads invoice, reviews, approves, and exports JSON', async ({
    page,
  }) => {
    const uniqueEmail = `e2e-${Date.now()}@documind.local`;

    await page.goto('/register');
    await page.getByLabel(/Full Name/i).fill('E2E Test User');
    await page.getByLabel(/Work Email/i).fill(uniqueEmail);
    await page.getByLabel(/Organization Name/i).fill('E2E Finance Org');
    await page.getByLabel(/Password/i).fill('DocuMindE2E123!');
    await page.getByRole('button', { name: /Create Account/i }).click();

    await expect(page).toHaveURL(/\/app/);
    await expect(page.getByText(/Workspace Overview/i)).toBeVisible();

    await page.getByRole('link', { name: /^Documents$/i }).click();
    await expect(page).toHaveURL(/\/app\/documents/);

    // Minimal valid PDF buffer uploaded directly through file input
    const minimalPdf = Buffer.from(
      '%PDF-1.4\n1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 300 144] >> endobj\ntrailer << /Root 1 0 R >>\n%%EOF',
      'ascii',
    );
    await page.locator('input[type="file"]').setInputFiles({
      name: 'e2e-invoice.pdf',
      mimeType: 'application/pdf',
      buffer: minimalPdf,
    });
    await page.getByRole('button', { name: /Upload/i }).click();

    await expect(page.getByText('e2e-invoice.pdf')).toBeVisible();

    // Navigate to document extraction & review page
    await page.getByRole('link', { name: 'e2e-invoice.pdf' }).click();
    await expect(page).toHaveURL(/\/app\/documents\/.+/);

    // Wait for AI extraction or review controls when GEMINI_API_KEY is configured
    const approveBtn = page.getByRole('button', { name: /Approve Extraction/i });
    await approveBtn.waitFor({ state: 'visible', timeout: 30_000 });
    await approveBtn.click();

    await expect(page.getByText('APPROVED')).toBeVisible();
    await expect(page.getByRole('button', { name: /Export JSON/i })).toBeEnabled();
    await expect(page.getByRole('button', { name: /Export CSV/i })).toBeEnabled();
  });
});
