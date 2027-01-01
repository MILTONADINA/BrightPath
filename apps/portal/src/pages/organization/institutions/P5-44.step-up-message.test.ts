/**
 * P5-44: the shared transport asks for the second factor. A refusal that still
 * reaches a screen is a cancelled confirmation, and sends the person nowhere.
 */
import { describe, expect, it } from 'vitest';

import { classifyApiFailure, failureMessage } from '@/features/country-profiles/api-errors';
import { COPY } from '@/features/country-profiles/copy';
import { institutionErrorState, STEP_UP_MESSAGE } from './institutionErrors';

const refused = {
  response: { status: 403, data: { success: false, error: { code: 'SECURITY.STEP_UP.REQUIRED', message: 'x' } } },
};

describe('P5-44 step-up refusal on the set-up screens', () => {
  it('institution screens', () => {
    expect(institutionErrorState(refused)).toEqual({ kind: 'error', message: STEP_UP_MESSAGE });
  });

  it('sends nobody to another page', () => {
    expect(STEP_UP_MESSAGE).not.toMatch(/under Security|then try again/);
    expect(COPY.stepUp).not.toMatch(/under Security|then try again/);
  });

  it('country profile screens', () => {
    expect(failureMessage(classifyApiFailure(refused))).toBe(COPY.stepUp);
  });
});
