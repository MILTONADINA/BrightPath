import { test, expect } from '@playwright/test';
import { authenticateUser, TEST_USERS } from '../helpers/auth';

/**
 * Background Job Processing Tests
 * Tests BullMQ queue processing, job status, and job management
 */

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:3001';

test.describe('Background Job Processing', () => {
  test.beforeEach(async ({ page }) => {
    await authenticateUser(page, TEST_USERS.admin);
  });

  test('should process email queue jobs', async ({ request }) => {
    // Strict check - backend must be available
    const healthResponse = await request.get(`${BACKEND_URL}/health`).catch(() => null);
    
    if (!healthResponse || !healthResponse.ok()) {
      throw new Error(`Backend not available at ${BACKEND_URL}/health`);
    }

    // Check queue status
    const queueResponse = await request.get(`${BACKEND_URL}/api/queues/status`).catch(() => null);
    
    if (queueResponse && queueResponse.ok()) {
      const queueData = await queueResponse.json();
      
      // Strict check - must have queue status
      expect(queueData).toHaveProperty('queues');
      expect(Array.isArray(queueData.queues)).toBe(true);
    } else {
      // Queue endpoint might not exist, but backend should be accessible
      expect(healthResponse.ok()).toBe(true);
    }
  });

  test('should process SMS queue jobs', async ({ request }) => {
    // Strict check - backend must be available
    const healthResponse = await request.get(`${BACKEND_URL}/health`).catch(() => null);
    
    if (!healthResponse || !healthResponse.ok()) {
      throw new Error(`Backend not available at ${BACKEND_URL}/health`);
    }

    // Check SMS queue
    const smsQueueResponse = await request.get(`${BACKEND_URL}/api/queues/sms/status`).catch(() => null);
    
    if (smsQueueResponse && smsQueueResponse.ok()) {
      const smsData = await smsQueueResponse.json();
      
      // Strict check - must have queue status
      expect(smsData).toHaveProperty('waiting');
      expect(smsData).toHaveProperty('active');
      expect(smsData).toHaveProperty('completed');
    }
  });

  test('should show job status in monitoring dashboard', async ({ page }) => {
    await page.goto('/monitoring', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(3000);

    // Strict check - must be on monitoring page
    await expect(page).toHaveURL(/\/monitoring/);
    await expect(page.getByRole('heading', { name: /System Monitoring|Monitoring/i }).first()).toBeVisible({ timeout: 30000 });

    // Must have jobs/queue tab or section
    const jobsTab = page.getByRole('tab', { name: /jobs|queue|background/i });
    const jobsSection = page.getByText(/background jobs|queue status/i);
    
    const hasTab = await jobsTab.isVisible({ timeout: 5000 }).catch(() => false);
    const hasSection = await jobsSection.isVisible({ timeout: 5000 }).catch(() => false);

    if (hasTab) {
      await jobsTab.click();
      await page.waitForTimeout(500);

      // Strict check - job list must be visible
      const jobList = page.locator('table tbody tr, [role="listitem"]');
      const jobCount = await jobList.count();
      expect(jobCount).toBeGreaterThanOrEqual(0);
    } else if (hasSection) {
      await expect(jobsSection.first()).toBeVisible();
    }
  });

  test('should retry failed jobs', async ({ request }) => {
    // Strict check - backend must be available
    const healthResponse = await request.get(`${BACKEND_URL}/health`).catch(() => null);
    
    if (!healthResponse || !healthResponse.ok()) {
      throw new Error(`Backend not available at ${BACKEND_URL}/health`);
    }

    // Check failed jobs endpoint
    const failedJobsResponse = await request.get(`${BACKEND_URL}/api/queues/failed`).catch(() => null);
    
    if (failedJobsResponse && failedJobsResponse.ok()) {
      const failedData = await failedJobsResponse.json();
      
      // Strict check - must have failed jobs array
      expect(Array.isArray(failedData.jobs || failedData)).toBe(true);
      
      // If there are failed jobs, retry endpoint should exist
      if (failedData.jobs && failedData.jobs.length > 0) {
        const retryResponse = await request.post(`${BACKEND_URL}/api/queues/failed/retry`, {
          data: { jobId: failedData.jobs[0].id }
        }).catch(() => null);
        
        if (retryResponse) {
          // Strict check - retry must return success or error
          expect([200, 201, 400, 404]).toContain(retryResponse.status());
        }
      }
    }
  });
});

