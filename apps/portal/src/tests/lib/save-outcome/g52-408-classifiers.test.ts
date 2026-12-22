/**
 * G5.2 / INV-VERIFY-191: a 408 after a write is a request timeout, so the
 * outcome is as uncertain as after a 5xx or no answer. Each save classifier
 * below once treated a 408 as a definite failure and released the intent.
 */
import { describe, expect, it } from 'vitest';
import { classifyTimetableFailure } from '@/hooks/useTimetablePublication/errors';
import { classifyFinanceAdjustmentsError } from '@/lib/api/financial/finance-adjustments/errors';
import { toTransferFailure } from '@/lib/api/learner-membership/transfers';
import { classifyProgressionError, isOutcomeUnknown } from '@/pages/learner-membership/progression-errors';

const answered = (status: number, data: unknown = {}) =>
  Object.assign(new Error('answered'), { response: { status, data, headers: {} } });
const coded = (status: number, code: string) => answered(status, { error: { code, message: 'x' } });

describe('a 408 after a save is an unknown outcome, a coded 4xx stays definite', () => {
  it.each([
    ['a bare 408', answered(408)],
    ['a coded 408', coded(408, 'REQUEST_TIMEOUT')],
    ['a 503', answered(503)],
  ])('progression: %s after a mutation is unknown_outcome', (_label, error) => {
    expect(isOutcomeUnknown(classifyProgressionError(error, { mutation: true }))).toBe(true);
  });

  it('progression: a coded 409 after a mutation is definite', () => {
    expect(isOutcomeUnknown(classifyProgressionError(coded(409, 'LEARNER.PROGRESSION.CONFLICT'), { mutation: true }))).toBe(false);
  });

  it.each([
    ['a bare 408', answered(408)],
    ['a coded 408', coded(408, 'REQUEST_TIMEOUT')],
    ['a 502', answered(502, '<html>')],
  ])('transfers: %s is ambiguous (retry-safe)', (_label, error) => {
    expect(toTransferFailure(error).ambiguous).toBe(true);
  });

  it('transfers: a coded 409 refusal is not ambiguous', () => {
    expect(toTransferFailure(coded(409, 'LEARNER.TRANSFER.CONFLICT')).ambiguous).toBe(false);
  });

  it.each([
    ['a bare 408', answered(408)],
    ['a coded 408', coded(408, 'REQUEST_TIMEOUT')],
    ['a 500', answered(500)],
  ])('timetable publication: %s is ambiguous', (_label, error) => {
    expect(classifyTimetableFailure(error).kind).toBe('ambiguous');
  });

  it('timetable publication: a coded 422 is a refusal', () => {
    expect(classifyTimetableFailure(coded(422, 'TIMETABLE.VALIDATION.FAILED')).kind).toBe('refused');
  });

  it.each([
    ['a bare 408', answered(408)],
    ['a coded 408', coded(408, 'REQUEST_TIMEOUT')],
    ['a 504', answered(504)],
  ])('finance adjustments: %s to a mutation is indeterminate', (_label, error) => {
    expect(classifyFinanceAdjustmentsError(error, { effectful: true }).kind).toBe('indeterminate');
  });

  it('finance adjustments: a coded 409 to a mutation is not indeterminate', () => {
    expect(classifyFinanceAdjustmentsError(coded(409, 'FINANCE.ADJUSTMENT.CONFLICT'), { effectful: true }).kind).not.toBe('indeterminate');
  });
});
