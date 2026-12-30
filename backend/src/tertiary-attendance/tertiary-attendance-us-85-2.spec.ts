import { attendanceUnit } from './tertiary-attendance-unit-policy.helper';

describe('US-85.2 competency placement and a different threshold follow the unit policy', () => {
  const policy = {
    policyId: 'pol-p',
    version: 7,
    approved: true,
    rules: {
      'place-1': {
        unit: 'placement' as const,
        sessionKinds: [],
        threshold: 0.9,
      },
    },
  };
  const reg = {
    learnerId: 'l1',
    unitKey: 'place-1',
    registeredKinds: [],
    exemptItemIds: [],
    accommodatedItemIds: [],
  };

  it('uses the placement unit, its threshold and its denominator', () => {
    const r = attendanceUnit(policy, reg, [
      { id: 'd1', kind: 'placement_day' },
      { id: 'd2', kind: 'placement_day' },
    ]);
    expect(r).toMatchObject({
      status: 'resolved',
      unit: 'placement',
      threshold: 0.9,
      denominator: 2,
      policyVersion: 7,
    });
    if (r.status === 'resolved') expect(r.threshold).not.toBe(0.75);
  });

  it('a removed rule produces pending review, not an inherited percentage', () => {
    const r = attendanceUnit({ ...policy, rules: {} }, reg, [
      { id: 'd1', kind: 'placement_day' },
    ]);
    expect(r.status).toBe('pending_review');
    expect(r).not.toHaveProperty('threshold');
  });
});
