import { ErrorCode } from '../../common/errors/error-codes';
import { resolveReportCardFields } from './report-card-issue-policy.helper';
import {
  renderReportCard,
  RenderedReportCard,
} from './report-card-issue-render.helper';
import { loadReportCardSources } from './report-card-issue-source.helper';
import { toReportCardIssueView } from './report-card-issue-view.helper';
import { writeReportCardIssue } from './report-card-issue-write.helper';
import {
  ACTOR,
  domainCode,
  GRADE_1,
  gradeRow,
  SCOPE,
  sourceDb,
  TARGET,
} from './report-card-issue.spec-fixtures';

const PRIOR_ID = '00000000-0000-4000-8000-000000000501';

/**
 * FR-032 (BP-REPORT-CARD-REISSUE-001): a correction creates a linked,
 * content-addressed reissue; both versions are retained; only the current
 * authorized issue is presented; no overwrite, no unapproved rank field.
 */
describe('FR-032 reissue appends a linked version and retains both', () => {
  async function rendered(
    marks: string,
    supersedesId: string | null,
  ): Promise<RenderedReportCard> {
    const sources = await loadReportCardSources(
      sourceDb([gradeRow(GRADE_1, { marks })]) as never,
      SCOPE,
      TARGET,
    );
    return renderReportCard({
      target: TARGET,
      sources,
      fields: resolveReportCardFields(),
      locale: 'en',
      supersedesId,
    });
  }

  function priorRow(r: RenderedReportCard) {
    return {
      id: PRIOR_ID,
      document: r.document,
      source_digests: r.sourceDigests,
      policy_digest: r.policyDigest,
      template_hash: r.templateHash,
    };
  }

  function reissueTx(
    marks: string,
    opts: { successor?: string; prior: ReturnType<typeof priorRow> },
  ) {
    const created: unknown[] = [];
    const tx = {
      ...sourceDb([gradeRow(GRADE_1, { marks })]),
      report_card_issues: {
        findFirst: jest.fn().mockImplementation(({ where }) => {
          if (where.content_digest) return Promise.resolve(null);
          if (where.supersedes_id)
            return Promise.resolve(
              opts.successor ? { id: opts.successor } : null,
            );
          if (where.id === PRIOR_ID) return Promise.resolve(opts.prior);
          return Promise.resolve(null);
        }),
        create: jest.fn().mockImplementation(({ data }) => {
          created.push(data);
          return Promise.resolve({ id: 'reissue', ...data });
        }),
        update: jest.fn(),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    return { tx, created };
  }

  function input(r: RenderedReportCard) {
    return {
      actorId: ACTOR,
      scope: SCOPE,
      target: TARGET,
      intentId: '00000000-0000-4000-8000-000000000502',
      intentDigest: 'c'.repeat(64),
      locale: 'en',
      rendered: r,
      supersedesId: PRIOR_ID,
      reason: 'Corrected mathematics mark',
    };
  }

  it('a corrected source creates a linked reissue without updating the prior issue', async () => {
    const prior = priorRow(await rendered('72.50', null));
    const next = await rendered('75.00', PRIOR_ID);
    const { tx, created } = reissueTx('75.00', { prior });
    await writeReportCardIssue(tx as never, input(next));
    expect(created[0]).toMatchObject({
      supersedes_id: PRIOR_ID,
      reason: 'Corrected mathematics mark',
      publication_state: 'PUBLISHED',
    });
    expect(tx.report_card_issues.update).not.toHaveBeenCalled();
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'report_card.reissue',
    );
  });

  it('a reissue of an issue that is already superseded is REISSUE_NOT_CURRENT', async () => {
    const prior = priorRow(await rendered('72.50', null));
    const next = await rendered('75.00', PRIOR_ID);
    const { tx } = reissueTx('75.00', { prior, successor: 'newer-issue' });
    expect(
      await domainCode(() => writeReportCardIssue(tx as never, input(next))),
    ).toBe(ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT);
    expect(tx.report_card_issues.create).not.toHaveBeenCalled();
  });

  it('a reissue that would say exactly what the current issue says is REISSUE_NO_CHANGE', async () => {
    const prior = priorRow(await rendered('72.50', null));
    const same = await rendered('72.50', PRIOR_ID);
    const { tx } = reissueTx('72.50', { prior });
    expect(
      await domainCode(() => writeReportCardIssue(tx as never, input(same))),
    ).toBe(ErrorCode.REPORT_CARD_REISSUE_NO_CHANGE);
  });

  it('the reissue has its own content address, distinct from the prior issue', async () => {
    const root = await rendered('72.50', null);
    const next = await rendered('75.00', PRIOR_ID);
    expect(next.contentDigest).not.toBe(root.contentDigest);
  });

  it('a superseded issue is retained as history but presents no document; the current one does', () => {
    const base = {
      id: PRIOR_ID,
      source_digests: [],
      fields: [],
      document: { rows: [] },
      issued_at: new Date(),
      supersedes_id: null,
      reason: null,
      publication_state: 'PUBLISHED',
    };
    const superseded = toReportCardIssueView(base as never, 'reissue', []);
    const current = toReportCardIssueView(base as never, null, []);
    expect(superseded).toMatchObject({
      is_current: false,
      superseded_by_id: 'reissue',
      document: null,
    });
    expect(current).toMatchObject({ is_current: true, superseded_by_id: null });
    expect(current.document).toEqual({ rows: [] });
  });

  it('a reissue may not add a rank or GPA field', async () => {
    expect(await domainCode(() => resolveReportCardFields(['gpa']))).toBe(
      ErrorCode.REPORT_CARD_ISSUE_FIELD_NOT_APPROVED,
    );
  });
});
