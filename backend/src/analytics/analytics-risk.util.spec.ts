import {
  computeRiskScore,
  deriveStatus,
  statusWhere,
} from './analytics-risk.util';

describe('statusWhere', () => {
  it('maps each lifecycle status to a where-fragment', () => {
    expect(statusWhere('new')).toEqual({
      is_acknowledged: { not: true },
      is_resolved: { not: true },
    });
    expect(statusWhere('acknowledged')).toEqual({
      is_acknowledged: true,
      is_resolved: { not: true },
    });
    expect(statusWhere('resolved')).toEqual({ is_resolved: true });
    expect(statusWhere('dismissed')).toEqual({ is_resolved: true });
    expect(statusWhere(undefined)).toEqual({});
    expect(statusWhere('bogus')).toEqual({});
  });
});

describe('deriveStatus', () => {
  it('prefers resolved, then acknowledged, else new', () => {
    expect(deriveStatus({ is_resolved: true, is_acknowledged: true })).toBe(
      'resolved',
    );
    expect(deriveStatus({ is_resolved: false, is_acknowledged: true })).toBe(
      'acknowledged',
    );
    expect(deriveStatus({ is_resolved: null, is_acknowledged: null })).toBe(
      'new',
    );
  });
});

describe('computeRiskScore', () => {
  it('returns zero low-risk with no factors when no signals', () => {
    expect(computeRiskScore(null, null)).toEqual({
      risk_score: 0,
      risk_level: 'low',
      factors: [],
    });
  });

  it('adds only the attendance factor when grades are absent', () => {
    const r = computeRiskScore(80, null);
    expect(r.factors).toHaveLength(1);
    expect(r.factors[0].factor).toBe('attendance');
    expect(r.risk_score).toBe(20);
    expect(r.risk_level).toBe('low');
  });

  it('adds only the academic factor when attendance is absent', () => {
    const r = computeRiskScore(null, 40);
    expect(r.factors).toHaveLength(1);
    expect(r.factors[0].factor).toBe('academic');
    expect(r.risk_score).toBe(60);
    expect(r.risk_level).toBe('high');
  });

  it('blends both signals and clamps components', () => {
    // attendance -20 → clamped to 0; academic 100-10=90 → avg 45 → medium
    const r = computeRiskScore(120, 10);
    expect(r.factors).toHaveLength(2);
    expect(r.risk_score).toBe(45);
    expect(r.risk_level).toBe('medium');
  });

  it('escalates to critical for very low attendance and grades', () => {
    const r = computeRiskScore(10, 10);
    expect(r.risk_score).toBe(90);
    expect(r.risk_level).toBe('critical');
  });
});
