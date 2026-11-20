import { ErrorCode } from '../../common/errors/error-codes';
import { resolveReportCardFields } from './report-card-issue-policy.helper';
import { renderReportCard } from './report-card-issue-render.helper';
import { loadReportCardSources } from './report-card-issue-source.helper';
import { writeReportCardIssue } from './report-card-issue-write.helper';
import {
  ACTOR,
  domainCode,
  GRADE_1,
  GRADE_2,
  gradeRow,
  SCHOOL_B,
  SCOPE,
  sourceDb,
  TARGET,
} from './report-card-issue.spec-fixtures';

describe('BP-REPORT-CARD-ISSUE-001 FR-030 a report card is one content-addressed projection of exact published sources', () => {
  const render = async (rows = [gradeRow(GRADE_1), gradeRow(GRADE_2)]) =>
    renderReportCard({
      target: TARGET,
      sources: await loadReportCardSources(
        sourceDb(rows) as never,
        SCOPE,
        TARGET,
      ),
      fields: resolveReportCardFields(['letter_grade']),
      locale: 'en',
      supersedesId: null,
    });

  it('BP-REPORT-CARD-ISSUE-001 FR-030: repeated generation is order independent and binds sources, policy, template hash and locale', async () => {
    const first = await render();
    const again = await render([gradeRow(GRADE_2), gradeRow(GRADE_1)]);
    expect(again.contentDigest).toBe(first.contentDigest);
    expect(again.document).toEqual(first.document);
    expect(first.sourceDigests).toHaveLength(2);
    expect(first.policyDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(first.templateHash).toMatch(/^[0-9a-f]{64}$/);
    expect(first.document).toMatchObject({
      locale: 'en',
      term_id: TARGET.termId,
    });
  });

  it('BP-REPORT-CARD-ISSUE-001 FR-030: a changed source grade yields a different content address', async () => {
    const before = await render();
    const after = await render([
      gradeRow(GRADE_1, { marks: '55.00' }),
      gradeRow(GRADE_2),
    ]);
    expect(after.contentDigest).not.toBe(before.contentDigest);
  });

  it('BP-REPORT-CARD-ISSUE-001 FR-030: a source filed in another school is not found and every read is tenant, learner, term and cohort scoped', async () => {
    expect(
      await domainCode(() =>
        loadReportCardSources(
          sourceDb([gradeRow(GRADE_1, { org: SCHOOL_B })]) as never,
          SCOPE,
          TARGET,
        ),
      ),
    ).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
    const db = sourceDb([gradeRow(GRADE_1)]);
    await loadReportCardSources(db as never, SCOPE, TARGET);
    expect(db.grades.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: SCOPE.tenantId,
      student_id: TARGET.studentId,
      term_id: TARGET.termId,
      class_section_id: TARGET.classSectionId,
    });
  });

  it('BP-REPORT-CARD-ISSUE-001 FR-030: issuing the same content twice returns the existing issue and a first issue writes issue plus audit together', async () => {
    const rendered = await render();
    const base = {
      actorId: ACTOR,
      scope: SCOPE,
      target: TARGET,
      locale: 'en',
      rendered,
      supersedesId: null,
      reason: null,
    };
    const existing = { id: 'existing', content_digest: rendered.contentDigest };
    const dupTx = {
      ...sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]),
      report_card_issues: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const row = await writeReportCardIssue(dupTx as never, {
      ...base,
      intentId: '00000000-0000-4000-8000-000000000311',
      intentDigest: 'a'.repeat(64),
    });
    expect(row).toBe(existing);
    expect(dupTx.report_card_issues.create).not.toHaveBeenCalled();

    const freshTx = {
      ...sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]),
      report_card_issues: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'new',
          content_digest: rendered.contentDigest,
        }),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    await writeReportCardIssue(freshTx as never, {
      ...base,
      intentId: '00000000-0000-4000-8000-000000000312',
      intentDigest: 'b'.repeat(64),
    });
    expect(
      freshTx.report_card_issues.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
      content_digest: rendered.contentDigest,
      publication_state: 'PUBLISHED',
    });
    expect(freshTx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      action: 'report_card.issue',
      resource_id: 'new',
    });
  });
});
