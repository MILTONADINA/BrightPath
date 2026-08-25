import { describe, expect, it } from 'vitest';
import { selectHighestAuthorityRole } from '@brightpath/shared/roles';
import {
  getCombinedPermissions,
  getRolePermissions,
  hasPermission,
} from '@/lib/permissions';
import { envSchema } from '@/lib/env';
import { strongPasswordSchema } from '@/lib/auth/password-schema';
import { computeFullName, studentSchema } from '@/lib/validations/student';
import { sanitizeSearchQuery, validateEmail } from '@/lib/input-sanitization';

describe('cross-feature regression contracts', () => {
  it('keeps principal student-read permission', () => {
    expect(hasPermission('principal', 'view_students')).toBe(true);
  });

  it('does not grant student management to a student account', () => {
    expect(hasPermission('student', 'manage_students')).toBe(false);
  });

  it('deduplicates permissions combined across roles', () => {
    const combined = getCombinedPermissions(['teacher', 'teacher']);
    expect(combined).toHaveLength(new Set(combined).size);
  });

  it('returns no permissions for an unknown role', () => {
    expect(getRolePermissions('unknown-role')).toEqual([]);
  });

  it('chooses owner over teacher for presentation', () => {
    expect(selectHighestAuthorityRole(['teacher', 'owner'])).toBe('owner');
  });

  it('enforces the shared strong-password contract', () => {
    expect(strongPasswordSchema.safeParse('BrightPath1!').success).toBe(true);
  });

  it('keeps student names assembled by the product helper', () => {
    expect(computeFullName({ first_name: 'Amina', middle_name: 'Njeri', last_name: 'Kamau' }))
      .toBe('Amina Njeri Kamau');
  });

  it('rejects an invalid student shape through the product schema', () => {
    expect(studentSchema.safeParse({ first_name: '' }).success).toBe(false);
  });

  it('keeps environment, email, and search inputs behind product validators', () => {
    const env = envSchema.safeParse({
      VITE_SUPABASE_URL: 'https://abcdefgh.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abcdef',
      VITE_SUPABASE_PROJECT_ID: 'abcdefgh',
      MODE: 'test',
      DEV: false,
      PROD: false,
    });
    expect(env.success).toBe(true);
    expect(validateEmail('amina@example.com').valid).toBe(true);
    expect(sanitizeSearchQuery('100%')).toBe('100\\%');
  });
});
