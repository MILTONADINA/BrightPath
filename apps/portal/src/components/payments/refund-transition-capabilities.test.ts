import { describe, it, expect } from 'vitest';
import { canRunRefundTransition } from './refund-transition-capabilities';

const holding = (...roles: string[]) => (role: string) => roles.includes(role);

describe('canRunRefundTransition', () => {
  it('lets only admin or principal approve and reject a refund', () => {
    expect(canRunRefundTransition('approve', holding('admin'))).toBe(true);
    expect(canRunRefundTransition('reject', holding('principal'))).toBe(true);
    expect(canRunRefundTransition('approve', holding('finance'))).toBe(false);
    expect(canRunRefundTransition('reject', holding('teacher'))).toBe(false);
  });

  it('lets only admin or finance confirm an applied refund', () => {
    expect(canRunRefundTransition('confirm', holding('finance'))).toBe(true);
    expect(canRunRefundTransition('confirm', holding('admin'))).toBe(true);
    expect(canRunRefundTransition('confirm', holding('principal'))).toBe(false);
    expect(canRunRefundTransition('confirm', holding())).toBe(false);
  });
});
