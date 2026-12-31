import { BadRequestException } from '@nestjs/common';
import { INSTITUTION_TYPES } from '../organization/organization-institutions-taxonomy.constants';
import type { SchoolSignupInput } from './school-signup.ports';

const FIELDS = [
  'name',
  'country_code',
  'institution_type',
  'topology',
  'expected_student_count',
];
export function assertSchoolSignupInput(
  input: SchoolSignupInput,
  idempotencyKey: string,
): void {
  if (
    !input ||
    typeof input !== 'object' ||
    Object.keys(input).some((field) => !FIELDS.includes(field)) ||
    typeof input.name !== 'string' ||
    input.name.trim().length < 2 ||
    input.name.length > 255 ||
    [...input.name].some((character) => character.charCodeAt(0) < 32) ||
    typeof input.country_code !== 'string' ||
    !/^[A-Z]{2}$/.test(input.country_code) ||
    !INSTITUTION_TYPES.includes(input.institution_type) ||
    !['standalone', 'group'].includes(input.topology) ||
    !Number.isSafeInteger(input.expected_student_count) ||
    input.expected_student_count < 0 ||
    input.expected_student_count > 2147483647 ||
    typeof idempotencyKey !== 'string' ||
    !/^[\x21-\x7e]{1,128}$/.test(idempotencyKey)
  ) {
    throw new BadRequestException('SCHOOL_SIGNUP_INPUT_INVALID');
  }
}
/** Normalisation is for review flags only, never authority or automatic merging. */
export function normalizeSchoolName(name: string): string {
  return name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
}
