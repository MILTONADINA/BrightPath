/**
 * Pure risk-scoring helpers for predictive analytics. A student's risk is a
 * 0-100 blend of an attendance component and an academic component; each
 * available signal contributes a labelled factor. Side-effect free for
 * exhaustive unit testing.
 */

export interface RiskFactor {
  factor: string;
  weight: number;
  description: string;
}

export interface RiskScore {
  risk_score: number;
  risk_level: 'low' | 'medium' | 'high' | 'critical';
  factors: RiskFactor[];
}

const clamp = (n: number, lo: number, hi: number): number =>
  Math.min(hi, Math.max(lo, n));

/** Prisma where-fragment for the requested lifecycle status of a risk alert. */
export function statusWhere(status?: string): Record<string, unknown> {
  if (status === 'new')
    return { is_acknowledged: { not: true }, is_resolved: { not: true } };
  if (status === 'acknowledged')
    return { is_acknowledged: true, is_resolved: { not: true } };
  if (status === 'resolved' || status === 'dismissed')
    return { is_resolved: true };
  return {};
}

/** Derive the display status from the stored acknowledge/resolve flags. */
export function deriveStatus(r: {
  is_acknowledged: boolean | null;
  is_resolved: boolean | null;
}): 'new' | 'acknowledged' | 'resolved' | 'dismissed' {
  if (r.is_resolved) return 'resolved';
  if (r.is_acknowledged) return 'acknowledged';
  return 'new';
}

export interface RiskAlertRow {
  id: string;
  student_id: string;
  alert_type: string;
  severity: string;
  description: string | null;
  is_acknowledged: boolean | null;
  is_resolved: boolean | null;
  created_at: Date | null;
  acknowledged_at: Date | null;
  resolved_at: Date | null;
}

const iso = (d: Date | null): string => (d ?? new Date()).toISOString();

/** The wire shape of one risk alert (RiskAlertItemDto) from a stored row. */
export function toRiskAlertItem(r: RiskAlertRow, studentName?: string) {
  return {
    id: r.id,
    student_id: r.student_id,
    student_name: studentName,
    alert_type: r.alert_type,
    severity: r.severity,
    description: r.description ?? '',
    status: deriveStatus(r),
    created_at: iso(r.created_at),
    ...(r.acknowledged_at ? { acknowledged_at: iso(r.acknowledged_at) } : {}),
    ...(r.resolved_at ? { resolved_at: iso(r.resolved_at) } : {}),
  };
}

/**
 * Blend attendance rate (%) and average grade (%) into a risk score. Either
 * signal may be null (no data) — an absent signal contributes no risk and no
 * factor rather than being fabricated as zero.
 */
export function computeRiskScore(
  attendanceRate: number | null,
  averageGrade: number | null,
): RiskScore {
  const factors: RiskFactor[] = [];
  const parts: number[] = [];
  if (attendanceRate != null) {
    const component = clamp(100 - attendanceRate, 0, 100);
    parts.push(component);
    factors.push({
      factor: 'attendance',
      weight: 0.5,
      description: `Attendance rate ${Math.round(attendanceRate)}%`,
    });
  }
  if (averageGrade != null) {
    const component = clamp(100 - averageGrade, 0, 100);
    parts.push(component);
    factors.push({
      factor: 'academic',
      weight: 0.5,
      description: `Average grade ${Math.round(averageGrade)}%`,
    });
  }
  const risk_score = parts.length
    ? Math.round(parts.reduce((s, x) => s + x, 0) / parts.length)
    : 0;
  let risk_level: RiskScore['risk_level'] = 'low';
  if (risk_score >= 75) risk_level = 'critical';
  else if (risk_score >= 50) risk_level = 'high';
  else if (risk_score >= 25) risk_level = 'medium';
  return { risk_score, risk_level, factors };
}
