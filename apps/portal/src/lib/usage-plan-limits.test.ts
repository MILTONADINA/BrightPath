import { describe, expect, it } from 'vitest';
import { resolveUsagePlanLimit, usagePlanPercentage } from './usage-plan-limits';

describe('resolveUsagePlanLimit', () => {
  it('returns a positive numeric limit, accepting numeric strings persisted by the plan row', () => {
    expect(resolveUsagePlanLimit(250)).toBe(250);
    expect(resolveUsagePlanLimit('25')).toBe(25);
  });

  it('never manufactures a quota ceiling for missing, zero, negative or non-numeric values', () => {
    expect(resolveUsagePlanLimit(null)).toBeNull();
    expect(resolveUsagePlanLimit(undefined)).toBeNull();
    expect(resolveUsagePlanLimit(0)).toBeNull();
    expect(resolveUsagePlanLimit(-3)).toBeNull();
    expect(resolveUsagePlanLimit('unlimited')).toBeNull();
    expect(resolveUsagePlanLimit({ value: 10 })).toBeNull();
  });
});

describe('usagePlanPercentage', () => {
  it('computes the used share of the limit and caps the display at 100 when over quota', () => {
    expect(usagePlanPercentage(25, 100)).toBe(25);
    expect(usagePlanPercentage(150, 100)).toBe(100);
    expect(usagePlanPercentage(100, 100)).toBe(100);
  });
});
