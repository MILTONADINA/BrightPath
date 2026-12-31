/** Feature 58: a second-factor refusal tells the person what to do next. */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MutationOutcome } from '../AftercareStates';

describe('second-factor refusal on an asset journey act', () => {
  it.each(['SECURITY.STEP_UP.REQUIRED', 'MFA_REQUIRED'])('explains %s', (code) => {
    render(
      <MutationOutcome
        error={{ response: { status: 403, data: { error: { code, message: 'x' } } } }}
      />
    );
    expect(screen.getByRole('alert')).toHaveTextContent('This action needs a second factor.');
  });
});
