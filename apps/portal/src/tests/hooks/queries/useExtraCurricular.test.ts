import { describe, it, expect, vi } from 'vitest';

vi.mock('@/lib/api/activities', () => ({
  fetchActivities: vi.fn().mockResolvedValue([]),
  fetchActivityById: vi.fn().mockResolvedValue({}),
  createActivity: vi.fn().mockResolvedValue({}),
  updateActivity: vi.fn().mockResolvedValue({}),
  deleteActivity: vi.fn().mockResolvedValue(undefined),
  enrollStudent: vi.fn().mockResolvedValue({}),
  unenrollStudent: vi.fn().mockResolvedValue(undefined),
  fetchActivityParticipants: vi.fn().mockResolvedValue([]),
  getStudentActivities: vi.fn().mockResolvedValue([]),
  createActivitySession: vi.fn().mockResolvedValue({}),
  fetchActivitySessions: vi.fn().mockResolvedValue([]),
  updateActivitySession: vi.fn().mockResolvedValue({}),
  cancelActivitySession: vi.fn().mockResolvedValue({}),
  recordSessionAttendance: vi.fn().mockResolvedValue({}),
  fetchHouses: vi.fn().mockResolvedValue([]),
  createHouse: vi.fn().mockResolvedValue({}),
  updateHouse: vi.fn().mockResolvedValue({}),
  assignStudentToHouse: vi.fn().mockResolvedValue({}),
  awardHousePoints: vi.fn().mockResolvedValue({}),
  deductHousePoints: vi.fn().mockResolvedValue({}),
  getActivityStats: vi.fn().mockResolvedValue({}),
}));
vi.mock('@/contexts/AuthContext', () => ({ useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, user: { id: 'u1' } }) }));
vi.mock('@/lib/authorization/checkPermissions', () => ({ requirePermission: vi.fn().mockResolvedValue(true) }));
vi.mock('@/lib/audit/auditLogger', () => ({ logAuditEvent: vi.fn().mockResolvedValue(undefined) }));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));
vi.mock('@/lib/production-logger', () => ({ prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn() } }));

import * as extraCurricular from '@/hooks/queries/useExtraCurricular';
import * as activities from '@/hooks/queries/useActivities';

describe('useExtraCurricular re-exports', () => {
  it('re-exports useActivities exports', () => {
    expect(typeof extraCurricular).toBe('object');
  });
  it('useActivities is accessible via useExtraCurricular', () => {
    expect(extraCurricular.useActivities).toBe(activities.useActivities);
  });
  it('useActivity is accessible via useExtraCurricular', () => {
    expect(extraCurricular.useActivity).toBe(activities.useActivity);
  });
  it('useActivityStats is accessible via useExtraCurricular', () => {
    expect(extraCurricular.useActivityStats).toBe(activities.useActivityStats);
  });
});
