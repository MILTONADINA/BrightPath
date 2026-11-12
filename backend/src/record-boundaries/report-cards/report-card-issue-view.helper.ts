import { Prisma } from '@prisma/client';
import { recordDigest } from '../record-boundary-common.helper';
import type {
  RecordBoundariesReportCardDeliveryDto,
  RecordBoundariesReportCardIssueDto,
} from './dto/report-card-issue.dto';

export const REPORT_CARD_ISSUE_SELECT = {
  id: true,
  tenant_id: true,
  organization_id: true,
  student_id: true,
  term_id: true,
  class_section_id: true,
  intent_id: true,
  intent_digest: true,
  content_digest: true,
  source_digests: true,
  policy_digest: true,
  template_id: true,
  template_hash: true,
  locale: true,
  fields: true,
  document: true,
  publication_state: true,
  supersedes_id: true,
  reason: true,
  issued_at: true,
} satisfies Prisma.report_card_issuesSelect;

export type ReportCardIssueRow = Prisma.report_card_issuesGetPayload<{
  select: typeof REPORT_CARD_ISSUE_SELECT;
}>;

/** Delivery attempts shown with an issue; bounded, newest first. */
export const REPORT_CARD_DELIVERY_MAX = 20;

export interface ReportCardDeliveryRow {
  channel: string;
  state: string;
  failure_code: string | null;
  recorded_at: Date;
}

/** Lineage-free digest of what an issue says, used to refuse a no-change reissue. */
export function issueBodyDigest(row: {
  document: Prisma.JsonValue;
  source_digests: Prisma.JsonValue;
  policy_digest: string;
  template_hash: string;
}): string {
  return recordDigest({
    document: row.document,
    source_digests: row.source_digests,
    policy_digest: row.policy_digest,
    template_hash: row.template_hash,
  });
}

function asStringList(value: Prisma.JsonValue): string[] {
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === 'string')
    : [];
}

/**
 * Publication and delivery are reported separately: a failed channel never
 * flips publication (FR-031). Only the current issue of a lineage carries its
 * document; a superseded issue is retained and shown as history (FR-032).
 */
export function toReportCardIssueView(
  row: ReportCardIssueRow,
  supersededById: string | null,
  deliveries: ReportCardDeliveryRow[],
): RecordBoundariesReportCardIssueDto {
  const isCurrent = supersededById === null;
  return {
    id: row.id,
    student_id: row.student_id,
    term_id: row.term_id,
    class_section_id: row.class_section_id,
    content_digest: row.content_digest,
    source_digests: asStringList(row.source_digests),
    policy_digest: row.policy_digest,
    template_id: row.template_id,
    template_hash: row.template_hash,
    locale: row.locale,
    fields: row.fields,
    publication_state: row.publication_state,
    supersedes_id: row.supersedes_id,
    superseded_by_id: supersededById,
    is_current: isCurrent,
    reason: row.reason,
    issued_at: row.issued_at.toISOString(),
    document: isCurrent ? (row.document as Record<string, unknown>) : null,
    deliveries: deliveries.map(
      (d): RecordBoundariesReportCardDeliveryDto => ({
        channel: d.channel,
        state: d.state,
        failure_code: d.failure_code,
        recorded_at: d.recorded_at.toISOString(),
      }),
    ),
  };
}
