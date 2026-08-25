import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockGet = vi.fn();

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: (...args: unknown[]) => mockGet(...args) },
}));

import { fetchTenantUsersWithRoles } from '@/lib/api/admin/dashboard';
import { fetchAssessmentsWithRelations } from '@/lib/api/grades/assessments';
import { fetchPlanTemplates } from '@/lib/api/owner/billing-and-plans';
import { principalPortalService } from '@/lib/api/principal-portal/dashboard';
import { fetchAllNumberedRows } from '@/lib/api/scheduling/numbered-pages';
import { fetchUserSessions } from '@/lib/api/sessions/core';
import { fetchGradeRoster } from '@/lib/api/teacher/grade-roster-pagination';
import { fetchAllUniversityPages } from '@/lib/api/university/page-loader';

const oversizedRows = Array.from({ length: 10_001 }, (_, index) => ({
  id: `row-${index}`,
}));

describe('portal exhaustive-read materialization ceilings', () => {
  beforeEach(() => mockGet.mockReset());

  it('fails closed for the tenant user directory', async () => {
    mockGet.mockResolvedValue({
      data: {
        items: oversizedRows,
        pageInfo: { hasMore: false, nextCursor: null, total: oversizedRows.length },
      },
    });

    await expect(fetchTenantUsersWithRoles('tenant-1')).rejects.toThrow(
      'Tenant user directory has more than 10000 matching rows',
    );
  });

  it('fails closed for the assessment catalogue', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: oversizedRows,
        meta: { hasMore: false, page: 1, limit: 100, total: oversizedRows.length },
      },
    });

    await expect(fetchAssessmentsWithRelations()).rejects.toThrow(
      'Assessment catalogue has more than 10000 matching rows',
    );
  });

  it('fails closed for the plan template catalogue', async () => {
    mockGet.mockResolvedValue({
      data: {
        items: oversizedRows,
        hasMore: false,
        nextCursor: null,
        total: oversizedRows.length,
      },
    });

    await expect(fetchPlanTemplates()).rejects.toThrow(
      'Plan template catalogue has more than 10000 matching rows',
    );
  });

  it('fails closed for a term assessment release list', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: oversizedRows,
        meta: { hasMore: false, page: 1, limit: 100, total: oversizedRows.length },
      },
    });

    await expect(
      principalPortalService.getTermAssessmentsForRelease('tenant-1', 'term-1'),
    ).rejects.toThrow('Term assessment release list has more than 10000 matching rows');
  });

  it('fails closed for scheduling numbered pages', async () => {
    mockGet.mockResolvedValue({
      data: {
        data: oversizedRows,
        meta: { hasMore: false, page: 1, limit: 100, total: oversizedRows.length },
      },
    });

    await expect(fetchAllNumberedRows('/schedule/items')).rejects.toThrow(
      'Paginated /schedule/items has more than 10000 matching rows',
    );
  });

  it('fails closed for the session inventory', async () => {
    mockGet.mockResolvedValue({
      data: {
        items: oversizedRows,
        pageInfo: { hasMore: false, nextCursor: null },
      },
    });

    await expect(fetchUserSessions('user-1')).rejects.toThrow(
      'Session inventory has more than 10000 matching rows',
    );
  });

  it('fails closed for an assessment grade roster', async () => {
    mockGet.mockResolvedValue({
      data: { students: oversizedRows, hasMore: false, nextCursor: null },
    });

    await expect(
      fetchGradeRoster('tenant-1', 'assessment-1', 'class-1', 'subject-1'),
    ).rejects.toThrow('Assessment grade roster has more than 10000 matching rows');
  });

  it('fails closed for university catalogue pages', async () => {
    mockGet.mockResolvedValue({
      data: {
        items: oversizedRows,
        pageInfo: { hasMore: false, nextCursor: null, total: oversizedRows.length },
      },
    });

    await expect(fetchAllUniversityPages('/university/items')).rejects.toThrow(
      'University list /university/items has more than 10000 matching rows',
    );
  });
});
