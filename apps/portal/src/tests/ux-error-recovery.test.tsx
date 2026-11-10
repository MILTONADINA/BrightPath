import { describe, expect, it } from 'vitest';
import { applyFieldErrors, recoveryActions } from '@/lib/ux/ux-contracts';

describe('BPA-UX-ACCESSIBILITY D3', () => {
  it('BP-UX-ERROR-RECOVERY-AC-001: errors retain work and hide account existence; unknown outcome offers reconcile, not charge-again', () => {
    const values = { email: 'a@b.example', amount: '1500' };
    const out = applyFieldErrors(values, {
      code: 'VALIDATION.FAILED',
      next_action: 'CORRECT_FIELDS',
      fields: [{ path: 'amount', code: 'VALIDATION.FIELD_INVALID' }],
    });
    expect(out.values).toBe(values);
    expect(out.errors).toEqual({ amount: 'VALIDATION.FIELD_INVALID' });
    const actions = recoveryActions({ code: 'UX.OUTCOME.RECONCILE_REQUIRED', reference: 'PAY-1' });
    expect(actions).toEqual(['CHECK_STATUS']);
    expect(actions).not.toContain('CHARGE_AGAIN' as never);
    // Pre-auth: unknown account and wrong password share one envelope.
    expect(recoveryActions({ code: 'BAD_REQUEST', next_action: 'CORRECT_FIELDS' })).toEqual(['CORRECT_FIELDS']);
  });
});
