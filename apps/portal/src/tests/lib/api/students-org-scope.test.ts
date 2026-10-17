/**
 * INV-TENANCY-003 regression guard — a school-scoped LABEL must be a
 * school-scoped FIGURE, and a scope argument a client function accepts must be
 * transmitted to the server or removed from the signature.
 *
 * Two student reads accepted an organization/school id and dropped it:
 *
 *   getStudentStats(organizationId)  -> GET /students/stats  (counts by
 *     tenant_id alone; the id never left the browser)
 *   fetchStudentsForExport(schoolId) -> GET /export/students/json with
 *     `params: { tenantId: schoolId }` — a school uuid sent under the name
 *     `tenantId` to an endpoint that binds NO query parameter, so school A's
 *     "export" contained every student in the tenant, school B's included.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/api/backendApi', () => ({
  backendApi: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

import { backendApi } from '@/lib/api/backendApi';
import {
  getStudentStats,
  fetchStudentsForExport,
  fetchStaffForExport,
  OrganizationScopeUnsupportedError,
} from '@/lib/api/students';

const mockGet = vi.mocked(backendApi.get);
const ORG = '33333333-3333-3333-3333-333333333333';

describe('student reads — INV-TENANCY-003', () => {
  beforeEach(() => vi.clearAllMocks());

  describe('getStudentStats', () => {
    it('transmits the organization scope it accepts', async () => {
      mockGet.mockResolvedValue({
        data: { total: 12, organization_id: ORG },
      } as never);

      const stats = await getStudentStats(ORG);

      expect(mockGet).toHaveBeenCalledWith('/students/stats', {
        params: { organization_id: ORG },
      });
      expect(stats.total).toBe(12);
    });

    it('refuses a tenant-wide total when the server did not confirm the scope', async () => {
      // What /students/stats returns today: a tenant-wide count, with no
      // organization_id, for a request that named one school.
      mockGet.mockResolvedValue({ data: { total: 900 } } as never);

      await expect(getStudentStats(ORG)).rejects.toBeInstanceOf(
        OrganizationScopeUnsupportedError,
      );
    });

    it('rejects a scope the server answered with a DIFFERENT organization', async () => {
      mockGet.mockResolvedValue({
        data: { total: 900, organization_id: 'some-other-school' },
      } as never);

      await expect(getStudentStats(ORG)).rejects.toBeInstanceOf(
        OrganizationScopeUnsupportedError,
      );
    });

    it('leaves the unscoped tenant-wide call untouched', async () => {
      mockGet.mockResolvedValue({ data: { total: 900 } } as never);

      await expect(getStudentStats()).resolves.toEqual({ total: 900 });
      expect(mockGet).toHaveBeenCalledWith('/students/stats');
    });

    it('treats a blank id as no scope, not as a school called ""', async () => {
      mockGet.mockResolvedValue({ data: { total: 900 } } as never);

      await expect(getStudentStats('   ')).resolves.toEqual({ total: 900 });
      expect(mockGet).toHaveBeenCalledWith('/students/stats');
    });
  });

  describe('CSV exports', () => {
    it('never sends a school uuid as tenantId', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 's1' }] } as never);

      await fetchStudentsForExport();

      expect(mockGet).toHaveBeenCalledWith('/export/students/json');
      const [, config] = mockGet.mock.calls[0];
      expect(config).toBeUndefined();
    });

    it('refuses a school-scoped student export instead of dumping the tenant', async () => {
      await expect(fetchStudentsForExport(ORG)).rejects.toBeInstanceOf(
        OrganizationScopeUnsupportedError,
      );
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('refuses a school-scoped staff export instead of dumping the tenant', async () => {
      await expect(fetchStaffForExport(ORG)).rejects.toBeInstanceOf(
        OrganizationScopeUnsupportedError,
      );
      expect(mockGet).not.toHaveBeenCalled();
    });

    it('still serves the honest tenant-wide export when no scope is asked for', async () => {
      mockGet.mockResolvedValue({ data: [{ id: 'st1' }] } as never);

      await expect(fetchStaffForExport('')).resolves.toEqual([{ id: 'st1' }]);
      expect(mockGet).toHaveBeenCalledWith('/export/staff/json');
    });
  });
});

it('preserves all backend student status counters', async () => {
  const counters = { total: 23, active: 17, suspended: 3, newThisMonth: 5, inactive: 3 };
  mockGet.mockResolvedValue({ data: counters });
  const stats = await getStudentStats();
  expect(stats).toEqual(counters);
  expect(stats.active).toBe(17);
  expect(stats.suspended).toBe(3);
  expect(stats.newThisMonth).toBe(5);
});
