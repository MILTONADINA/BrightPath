import type { Prisma } from '@prisma/client';

export const RULE_VIEW_SELECT = {
  id: true,
  kind: true,
  scope_ref: true,
  version_no: true,
  status: true,
  rule: true,
  drafted_by: true,
  approved_by: true,
  effective_from: true,
  effective_to: true,
} as const;

export interface RuleViewRow {
  id: string;
  kind: string;
  scope_ref: string | null;
  version_no: number;
  status: string;
  rule: Prisma.JsonValue;
  drafted_by: string | null;
  approved_by: string | null;
  effective_from: Date | null;
  effective_to: Date | null;
}

export function ruleView(row: RuleViewRow, canPublish = false) {
  return {
    id: row.id,
    kind: row.kind,
    programme_id: row.scope_ref,
    version_no: row.version_no,
    status: row.status,
    rule: row.rule as Record<string, unknown>,
    drafted_by: row.drafted_by,
    approved_by: row.approved_by,
    effective_from: row.effective_from?.toISOString() ?? null,
    effective_to: row.effective_to?.toISOString() ?? null,
    can_publish: canPublish,
  };
}
