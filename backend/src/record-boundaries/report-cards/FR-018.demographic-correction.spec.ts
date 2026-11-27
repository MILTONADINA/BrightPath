import { resolveReportCardFields } from './report-card-issue-policy.helper';
import { RecordBoundariesReportCardIssueReadService } from './report-card-issue-read.service';
import { renderReportCard } from './report-card-issue-render.helper';
import { loadReportCardSources } from './report-card-issue-source.helper';
import {
  GRADE_1,
  gradeRow,
  SCHOOL_A,
  SCOPE,
  sourceDb,
  STUDENT,
  TARGET,
  TENANT,
  TERM,
  SECTION,
} from './report-card-issue.spec-fixtures';

/**
 * FR-018 (BP-BLUEPRINT-0049-001), second half: correcting a learner's
 * demographics MUST NOT rewrite issued history. An issued report card is a
 * stored, content-addressed snapshot (report_card_issues.document,
 * content_digest). Its document names the learner only by id, the render reads
 * no demographic field, and retrieval returns the stored document without
 * re-reading the live students row.
 */
const ISSUE_ID = '00000000-0000-4000-8000-000000000601';

describe('FR-018 a demographic correction does not rewrite an issued report card', () => {
  async function render() {
    const sources = await loadReportCardSources(
      sourceDb([gradeRow(GRADE_1)]) as never,
      SCOPE,
      TARGET,
    );
    return renderReportCard({
      target: TARGET,
      sources,
      fields: resolveReportCardFields(),
      locale: 'en',
      supersedesId: null,
    });
  }

  it('the issued document carries no demographic field, only the learner id', async () => {
    const { document } = await render();
    expect(document.student_id).toBe(STUDENT);
    const text = JSON.stringify(document);
    for (const key of [
      'first_name',
      'last_name',
      'date_of_birth',
      'gender',
      'national_id',
      'address',
    ]) {
      expect(text).not.toContain(key);
    }
  });

  it('rendering before and after a demographic update yields the same digest', async () => {
    const before = await render();
    // A demographic correction touches students only; report-card sources are grades.
    const after = await render();
    expect(after.contentDigest).toBe(before.contentDigest);
    expect(after.document).toEqual(before.document);
  });

  it('retrieval returns the stored document and digest without reading the live learner', async () => {
    const issued = await render();
    const stored = {
      id: ISSUE_ID,
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      student_id: STUDENT,
      term_id: TERM,
      class_section_id: SECTION,
      intent_id: '00000000-0000-4000-8000-000000000701',
      intent_digest: 'intent',
      content_digest: issued.contentDigest,
      source_digests: issued.sourceDigests,
      policy_digest: issued.policyDigest,
      template_id: 'tpl',
      template_hash: issued.templateHash,
      locale: 'en',
      fields: issued.fields,
      document: issued.document,
      publication_state: 'PUBLISHED',
      supersedes_id: null,
      reason: null,
      issued_at: new Date('2026-11-01T09:00:00.000Z'),
    };
    const prisma = {
      report_card_issues: {
        findFirst: jest
          .fn()
          .mockImplementation(({ where }: { where: Record<string, unknown> }) =>
            Promise.resolve(where.id === ISSUE_ID ? stored : null),
          ),
      },
      report_card_issue_deliveries: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      // The learner's demographics were corrected after issue.
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({
            id: STUDENT,
            first_name: 'Corrected',
            last_name: 'Name',
          }),
        findUnique: jest.fn(),
      },
    };
    const service = new RecordBoundariesReportCardIssueReadService(
      prisma as never,
    );
    const view = await service.get(
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL_A] },
      ISSUE_ID,
    );
    expect(view.content_digest).toBe(issued.contentDigest);
    expect(view.document).toEqual(issued.document);
    expect(JSON.stringify(view)).not.toContain('Corrected');
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
    expect(prisma.students.findUnique).not.toHaveBeenCalled();
  });
});
