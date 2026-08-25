const STUDENT_LIMIT_KEY = "max_students" as const;
const STORAGE_LIMIT_KEY = "max_storage_gb" as const;
const DEFAULT_STUDENT_LIMIT = 100;
const DEFAULT_STORAGE_LIMIT_GB = 10;

import {
  exactMoneyMinorUnits,
  formatExactMoneyMinorUnits,
  multiplyExactMoneyByInteger,
  sumExactMoney,
} from "@/lib/exact-money";

export const STUDENT_OVERAGE_PRICE = "50.00";
export const STORAGE_OVERAGE_PRICE = "100.00";

export interface PlanInstance {
  template_snapshot?: { parameters?: Record<string, number> } | null;
}

export interface OverageSummary {
  studentLimit: number;
  currentStudents: number;
  studentOverage: number;
  studentOverageCost: string;
  storageLimit: number;
  currentStorage: number;
  storageOverage: number;
  storageOverageCost: string;
  totalOverage: string;
}

const STORAGE_SCALE = 10_000n;

function storageUnits(value: number): bigint {
  if (!Number.isFinite(value) || value < 0) throw new Error("Invalid storage usage");
  const match = /^(\d+)(?:\.(\d+))?$/.exec(String(value));
  if (!match) throw new Error("Storage usage must be a plain decimal");
  const fraction = match[2] ?? "";
  const kept = fraction.slice(0, 4).padEnd(4, "0");
  let units = BigInt(match[1]) * STORAGE_SCALE + BigInt(kept || "0");
  if (Number(fraction[4] ?? "0") >= 5) units += 1n;
  return units;
}

export function calculateOverageSummary(
  usageSnapshot: { student_count: number; storage_gb: number },
  planInstance: PlanInstance,
): OverageSummary {
  const planParameters = planInstance.template_snapshot?.parameters;
  const studentLimit = planParameters?.[STUDENT_LIMIT_KEY] ?? DEFAULT_STUDENT_LIMIT;
  const currentStudents = usageSnapshot.student_count;
  const studentOverage = Math.max(0, currentStudents - studentLimit);
  const studentOverageCost = multiplyExactMoneyByInteger(
    STUDENT_OVERAGE_PRICE,
    studentOverage,
  ) ?? "0.00";
  const storageLimit = planParameters?.[STORAGE_LIMIT_KEY] ?? DEFAULT_STORAGE_LIMIT_GB;
  const currentStorage = usageSnapshot.storage_gb;

  // Quantity arithmetic is fixed at four decimal GB units. Money is then
  // rounded once in integer minor units, never through a binary-float product.
  const overageUnits = storageUnits(currentStorage) > storageUnits(storageLimit)
    ? storageUnits(currentStorage) - storageUnits(storageLimit)
    : 0n;
  if (overageUnits > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new Error("Storage overage exceeds the supported reporting range");
  }
  const storageOverage = Number(overageUnits) / Number(STORAGE_SCALE);
  const storagePriceMinor = exactMoneyMinorUnits(STORAGE_OVERAGE_PRICE) ?? 0n;
  const storageOverageCost = formatExactMoneyMinorUnits(
    (storagePriceMinor * overageUnits + STORAGE_SCALE / 2n) / STORAGE_SCALE,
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
    totalOverage: sumExactMoney(
      [studentOverageCost, storageOverageCost],
      "usage overage total",
    ),
  };
}
