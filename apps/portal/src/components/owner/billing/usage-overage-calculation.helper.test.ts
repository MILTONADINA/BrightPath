import { describe, it, expect } from 'vitest';
import { calculateOverageSummary } from './usage-overage-calculation.helper';

const planWith = (max_students: number, max_storage_gb: number) => ({
  template_snapshot: { parameters: { max_students, max_storage_gb } },
});

describe('calculateOverageSummary', () => {
  it('prices student and storage overage in exact money and totals them', () => {
    const summary = calculateOverageSummary(
      { student_count: 120, storage_gb: 12.5 },
      planWith(100, 10),
    );
    expect(summary.studentOverage).toBe(20);
    expect(summary.studentOverageCost).toBe('1000.00');
    expect(summary.storageOverage).toBe(2.5);
    expect(summary.storageOverageCost).toBe('250.00');
    expect(summary.totalOverage).toBe('1250.00');
  });

  it('charges nothing when usage is within the plan limits, using defaults when the plan has none', () => {
    const summary = calculateOverageSummary({ student_count: 80, storage_gb: 4 }, {});
    expect(summary.studentLimit).toBe(100);
    expect(summary.storageLimit).toBe(10);
    expect(summary.studentOverage).toBe(0);
    expect(summary.storageOverage).toBe(0);
    expect(summary.totalOverage).toBe('0.00');
  });

  it('rejects a storage figure that is not a plain decimal rather than pricing it', () => {
    expect(() =>
      calculateOverageSummary({ student_count: 1, storage_gb: -3 }, planWith(100, 10)),
    ).toThrow('Invalid storage usage');
  });
});
