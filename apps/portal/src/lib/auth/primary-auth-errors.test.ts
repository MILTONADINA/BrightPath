import { describe, expect, it } from 'vitest';
import { GENERIC_LOGIN_FAILURE } from './primary-auth-errors';

describe('GENERIC_LOGIN_FAILURE', () => {
  it('is one fixed message that never distinguishes an unknown account from a wrong password', () => {
    expect(GENERIC_LOGIN_FAILURE).toBe('Invalid email or password');
    expect(GENERIC_LOGIN_FAILURE).not.toMatch(/not found|no account|locked|disabled/i);
  });
});
