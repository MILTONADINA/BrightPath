import { Prisma } from '@prisma/client';
import { dateOnlyString } from '../work-leave/work-leave-access.helper';
import type { PolicyLeaveType } from '../work-leave/work-leave-leave-policy.helper';

export function versionView(
  row: {
    id: string;
    version: number;
    effective_from: Date;
    leave_types: Prisma.JsonValue;
  } | null,
) {
  if (!row) return null;
  return {
    id: row.id,
    version: row.version,
    effective_from: dateOnlyString(row.effective_from),
    kinds: (row.leave_types as unknown as PolicyLeaveType[]).map((t) => ({
      code: t.code,
      category: t.category,
      days_per_year: t.accrual_days,
      notice_days: t.notice_days,
      half_days_allowed: t.half_days_allowed,
    })),
  };
}

export function draftView(
  row: { id: string; revision: number; effective_from: Date },
  kinds: ReadonlyArray<{
    code: string;
    category: string;
    days_per_year: Prisma.Decimal;
    notice_days: number;
    half_days_allowed: boolean;
  }>,
  draftedByYou: boolean,
) {
  return {
    id: row.id,
    revision: row.revision,
    effective_from: dateOnlyString(row.effective_from),
    kinds: kinds.map((k) => ({
      code: k.code,
      category: k.category,
      days_per_year: new Prisma.Decimal(k.days_per_year).toString(),
      notice_days: k.notice_days,
      half_days_allowed: k.half_days_allowed,
    })),
    drafted_by_you: draftedByYou,
  };
}

export function requestView(row: {
  id: string;
  leave_type_code: string;
  start_date: Date;
  end_date: Date;
  days: Prisma.Decimal;
  state: string;
  version: number;
}) {
  return {
    id: row.id,
    leave_type_code: row.leave_type_code,
    start_date: dateOnlyString(row.start_date),
    end_date: dateOnlyString(row.end_date),
    days: new Prisma.Decimal(row.days).toFixed(2),
    state: row.state,
    version: row.version,
  };
}
