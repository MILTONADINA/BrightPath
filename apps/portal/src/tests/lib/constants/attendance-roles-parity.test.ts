/**
 * INV-TENANCY-020: the portal's school-wide attendance gate mirrors the backend
 * list. The backend is authoritative; this test fails the moment the two drift,
 * so the portal can never offer (or hide) school-wide figures for a role the
 * backend treats differently.
 */
import { describe, expect, it } from 'vitest';
import { SCHOOL_WIDE_ATTENDANCE_ROLES } from '@/lib/constants/attendance';
import { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } from '../../../../../../backend/src/attendance/attendance-access';

describe('school-wide attendance roles parity', () => {
  it('portal SCHOOL_WIDE_ATTENDANCE_ROLES equals backend ATTENDANCE_SCHOOL_WIDE_READ_ROLES', () => {
    expect([...SCHOOL_WIDE_ATTENDANCE_ROLES].sort()).toEqual([...ATTENDANCE_SCHOOL_WIDE_READ_ROLES].sort());
  });
});
