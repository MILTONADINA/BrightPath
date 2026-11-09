import { describe, expect, it } from 'vitest';
import { GROUP_PLANS } from './plan-matrix-group';

describe('GROUP_PLANS', () => {
  it('each plan is keyed by its own code and typed as a group plan', () => {
    for (const [key, plan] of Object.entries(GROUP_PLANS)) {
      expect(plan?.code).toBe(key);
      expect(plan?.type).toBe('group');
    }
  });

  it('higher tiers include every feature of the tier below (core ⊆ standard ⊆ enterprise)', () => {
    const core = new Set(GROUP_PLANS['group-core']!.features);
    const standard = new Set(GROUP_PLANS['group-standard']!.features);
    const enterprise = new Set(GROUP_PLANS['group-enterprise']!.features);
    for (const feature of core) expect(standard.has(feature)).toBe(true);
    for (const feature of standard) expect(enterprise.has(feature)).toBe(true);
    expect(enterprise.size).toBeGreaterThan(standard.size);
  });

  it('caps school counts and pooled student limits increasing by tier', () => {
    expect(GROUP_PLANS['group-core']!.limits.schools?.value).toBe(10);
    expect(GROUP_PLANS['group-standard']!.limits.students?.value).toBe(25000);
    expect(GROUP_PLANS['group-enterprise']!.limits.schools?.value).toBe(500);
  });
});
