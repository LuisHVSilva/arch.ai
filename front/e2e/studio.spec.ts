import { expect, test } from '@playwright/test';

test.describe('Architecture Studio v1.0 E2E', () => {
  test('creates a project, adds a node, switches diagrams, persists after reload, and has no console errors', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Projects' })).toBeVisible();
    await expect(page.getByText('Order & Shipping Platform (Demo)')).toBeVisible();

    // Create a new project
    await page.getByRole('button', { name: 'New Project' }).click();
    await page.getByPlaceholder('Order Platform').fill('E2E Test Studio');
    await page.getByRole('button', { name: 'Create Project' }).click();

    await expect(page).toHaveURL(/\/projects\/.+/);
    await expect(page.getByText('E2E Test Studio', { exact: true })).toBeVisible();

    // Create a diagram
    await page.getByRole('button', { name: 'Create Diagram' }).click();
    await page.getByPlaceholder('Checkout Flow').fill('Core Execution Flow');
    await page.getByRole('button', { name: 'Create Diagram' }).last().click();

    await expect(page.getByRole('button', { name: 'Node' })).toBeVisible();

    // Add a component node
    await page.getByRole('button', { name: 'Node' }).click();
    await expect(page.getByText('1 nodes')).toBeVisible();

    // Manual save and reload verification
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Saved')).toBeVisible();

    await page.reload();
    await expect(page.getByText('Core Execution Flow').first()).toBeVisible();
    await expect(page.getByText('1 nodes')).toBeVisible();

    // Verify no severe console errors occurred
    expect(consoleErrors).toEqual([]);
  });
});
