export interface LmsLatenessFact {
  is_late: boolean;
  late_by_seconds: number;
}

/**
 * FR-005: lateness is a derived fact of the authoritative receipt instant against the
 * deadline in force. Submitting exactly at the due instant is not late. The fact carries
 * times only: no penalty, score or percentage exists here.
 */
export function deriveLateness(
  receivedAt: Date,
  deadlineInstant: Date,
): LmsLatenessFact {
  const overMs = receivedAt.getTime() - deadlineInstant.getTime();
  if (overMs <= 0) return { is_late: false, late_by_seconds: 0 };
  return {
    is_late: true,
    late_by_seconds: Math.max(1, Math.ceil(overMs / 1000)),
  };
}
