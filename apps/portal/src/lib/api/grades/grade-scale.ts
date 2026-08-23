import { backendApi } from '../backendApi';

/**
 * The tenant letter-grade scale: its type, the two reads, and the two writes.
 *
 * Split out of reports.ts to keep that file under the 300-line portal cap.
 * Re-exported from reports.ts, so every existing `@/lib/api/grades` import path
 * is unchanged.
 */

// ============================================================================
// GRADE SCALE SETTINGS
// ============================================================================

export interface GradeScaleItem {
  grade: string;
  min_score: number;
  max_score: number;
  points: number;
  description: string;
  is_active?: boolean;
}

export async function saveGradeScaleSettings(
  settings: GradeScaleItem[]
): Promise<void> {
  await backendApi.post('/grades/scale-settings', { settings });
}

// ============================================================================
// GRADE SCALE (read + persist) — tenant derived server-side from the JWT.
// ============================================================================

// Persist the tenant grade scale via POST /grades/scale-settings
// (SaveScaleSettingsDto { settings }). termId is call-site-compat only.
export async function createGradeScaleSnapshot(
  _termId: string,
  gradeScale: GradeScaleItem[]
): Promise<void> {
  const settings = gradeScale.map((g) => ({
    grade: g.grade,
    min_score: g.min_score,
    max_score: g.max_score,
    points: g.points,
    description: g.description,
    ...(g.is_active !== undefined ? { is_active: g.is_active } : {}),
  }));
  await backendApi.post('/grades/scale-settings', { settings });
}

/**
 * The bands the SERVER stamps letters with (GET /grading/scale/effective).
 *
 * Distinct from fetchGradeScaleSnapshot below, which reads the editor's
 * `system_type: 'letter'` row: the server writes letters from the
 * `is_active + is_default` grading system, and on a tenant where those are
 * different rows the two disagree. Any screen that letters an AGGREGATE must
 * use this one, or it contradicts the stored letter on the very grades it is
 * averaging. Readable by students and parents; the editor read is not.
 *
 * Rejections propagate — a caller that cannot tell "no scale configured" from
 * "the request failed" will happily print a fabricated band.
 */
export async function fetchEffectiveGradeScale(): Promise<GradeScaleItem[]> {
  const { data } = await backendApi.get<GradeScaleItem[]>(
    '/grading/scale/effective',
  );
  return Array.isArray(data) ? data : [];
}

// Read the tenant grade scale via GET /grading/scale. Returns [] if unset.
export async function fetchGradeScaleSnapshot(): Promise<GradeScaleItem[]> {
  // The editor's "no scale configured" state is valid only after a successful
  // empty response; rejected reads must remain errors (INV-TRUTH-001).
  const { data } = await backendApi.get<GradeScaleItem[]>('/grading/scale');
  return (Array.isArray(data) ? data : []).map((b) => ({
    grade: b.grade,
    min_score: b.min_score,
    max_score: b.max_score,
    points: b.points,
    description: b.description ?? '',
    is_active: b.is_active,
  }));
}
