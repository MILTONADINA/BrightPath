import { beforeEach, describe, expect, it, vi } from 'vitest';

const get = vi.fn();
const post = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: {
    get: (...args: unknown[]) => get(...args),
    post: (...args: unknown[]) => post(...args),
  },
}));
vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: { auth: { getUser: vi.fn() } },
}));

import {
  cancelBulkImportJob,
  createBulkImportJob,
  getBulkImportJob,
  getBulkImportOrganizations,
  retryBulkImportJob,
  validateBulkImport,
} from '@/lib/api/imports';

const organizationId = '11111111-1111-4111-8111-111111111111';
const rows = [{ full_name: 'Amina Yusuf', admission_number: 'STU001' }];

describe('bulk import — portal → canonical backend contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    get.mockResolvedValue({ data: {} });
    post.mockResolvedValue({ data: { id: 'job-1', status: 'pending' } });
  });

  it('validates through NestJS with the exact organization and mapped rows', async () => {
    await validateBulkImport({ entityType: 'students', rows, organizationId });
    expect(post).toHaveBeenCalledWith('/import/bulk/validate', {
      entityType: 'students', rows, organizationId,
    });
  });

  it('enqueues one durable intent with its replay key and mapping', async () => {
    await createBulkImportJob({
      entityType: 'students', rows, organizationId,
      idempotencyKey: 'sha256-of-the-uploaded-file',
      mapping: { full_name: 'Full Name' },
      fileName: 'students.csv',
    });
    expect(post).toHaveBeenCalledWith('/import/bulk/jobs', expect.objectContaining({
      idempotencyKey: 'sha256-of-the-uploaded-file',
      organizationId,
      mapping: { full_name: 'Full Name' },
    }));
  });

  it('polls, cancels, and retries only through owned NestJS job routes', async () => {
    await getBulkImportJob('job-1');
    await cancelBulkImportJob('job-1');
    await retryBulkImportJob('job-1');
    expect(get).toHaveBeenCalledWith('/import/bulk/jobs/job-1');
    expect(post).toHaveBeenCalledWith('/import/bulk/jobs/job-1/cancel');
    expect(post).toHaveBeenCalledWith('/import/bulk/jobs/job-1/retry');
  });

  it('loads same-role-row organization options through NestJS', async () => {
    await getBulkImportOrganizations();
    expect(get).toHaveBeenCalledWith('/import/bulk/organizations');
  });
});
