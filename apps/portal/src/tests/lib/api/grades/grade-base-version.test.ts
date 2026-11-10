import { describe, it, expect } from 'vitest';
import { AxiosError } from 'axios';
import {
  isStaleGradeBaseVersion,
  STALE_GRADE_BASE_VERSION_CODE,
} from '@/lib/api/grades/grade-base-version';

// BP-GRADE-DRAFT-001: a grade write refused as stale is recognised whether the
// backend envelope is flat ({ code }) or nested ({ error: { code } }), and nothing
// else is mistaken for it.

function httpError(status: number, data: unknown): AxiosError {
  return new AxiosError('request failed', 'ERR_BAD_REQUEST', undefined, undefined, {
    status,
    statusText: String(status),
    headers: {},
    config: {} as never,
    data,
  } as never);
}

describe('isStaleGradeBaseVersion', () => {
  it('uses the backend stale-base code', () => {
    expect(STALE_GRADE_BASE_VERSION_CODE).toBe('GRADE.STALE_BASE_VERSION');
  });

  it('recognises a 409 with the flat envelope', () => {
    expect(
      isStaleGradeBaseVersion(httpError(409, { code: 'GRADE.STALE_BASE_VERSION' })),
    ).toBe(true);
  });

  it('recognises a 409 with the nested { error: { code } } envelope', () => {
    expect(
      isStaleGradeBaseVersion(httpError(409, { error: { code: 'GRADE.STALE_BASE_VERSION' } })),
    ).toBe(true);
  });

  it('does not treat a 409 with a different code as stale', () => {
    expect(
      isStaleGradeBaseVersion(httpError(409, { code: 'GRADE.SUBMISSION_ALREADY_SUBMITTED' })),
    ).toBe(false);
  });

  it('does not treat the stale code on a non-409 status as stale', () => {
    expect(
      isStaleGradeBaseVersion(httpError(400, { code: 'GRADE.STALE_BASE_VERSION' })),
    ).toBe(false);
  });

  it('does not treat a plain Error or a response without a body as stale', () => {
    expect(isStaleGradeBaseVersion(new Error('GRADE.STALE_BASE_VERSION'))).toBe(false);
    expect(isStaleGradeBaseVersion(httpError(409, undefined))).toBe(false);
    expect(isStaleGradeBaseVersion(null)).toBe(false);
  });
});
