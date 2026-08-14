const STUDENT_LIMIT_KEY = "max_students" as const;
const STORAGE_LIMIT_KEY = "max_storage_gb" as const;
const DEFAULT_STUDENT_LIMIT = 100;
const DEFAULT_STORAGE_LIMIT_GB = 10;

export const STUDENT_OVERAGE_PRICE = 50;
export const STORAGE_OVERAGE_PRICE = 100;

export interface PlanInstance {
  template_snapshot?: { parameters?: Record<string, number> } | null;
}

export interface OverageSummary {
  studentLimit: number;
  currentStudents: number;
  studentOverage: number;
  studentOverageCost: number;
  storageLimit: number;
  currentStorage: number;
  storageOverage: number;
  storageOverageCost: number;
  totalOverage: number;
}

export function calculateOverageSummary(
  usageSnapshot: { student_count: number; storage_gb: number },
  planInstance: PlanInstance,
): OverageSummary {
  const planParameters = planInstance.template_snapshot?.parameters;
  const studentLimit = planParameters?.[STUDENT_LIMIT_KEY] ?? DEFAULT_STUDENT_LIMIT;
  const currentStudents = usageSnapshot.student_count;
  const studentOverage = Math.max(0, currentStudents - studentLimit);
  const studentOverageCost = studentOverage * STUDENT_OVERAGE_PRICE;
  const storageLimit = planParameters?.[STORAGE_LIMIT_KEY] ?? DEFAULT_STORAGE_LIMIT_GB;
  const currentStorage = usageSnapshot.storage_gb;

  // Bound decimal precision once so the displayed and submitted amounts match.
  const storageOverage = Number(
    Math.max(0, currentStorage - storageLimit).toFixed(4),
  );
  const storageOverageCost = Number(
    (storageOverage * STORAGE_OVERAGE_PRICE).toFixed(2),
  );

  return {
    studentLimit,
    currentStudents,
    studentOverage,
    studentOverageCost,
    storageLimit,
    currentStorage,
    storageOverage,
    storageOverageCost,
    totalOverage: studentOverageCost + storageOverageCost,
  };
}
