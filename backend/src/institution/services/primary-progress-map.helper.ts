/**
 * Field mapping for the KCPE progress PATCH.
 *
 * The bound UpdateKCPEProgressDto whitelists {student_id, module_id,
 * progress_percentage, is_complete} under forbidNonWhitelisted — there is NO
 * `score` field, so the old `data.score` read was always undefined and silently
 * dropped the entered percent while hardcoding status='completed'. The
 * kcpe_student_progress table has `score Decimal(5,2)` + `status` but NO
 * progress_percentage column, so the entered percent is persisted into `score`
 * and the in_progress/completed distinction is derived (not hardcoded).
 */
export interface KcpeProgressFields {
  /** Entered percent, persisted into the Decimal(5,2) `score` column. */
  score: number | undefined;
  /** Derived from is_complete (or percent >= 100). */
  status: 'in_progress' | 'completed';
  /** Set only when transitioning to completed; null otherwise. */
  completedAt: Date | null;
  isComplete: boolean;
}

export function mapKcpeProgressFields(
  data: Record<string, unknown>,
): KcpeProgressFields {
  // Accept the DTO field (progress_percentage) and the legacy `score` key.
  const progressPct = (data.progress_percentage ?? data.score) as
    | number
    | undefined;
  const isComplete =
    (data.is_complete as boolean | undefined) ??
    (progressPct !== undefined && progressPct >= 100);
  return {
    score: progressPct,
    status: isComplete ? 'completed' : 'in_progress',
    completedAt: isComplete ? new Date() : null,
    isComplete,
  };
}
