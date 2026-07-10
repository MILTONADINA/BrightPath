import { resolveDunningStep } from './dunning-ladder';

describe('resolveDunningStep', () => {
  const cfg = {
    firstReminderDays: 3,
    secondReminderDays: 5,
    finalNoticeDays: 7,
    autoSuspendDays: 14,
  };

  it('returns null below the first reminder threshold', () => {
    expect(resolveDunningStep(2, cfg)).toBeNull();
  });

  it('first reminder at firstReminderDays', () => {
    const step = resolveDunningStep(3, cfg);
    expect(step).toEqual({
      kind: 'notify',
      level: 'reminder',
      title: 'Payment Reminder',
      message: expect.stringContaining('3 days overdue'),
    });
  });

  it('second reminder at secondReminderDays (the previously-dead tier)', () => {
    const step = resolveDunningStep(5, cfg);
    expect(step).toMatchObject({ kind: 'notify', level: 'second_reminder' });
    // Distinct level from 'reminder' so its per-day idempotency key differs.
    expect((step as { level: string }).level).not.toBe('reminder');
  });

  it('final-notice warning at finalNoticeDays', () => {
    expect(resolveDunningStep(7, cfg)).toMatchObject({
      kind: 'notify',
      level: 'warning',
    });
  });

  it('suspend at autoSuspendDays', () => {
    expect(resolveDunningStep(14, cfg)).toEqual({ kind: 'suspend' });
    expect(resolveDunningStep(100, cfg)).toEqual({ kind: 'suspend' });
  });

  it('escalates monotonically across the full ladder', () => {
    const levels = [2, 3, 5, 7, 14].map((d) => {
      const s = resolveDunningStep(d, cfg);
      if (s === null) return 'none';
      return s.kind === 'suspend' ? 'suspend' : s.level;
    });
    expect(levels).toEqual([
      'none',
      'reminder',
      'second_reminder',
      'warning',
      'suspend',
    ]);
  });
});
