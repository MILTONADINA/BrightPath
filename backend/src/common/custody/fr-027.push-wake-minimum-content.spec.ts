import {
  WakeEventClass,
  bindingMayWake,
  buildWakeHint,
  isMinimumContent,
  minimumWakeData,
} from './push-wake-hint.helper';

describe('FR-027 push is a minimum-content wake hint', () => {
  const none = new Set<WakeEventClass>();
  const grades = new Set<WakeEventClass>(['grade']);

  it('sends nothing when no event class is enabled (O-26-2 default)', () => {
    expect(buildWakeHint('grade', 'h1', none)).toBeNull();
  });

  it('sends nothing for an unknown or missing class', () => {
    expect(buildWakeHint('payroll', 'h1', grades)).toBeNull();
    expect(buildWakeHint(undefined, 'h1', grades)).toBeNull();
  });

  it('carries only kind, category and notificationId for an enabled class', () => {
    const hint = buildWakeHint('grade', 'h1', grades);
    expect(hint).toEqual({
      kind: 'wake',
      category: 'grade',
      notificationId: 'h1',
    });
    expect(isMinimumContent(hint as unknown as Record<string, unknown>)).toBe(
      true,
    );
  });

  it('minimumWakeData carries no content and blanks an unknown class', () => {
    expect(minimumWakeData('fee', 'n1')).toEqual({
      kind: 'wake',
      category: 'fee',
      notificationId: 'n1',
    });
    expect(minimumWakeData('Fees for Ama', 'n1').category).toBe('');
    expect(isMinimumContent(minimumWakeData(undefined, 'n1'))).toBe(true);
  });

  it('flags title, body, tenantId or learner content as non-minimum', () => {
    expect(isMinimumContent({ kind: 'wake', title: 'Grade posted' })).toBe(
      false,
    );
    expect(isMinimumContent({ kind: 'wake', body: 'x' })).toBe(false);
    expect(isMinimumContent({ kind: 'wake', tenantId: 't1' })).toBe(false);
    expect(isMinimumContent({ kind: 'wake', studentName: 'A' })).toBe(false);
  });
});

describe('FR-028 device binding scope', () => {
  const binding = {
    principalId: 'p1',
    tenantId: 't1',
    environment: 'staging',
    unbound: false,
  };
  const target = { principalId: 'p1', tenantId: 't1', environment: 'staging' };

  it('wakes only the exact principal, tenant and environment', () => {
    expect(bindingMayWake(binding, target)).toBe(true);
    expect(bindingMayWake(binding, { ...target, tenantId: 't2' })).toBe(false);
    expect(bindingMayWake(binding, { ...target, environment: 'prod' })).toBe(
      false,
    );
    expect(bindingMayWake(binding, { ...target, principalId: 'p2' })).toBe(
      false,
    );
  });

  it('never wakes an unbound (logged-out or invalid-token) binding', () => {
    expect(bindingMayWake({ ...binding, unbound: true }, target)).toBe(false);
  });
});
