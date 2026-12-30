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

/**
 * FR-030 (BP-REPORT-CARD-ISSUE-001): one content-addressed projection from
 * exact published sources, binding source, cohort, policy, template, locale and
 * hash; repeated generation yields the same document or a typed failure.
 */
describe('FR-030 report card is one content-addressed projection of exact published sources', () => {
  async function render(rows = [gradeRow(GRADE_1), gradeRow(GRADE_2)]) {
    const sources = await loadReportCardSources(
      sourceDb(rows) as never,
      SCOPE,
      TARGET,
    );
    return renderReportCard({
      target: TARGET,
      sources,
      fields: resolveReportCardFields(['letter_grade']),
      locale: 'en',
      supersedesId: null,
    });
  }

  it('repeated generation from the same sources renders the same document and content address', async () => {
    const first = await render();
    const second = await render([gradeRow(GRADE_2), gradeRow(GRADE_1)]);
    expect(second.contentDigest).toBe(first.contentDigest);
    expect(second.document).toEqual(first.document);
  });

  it('binds every exact source version, the policy, the template hash and the locale', async () => {
    const rendered = await render();
    expect(rendered.sourceDigests).toHaveLength(2);
    expect(rendered.sourceDigests).toEqual([...rendered.sourceDigests].sort());
    expect(rendered.policyDigest).toMatch(/^[0-9a-f]{64}$/);
    expect(rendered.templateHash).toMatch(/^[0-9a-f]{64}$/);
    expect(rendered.document).toMatchObject({
      locale: 'en',
      student_id: TARGET.studentId,
      term_id: TARGET.termId,
      class_section_id: TARGET.classSectionId,
    });
  });

  it('a changed grade version produces a different content address', async () => {
    const before = await render();
    const after = await render([
      gradeRow(GRADE_1, { marks: '80.00' }),
      gradeRow(GRADE_2),
    ]);
    expect(after.contentDigest).not.toBe(before.contentDigest);
  });

  it('a source filed under another school is answered as not found (cross-scope)', async () => {
    const code = await domainCode(() =>
      loadReportCardSources(
        sourceDb([gradeRow(GRADE_1, { org: SCHOOL_B })]) as never,
        SCOPE,
        TARGET,
      ),
    );
    expect(code).toBe(ErrorCode.RECORD_BOUNDARY_NOT_FOUND);
  });

  it('scopes every source read by tenant, learner, term and cohort', async () => {
    const db = sourceDb([gradeRow(GRADE_1)]);
    await loadReportCardSources(db as never, SCOPE, TARGET);
    expect(db.grades.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: SCOPE.tenantId,
      student_id: TARGET.studentId,
      term_id: TARGET.termId,
      class_section_id: TARGET.classSectionId,
      deleted_at: null,
    });
    expect(db.grading_systems.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
    });
  });

  it('an existing content address returns the same issued document instead of a second row', async () => {
    const rendered = await render();
    const existing = { id: 'existing', content_digest: rendered.contentDigest };
    const tx = {
      ...sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]),
      report_card_issues: {
        findFirst: jest.fn().mockResolvedValue(existing),
        create: jest.fn(),
      },
      audit_logs: { create: jest.fn() },
    };
    const row = await writeReportCardIssue(tx as never, {
      actorId: ACTOR,
      scope: SCOPE,
      target: TARGET,
      intentId: '00000000-0000-4000-8000-000000000301',
      intentDigest: 'a'.repeat(64),
      locale: 'en',
      rendered,
      supersedesId: null,
      reason: null,
    });
    expect(row).toBe(existing);
    expect(tx.report_card_issues.create).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('a first issue writes the issue and its audit row in the same transaction', async () => {
    const rendered = await render();
    const created = {
      id: 'new-issue',
      content_digest: rendered.contentDigest,
      supersedes_id: null,
      template_hash: rendered.templateHash,
      locale: 'en',
    };
    const tx = {
      ...sourceDb([gradeRow(GRADE_1), gradeRow(GRADE_2)]),
      report_card_issues: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(created),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    await writeReportCardIssue(tx as never, {
      actorId: ACTOR,
      scope: SCOPE,
      target: TARGET,
      intentId: '00000000-0000-4000-8000-000000000302',
      intentDigest: 'b'.repeat(64),
      locale: 'en',
      rendered,
      supersedesId: null,
      reason: null,
    });
    expect(tx.report_card_issues.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: SCOPE.tenantId,
      organization_id: SCOPE.organizationId,
      content_digest: rendered.contentDigest,
      publication_state: 'PUBLISHED',
      supersedes_id: null,
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: SCOPE.tenantId,
      school_id: SCOPE.organizationId,
      action: 'report_card.issue',
      resource_id: 'new-issue',
    });
  });
});
