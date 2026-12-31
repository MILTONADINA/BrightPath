/** P5-44: a second-factor refusal, in the server's envelope, says what to do. */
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

  it('country profile screens', () => {
    expect(failureMessage(classifyApiFailure(refused))).toBe(COPY.stepUp);
  });
});
