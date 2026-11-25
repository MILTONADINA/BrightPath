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

const PRIOR_ID = '00000000-0000-4000-8000-000000000511';

describe('BP-REPORT-CARD-REISSUE-001 FR-032 a correction appends a linked content-addressed reissue and retains both versions', () => {
  const rendered = async (
    marks: string,
    supersedesId: string | null,
  ): Promise<RenderedReportCard> =>
    renderReportCard({
      target: TARGET,
      sources: await loadReportCardSources(
        sourceDb([gradeRow(GRADE_1, { marks })]) as never,
        SCOPE,
        TARGET,
      ),
      fields: resolveReportCardFields(),
      locale: 'en',
      supersedesId,
    });

  const prior = (r: RenderedReportCard) => ({
    id: PRIOR_ID,
    document: r.document,
    source_digests: r.sourceDigests,
    policy_digest: r.policyDigest,
    template_hash: r.templateHash,
  });

  function tx(
    marks: string,
    priorRow: ReturnType<typeof prior>,
    successor?: string,
  ) {
    return {
      ...sourceDb([gradeRow(GRADE_1, { marks })]),
      report_card_issues: {
        findFirst: jest.fn().mockImplementation(({ where }) => {
          if (where.content_digest) return Promise.resolve(null);
          if (where.supersedes_id)
            return Promise.resolve(successor ? { id: successor } : null);
          if (where.id === PRIOR_ID) return Promise.resolve(priorRow);
          return Promise.resolve(null);
        }),
        create: jest
          .fn()
          .mockImplementation(({ data }) =>
            Promise.resolve({ id: 're', ...data }),
          ),
        update: jest.fn(),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
  }

  const input = (r: RenderedReportCard) => ({
    actorId: ACTOR,
    scope: SCOPE,
    target: TARGET,
    intentId: '00000000-0000-4000-8000-000000000512',
    intentDigest: 'd'.repeat(64),
    locale: 'en',
    rendered: r,
    supersedesId: PRIOR_ID,
    reason: 'Corrected science mark',
  });

  it('BP-REPORT-CARD-REISSUE-001 FR-032: a corrected source appends a linked reissue with its own content address and never updates the prior issue', async () => {
    const root = await rendered('60.00', null);
    const next = await rendered('64.00', PRIOR_ID);
    expect(next.contentDigest).not.toBe(root.contentDigest);
    const db = tx('64.00', prior(root));
    await writeReportCardIssue(db as never, input(next));
    expect(db.report_card_issues.create.mock.calls[0][0].data).toMatchObject({
      supersedes_id: PRIOR_ID,
      reason: 'Corrected science mark',
      content_digest: next.contentDigest,
    });
    expect(db.report_card_issues.update).not.toHaveBeenCalled();
    expect(db.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'report_card.reissue',
    );
  });

  it('BP-REPORT-CARD-REISSUE-001 FR-032: reissuing a superseded issue or one that changes nothing is refused', async () => {
    const root = await rendered('60.00', null);
    const changed = await rendered('64.00', PRIOR_ID);
    const stale = tx('64.00', prior(root), 'newer');
    expect(
      await domainCode(() =>
        writeReportCardIssue(stale as never, input(changed)),
      ),
    ).toBe(ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT);
    const same = await rendered('60.00', PRIOR_ID);
    const unchanged = tx('60.00', prior(root));
    expect(
      await domainCode(() =>
        writeReportCardIssue(unchanged as never, input(same)),
      ),
    ).toBe(ErrorCode.REPORT_CARD_REISSUE_NO_CHANGE);
    expect(stale.report_card_issues.create).not.toHaveBeenCalled();
  });

  it('BP-REPORT-CARD-REISSUE-001 FR-032: only the current issue presents a document and a reissue may not add rank or GPA', async () => {
    const base = {
      id: PRIOR_ID,
      source_digests: [],
      fields: [],
      document: { rows: [1] },
      issued_at: new Date(),
      supersedes_id: null,
      reason: null,
      publication_state: 'PUBLISHED',
    };
    const old = toReportCardIssueView(base as never, 're', []);
    const current = toReportCardIssueView(base as never, null, []);
    expect(old).toMatchObject({
      is_current: false,
      superseded_by_id: 're',
      document: null,
    });
    expect(current).toMatchObject({
      is_current: true,
      document: { rows: [1] },
    });
    for (const field of ['rank', 'gpa']) {
      expect(await domainCode(() => resolveReportCardFields([field]))).toBe(
        ErrorCode.REPORT_CARD_ISSUE_FIELD_NOT_APPROVED,
      );
    }
  });
});
