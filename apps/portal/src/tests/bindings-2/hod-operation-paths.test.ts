/**
 * The department analytics reads take their routes from the generated operations,
 * not from strings written in the portal.
 */
import { describe, expect, it, vi } from 'vitest';
import {
  fetchDepartmentAssessmentCoverage, fetchDepartmentCoursesList, fetchDepartmentForHOD,
} from '@/lib/api/hod';

const get = vi.hoisted(() => vi.fn(() => Promise.resolve({ data: null })));

vi.mock('@/lib/api/backendApi', () => ({ backendApi: { get, post: vi.fn() } }));
vi.mock('@brightpath/shared/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@brightpath/shared/api')>();
  return {
    ...actual,
    API_OPERATIONS: {
      ...actual.API_OPERATIONS,
      HodController_findMyDepartment: { method: 'GET', path: '/api/v1/generated/department' },
      HodAnalyticsController_coverage: { method: 'GET', path: '/api/v1/generated/{id}/coverage' },
      HodAnalyticsController_coursesList: { method: 'GET', path: '/api/v1/generated/{id}/courses' },
    },
  };
});

describe('department analytics reads', () => {
  it('request the generated operation paths', async () => {
    await fetchDepartmentForHOD();
    await fetchDepartmentAssessmentCoverage('d-1');
    await fetchDepartmentCoursesList('d-1');
    expect(get.mock.calls).toEqual([
      ['/generated/department'], ['/generated/d-1/coverage'], ['/generated/d-1/courses'],
    ]);
  });
});
