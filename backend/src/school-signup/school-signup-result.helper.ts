import { InternalServerErrorException } from '@nestjs/common';
import type { SignupResult } from './school-signup.ports';

const ID_KEYS = [
  'signupId',
  'tenantId',
  'rootOrganizationId',
  'organizationId',
  'schoolId',
  'grantId',
] as const;
const INSTANT_KEYS = ['trialStartsAt', 'trialEndsAt'] as const;
const KEYS: readonly string[] = [
  ...ID_KEYS,
  ...INSTANT_KEYS,
  'duplicateReviewRequired',
];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Version 1 of `school_signup_commits.result` (FR-008): the retained answer a
 * replayed sign-up returns. The typed columns of the same row stay the
 * authority; a stored document of any other shape is refused, never returned.
 */
export function requireSignupResult(value: unknown): SignupResult {
  const stored =
    typeof value === 'object' && value !== null
      ? (value as Partial<Record<string, unknown>>)
      : {};
  const valid =
    Object.keys(stored).length === KEYS.length &&
    Object.keys(stored).every((key) => KEYS.includes(key)) &&
    ID_KEYS.every((key) => UUID.test(String(stored[key]))) &&
    INSTANT_KEYS.every(
      (key) => !Number.isNaN(Date.parse(String(stored[key]))),
    ) &&
    typeof stored.duplicateReviewRequired === 'boolean';
  if (!valid) {
    throw new InternalServerErrorException('SCHOOL_SIGNUP_RESULT_INVALID');
  }
  return value as SignupResult;
}
