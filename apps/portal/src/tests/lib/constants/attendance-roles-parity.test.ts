/**
 * INV-TENANCY-020: the portal's school-wide attendance gate mirrors the backend
 * list. The backend is authoritative; this test fails the moment the two drift,
 * so the portal can never offer (or hide) school-wide figures for a role the
 * backend treats differently.
 */
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';
import { SCHOOL_WIDE_ATTENDANCE_ROLES } from '@/lib/constants/attendance';

// backend/ is outside tsconfig.app.json. A static import pulls backend source
// into the portal compile and fails the typecheck ratchet with TS6307, so the
// authoritative list is loaded by computed path and compared at runtime.
// Resolved from apps/portal (process.cwd()): under jsdom import.meta.url is http:.
const ATTENDANCE_ACCESS_MODULE = pathToFileURL(
  path.join(process.cwd(), '../../backend/src/attendance/attendance-access.ts'),
).href;
const { ATTENDANCE_SCHOOL_WIDE_READ_ROLES } = (await import(/* @vite-ignore */ ATTENDANCE_ACCESS_MODULE)) as {
  ATTENDANCE_SCHOOL_WIDE_READ_ROLES: readonly string[];
};

describe('school-wide attendance roles parity', () => {
  it('portal SCHOOL_WIDE_ATTENDANCE_ROLES equals backend ATTENDANCE_SCHOOL_WIDE_READ_ROLES', () => {
    expect([...SCHOOL_WIDE_ATTENDANCE_ROLES].sort()).toEqual([...ATTENDANCE_SCHOOL_WIDE_READ_ROLES].sort());
  });
});
