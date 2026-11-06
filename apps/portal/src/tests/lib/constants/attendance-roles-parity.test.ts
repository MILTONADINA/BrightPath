/**
 * INV-TENANCY-020: the portal's school-wide attendance gate mirrors the backend
 * list. The backend is authoritative; this test fails the moment the two drift,
 * so the portal can never offer (or hide) school-wide figures for a role the
 * backend treats differently.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { APP_ROLES } from '@brightpath/shared/roles';
import { SCHOOL_WIDE_ATTENDANCE_ROLES } from '@/lib/constants/attendance';

const BACKEND_ACCESS = resolve(__dirname, '../../../../../../backend/src/attendance/attendance-access.ts');

function backendSchoolWideRoles(source: string): string[] {
  const block = source.match(/export const ATTENDANCE_SCHOOL_WIDE_READ_ROLES: AppRole\[\] = \[([^\]]*)\]/);
  if (!block) throw new Error('ATTENDANCE_SCHOOL_WIDE_READ_ROLES not found in backend attendance-access.ts');
  const keys = [...block[1].matchAll(/APP_ROLES\.([A-Z_]+)/g)].map((m) => m[1]);
  if (keys.length === 0) throw new Error('backend list parsed as empty');
  return keys.map((key) => {
    const value = (APP_ROLES as Record<string, string>)[key];
    if (!value) throw new Error(`APP_ROLES.${key} is unknown to @brightpath/shared/roles`);
    return value;
  });
}

describe('school-wide attendance roles parity', () => {
  it('portal SCHOOL_WIDE_ATTENDANCE_ROLES equals backend ATTENDANCE_SCHOOL_WIDE_READ_ROLES', () => {
    const backend = backendSchoolWideRoles(readFileSync(BACKEND_ACCESS, 'utf8'));
    expect([...SCHOOL_WIDE_ATTENDANCE_ROLES].sort()).toEqual([...backend].sort());
  });
});
