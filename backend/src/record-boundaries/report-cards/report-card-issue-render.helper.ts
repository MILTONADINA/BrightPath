import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { recordDigest } from '../record-boundary-common.helper';
import {
  REPORT_CARD_TEMPLATE,
  REPORT_CARD_TEMPLATE_HASH,
  ReportCardField,
} from './report-card-issue-policy.helper';
import {
  ReportCardSourceGrade,
  ReportCardSources,
  ReportCardTarget,
  sourceDigestList,
} from './report-card-issue-source.helper';

/**
 * Server-side rendering of one report-card projection (FR-030, FR-031). The
 * document is a canonical JSON projection of the exact published sources: the
 * same sources, cohort, policy, template, locale and lineage always render the
 * same document and therefore the same content address. No PDF or renderer
 * library is added by this specification (feature 31 Tooling).
 */

export interface RenderedReportCard {
  document: Record<string, unknown>;
  contentDigest: string;
  sourceDigests: string[];
  policyDigest: string;
  templateHash: string;
  fields: ReportCardField[];
}

export interface RenderInput {
  target: ReportCardTarget;
  sources: ReportCardSources;
  fields: ReportCardField[];
  locale: string;
  supersedesId: string | null;
}

/** A row lacking any rendered field is a partial render: nothing is issued. */
function renderRow(
  grade: ReportCardSourceGrade,
  fields: ReportCardField[],
): Record<string, string | number> {
  const row: Record<string, string | number> = {};
  for (const field of fields) {
    const value = grade[field];
    if (value === null || value === undefined || value === '') {
      throw new DomainException(
        ErrorCode.REPORT_CARD_ISSUE_RENDER_INCOMPLETE,
        'The report card could not be rendered completely; nothing was issued',
        { field },
      );
    }
    row[field] = value;
  }
  return row;
}

export function renderReportCard(input: RenderInput): RenderedReportCard {
  const { target, sources, fields, locale, supersedesId } = input;
  const ordered = [...sources.grades].sort((a, b) =>
    `${a.subject}|${a.assessment}|${a.id}`.localeCompare(
      `${b.subject}|${b.assessment}|${b.id}`,
    ),
  );
  const rows = ordered.map((grade) => renderRow(grade, fields));
  if (rows.length !== sources.grades.length || rows.length === 0) {
    throw new DomainException(
      ErrorCode.REPORT_CARD_ISSUE_RENDER_INCOMPLETE,
      'The report card could not be rendered completely; nothing was issued',
    );
  }
  const sourceDigests = sourceDigestList(sources);
  const document = {
    template_id: REPORT_CARD_TEMPLATE.id,
    template_version: REPORT_CARD_TEMPLATE.version,
    locale,
    student_id: target.studentId,
    term_id: target.termId,
    class_section_id: target.classSectionId,
    fields,
    rows,
  };
  const contentDigest = recordDigest({
    document,
    source_digests: sourceDigests,
    policy_digest: sources.policyDigest,
    template_hash: REPORT_CARD_TEMPLATE_HASH,
    supersedes_id: supersedesId,
  });
  return {
    document,
    contentDigest,
    sourceDigests,
    policyDigest: sources.policyDigest,
    templateHash: REPORT_CARD_TEMPLATE_HASH,
    fields,
  };
}
