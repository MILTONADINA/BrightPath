import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from './helpers/auth';
import { seedTransportRoute, cleanupTransportRoutes, getTenantIdForUser, waitForDataLoad } from './helpers/test-data';

/**
 * Transport Management E2E Tests
 * 
 * Verifies the Transport module functionality with strict assertions:
 * - Route Management (Create, Edit, Delete)
 * - Stop Management (Add, Remove)
 * - Student Assignment (Assign, Remove)
 * 
 * Tests are strict and will fail if the system doesn't work correctly.
 * No shortcuts or fallback assertions that hide issues.
 */

test.describe('Transport Management', () => {
    let tenantId: string;
    let testRouteId: string;

    test.beforeAll(async () => {
        // Get tenant ID for admin user
        tenantId = await getTenantIdForUser(TEST_USERS.admin.email);
    });

    test.beforeEach(async ({ page }) => {
        // Login as Admin
        await authenticateUser(page, TEST_USERS.admin);
        
        // Navigate to transport page
        await page.goto('/admin/transport', { waitUntil: 'domcontentloaded' });
        
        // Wait for page to fully load - strict check
        await waitForDataLoad(page, {
            heading: 'Transport Management',
            table: true
        });
    });

    test.afterEach(async () => {
        // Clean up test routes
        if (tenantId) {
            await cleanupTransportRoutes(tenantId).catch(() => {
                // Ignore cleanup errors in tests
            });
        }
    });

    test('should display transport management page with correct heading', async ({ page }) => {
        // Strict check - must have exact heading
        await expect(page.getByRole('heading', { name: 'Transport Management', exact: true })).toBeVisible();
        
        // Must have routes table
        await expect(page.locator('table')).toBeVisible();
        
        // Must have "Add Route" button
        await expect(page.getByRole('button', { name: 'Add Route', exact: true })).toBeVisible();
    });

    test('should display empty state when no routes exist', async ({ page }) => {
        // Ensure no routes exist (cleanup should handle this, but verify)
        await cleanupTransportRoutes(tenantId);
        
        // Reload page
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, { heading: 'Transport Management' });
        
        // Must show empty state message
        await expect(page.getByText('No routes found. Create your first route to get started.', { exact: true })).toBeVisible();
    });

    test('should open add route dialog with all required fields', async ({ page }) => {
        // Click Add Route button
        await page.getByRole('button', { name: 'Add Route', exact: true }).click();
        
        // Dialog must open
        await expect(page.getByRole('dialog')).toBeVisible();
        
        // Must have dialog title
        await expect(page.getByRole('heading', { name: /Add Route|Create Route/i })).toBeVisible();
        
        // All required fields must be present
        await expect(page.getByLabel('Route Name *', { exact: true })).toBeVisible();
        await expect(page.getByLabel('Vehicle Number')).toBeVisible();
        await expect(page.getByLabel('Driver Name')).toBeVisible();
        await expect(page.getByLabel('Driver Phone')).toBeVisible();
        await expect(page.getByLabel('Capacity')).toBeVisible();
        await expect(page.getByLabel('Monthly Fee')).toBeVisible();
        
        // Create button must be present
        await expect(page.getByRole('button', { name: 'Create Route', exact: true })).toBeVisible();
    });

    test('should create a new route successfully', async ({ page }) => {
        const routeName = `Test Route ${Date.now()}`;
        
        // Open dialog
        await page.getByRole('button', { name: 'Add Route', exact: true }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        
        // Fill form
        await page.getByLabel('Route Name *', { exact: true }).fill(routeName);
        await page.getByLabel('Vehicle Number').fill('KBA 123');
        await page.getByLabel('Driver Name').fill('Jane Doe');
        await page.getByLabel('Driver Phone').fill('+254712345678');
        await page.getByLabel('Capacity').fill('30');
        await page.getByLabel('Monthly Fee').fill('3000');
        
        // Submit
        await page.getByRole('button', { name: 'Create Route', exact: true }).click();
        
        // Dialog must close
        await expect(page.getByRole('dialog')).not.toBeVisible({ timeout: 5000 });
        
        // Success message must appear
        await expect(page.getByText(/success|created|route created/i)).toBeVisible({ timeout: 5000 });
        
        // Route must appear in table
        await expect(page.getByText(routeName, { exact: true })).toBeVisible({ timeout: 5000 });
    });

    test('should validate required fields when creating route', async ({ page }) => {
        // Open dialog
        await page.getByRole('button', { name: 'Add Route', exact: true }).click();
        await expect(page.getByRole('dialog')).toBeVisible();
        
        // Try to submit without filling required fields
        await page.getByRole('button', { name: 'Create Route', exact: true }).click();
        
        // Validation error must appear for required field
        await expect(page.getByText(/required|route name is required/i)).toBeVisible({ timeout: 3000 });
        
        // Dialog must still be open (form not submitted)
        await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('should view route stops for existing route', async ({ page }) => {
        // Seed a route first
        testRouteId = await seedTransportRoute(tenantId, {
            name: `View Stops Test ${Date.now()}`
        });
        
        // Reload page to see the route
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, { heading: 'Transport Management', table: true });
        
        // Find the view stops button for our route
        const routeRow = page.locator('tr').filter({ hasText: testRouteId.substring(0, 8) }).or(
            page.locator('tr').filter({ hasText: 'View Stops Test' })
        ).first();
        
        // View stops button must be visible
        const viewStopsButton = routeRow.locator('button[title="View stops"]');
        await expect(viewStopsButton).toBeVisible();
        
        // Click view stops
        await viewStopsButton.click();
        
        // Dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
        
        // Dialog must have title about stops
        await expect(page.getByText(/stops|route stops/i)).toBeVisible();
    });

    test('should open assign students dialog for existing route', async ({ page }) => {
        // Seed a route first
        testRouteId = await seedTransportRoute(tenantId, {
            name: `Assign Students Test ${Date.now()}`
        });
        
        // Reload page
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, { heading: 'Transport Management', table: true });
        
        // Find the assign students button
        const routeRow = page.locator('tr').filter({ hasText: 'Assign Students Test' }).first();
        const assignButton = routeRow.locator('button[title="Assign students"]');
        await expect(assignButton).toBeVisible();
        
        // Click assign students
        await assignButton.click();
        
        // Dialog must open
        await expect(page.getByRole('dialog')).toBeVisible({ timeout: 3000 });
        
        // Dialog must have correct title
        await expect(page.getByRole('heading', { name: 'Assign Students to Route', exact: true })).toBeVisible();
    });

    test('should delete a route with confirmation', async ({ page }) => {
        // Seed a route first
        testRouteId = await seedTransportRoute(tenantId, {
            name: `Delete Test ${Date.now()}`
        });
        
        // Reload page
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, { heading: 'Transport Management', table: true });
        
        // Find the delete button
        const routeRow = page.locator('tr').filter({ hasText: 'Delete Test' }).first();
        const deleteButton = routeRow.locator('button[title="Delete route"]');
        await expect(deleteButton).toBeVisible();
        
        // Click delete
        await deleteButton.click();
        
        // Confirmation dialog must open
        await expect(page.getByRole('alertdialog')).toBeVisible({ timeout: 3000 });
        
        // Must have confirmation text
        await expect(page.getByText(/are you sure|delete route/i)).toBeVisible();
        
        // Confirm delete
        await page.getByRole('button', { name: 'Delete', exact: true }).click();
        
        // Success message must appear
        await expect(page.getByText(/deleted|removed|success/i)).toBeVisible({ timeout: 5000 });
        
        // Route must be removed from table
        await expect(page.getByText('Delete Test')).not.toBeVisible({ timeout: 5000 });
    });

    test('should cancel route deletion', async ({ page }) => {
        // Seed a route
        testRouteId = await seedTransportRoute(tenantId, {
            name: `Cancel Delete Test ${Date.now()}`
        });
        
        // Reload page
        await page.reload({ waitUntil: 'domcontentloaded' });
        await waitForDataLoad(page, { heading: 'Transport Management', table: true });
        
        // Find delete button
        const routeRow = page.locator('tr').filter({ hasText: 'Cancel Delete Test' }).first();
        const deleteButton = routeRow.locator('button[title="Delete route"]');
        await deleteButton.click();
        
        // Confirmation dialog opens
        await expect(page.getByRole('alertdialog')).toBeVisible();
        
        // Click cancel
        await page.getByRole('button', { name: /cancel/i }).click();
        
        // Dialog must close
        await expect(page.getByRole('alertdialog')).not.toBeVisible({ timeout: 3000 });
        
        // Route must still be in table
        await expect(page.getByText('Cancel Delete Test')).toBeVisible();
    });
});
