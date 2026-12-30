import { auditCheckpointDue } from './audit-integrity-pass.helper';

describe('auditCheckpointDue', () => {
  it('is due on the first fact, the cadence, or the age, and not when nothing moved', () => {
    expect(auditCheckpointDue(0, null, 0)).toBe(false);
    expect(auditCheckpointDue(1, null, 0)).toBe(true);
    const recent = {
      through_sequence: 1,
      created_at: new Date().toISOString(),
    };
    expect(auditCheckpointDue(2, recent, Date.now())).toBe(false);
    const old = { through_sequence: 1, created_at: '2020-01-01T00:00:00.000Z' };
    expect(auditCheckpointDue(2, old, Date.now())).toBe(true);
  });
});
