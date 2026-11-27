import { ErrorCode } from '../../common/errors/error-codes';
import { RecordBoundariesReportCardIssuesService } from './report-card-issues.service';
import * as policy from './report-card-issue-policy.helper';
import { renderReportCard } from './report-card-issue-render.helper';
import {
  issueByIntent,
  resolveLearnerScope,
  runIssueWrite,
} from './report-card-issue-run.helper';
import { loadReportCardSources } from './report-card-issue-source.helper';
import { toReportCardIssueView } from './report-card-issue-view.helper';
import { successorOf } from './report-card-issue-write.helper';

jest.mock('../record-boundary-common.helper', () => ({
  ...jest.requireActual('../record-boundary-common.helper'),
  withRecordSchema: (_m: string, work: () => Promise<unknown>) => work(),
}));
jest.mock('./report-card-issue-policy.helper', () => ({
  ...jest.requireActual('./report-card-issue-policy.helper'),
  isReportCardIssueApproved: jest.fn(() => true),
  isReportCardReissueApproved: jest.fn(() => true),
}));
jest.mock('./report-card-issue-render.helper', () => ({
  renderReportCard: jest.fn(() => ({ contentDigest: 'cd' })),
}));
jest.mock('./report-card-issue-run.helper');
jest.mock('./report-card-issue-source.helper');
jest.mock('./report-card-issue-view.helper', () => ({
  ...jest.requireActual('./report-card-issue-view.helper'),
  toReportCardIssueView: jest.fn((row, next) => ({ row, next })),
}));
jest.mock('./report-card-issue-write.helper');

const TENANT = 't-1';
const SCHOOL = 's-1';
const scope = { tenantId: TENANT, organizationId: SCHOOL };
const caller = { tenantWide: false, organizationIds: [SCHOOL] } as never;

const issueDto = {
  intent_id: 'i-1',
  student_id: 'stu',
  term_id: 'term',
  class_section_id: 'sec',
  locale: 'en',
  fields: undefined,
} as never;
const reissueDto = {
  intent_id: 'i-2',
  locale: 'en',
  reason: '  wrong mark  ',
  fields: undefined,
} as never;

function setup() {
  const prisma = { report_card_issues: { findFirst: jest.fn() } };
  return {
    prisma,
    svc: new RecordBoundariesReportCardIssuesService(prisma as never),
  };
}

describe('RecordBoundariesReportCardIssuesService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (policy.isReportCardIssueApproved as jest.Mock).mockReturnValue(true);
    (policy.isReportCardReissueApproved as jest.Mock).mockReturnValue(true);
    (resolveLearnerScope as jest.Mock).mockResolvedValue(scope);
    (issueByIntent as jest.Mock).mockResolvedValue(null);
    (loadReportCardSources as jest.Mock).mockResolvedValue(['src']);
    (successorOf as jest.Mock).mockResolvedValue(null);
    (runIssueWrite as jest.Mock).mockResolvedValue({ id: 'new' });
  });

  describe('issue', () => {
    it('refuses before any domain read while the operation is off', () => {
      (policy.isReportCardIssueApproved as jest.Mock).mockReturnValue(false);
      const { svc } = setup();
      expect(() => svc.issue('a', TENANT, caller, issueDto)).toThrow(
        expect.objectContaining({
          code: ErrorCode.REPORT_CARD_ISSUE_NOT_APPROVED,
        }),
      );
      expect(resolveLearnerScope).not.toHaveBeenCalled();
    });

    it('resolves the learner school from the caller scope and writes a root issue', async () => {
      const { svc, prisma } = setup();
      const out = await svc.issue('actor', TENANT, caller, issueDto);
      expect(resolveLearnerScope).toHaveBeenCalledWith(
        prisma,
        TENANT,
        caller,
        'stu',
      );
      expect(loadReportCardSources).toHaveBeenCalledWith(prisma, scope, {
        studentId: 'stu',
        termId: 'term',
        classSectionId: 'sec',
      });
      expect(runIssueWrite).toHaveBeenCalledWith(
        prisma,
        expect.objectContaining({
          actorId: 'actor',
          scope,
          intentId: 'i-1',
          supersedesId: null,
          reason: null,
        }),
      );
      expect(out).toEqual({ row: { id: 'new' }, next: null });
    });

    it('replays a stored intent without rendering or writing', async () => {
      const stored = { id: 'old' };
      (issueByIntent as jest.Mock).mockResolvedValue(stored);
      const { svc } = setup();
      const out = await svc.issue('actor', TENANT, caller, issueDto);
      expect(toReportCardIssueView).toHaveBeenCalledWith(stored, null, []);
      expect(out).toEqual({ row: stored, next: null });
      expect(renderReportCard).not.toHaveBeenCalled();
      expect(runIssueWrite).not.toHaveBeenCalled();
    });
  });

  describe('reissue', () => {
    const prior = {
      id: 'p-1',
      organization_id: SCHOOL,
      student_id: 'stu',
      term_id: 'term',
      class_section_id: 'sec',
    };

    it('refuses before any read while the operation is off', () => {
      (policy.isReportCardReissueApproved as jest.Mock).mockReturnValue(false);
      const { svc, prisma } = setup();
      expect(() => svc.reissue('a', TENANT, caller, 'p-1', reissueDto)).toThrow(
        expect.objectContaining({
          code: ErrorCode.REPORT_CARD_ISSUE_NOT_APPROVED,
        }),
      );
      expect(prisma.report_card_issues.findFirst).not.toHaveBeenCalled();
    });

    it('answers 404 for an absent prior, predicating on tenant', async () => {
      const { svc, prisma } = setup();
      prisma.report_card_issues.findFirst.mockResolvedValue(null);
      await expect(
        svc.reissue('a', TENANT, caller, 'p-1', reissueDto),
      ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
      expect(prisma.report_card_issues.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: 'p-1', tenant_id: TENANT } }),
      );
    });

    it('answers the same 404 for a prior in a school the caller does not cover', async () => {
      const { svc, prisma } = setup();
      prisma.report_card_issues.findFirst.mockResolvedValue({
        ...prior,
        organization_id: 'other',
      });
      await expect(
        svc.reissue('a', TENANT, caller, 'p-1', reissueDto),
      ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
      expect(runIssueWrite).not.toHaveBeenCalled();
    });

    it('replays a stored intent with its successor', async () => {
      const { svc, prisma } = setup();
      prisma.report_card_issues.findFirst.mockResolvedValue(prior);
      const stored = { id: 'r-1' };
      const next = { id: 'r-2' };
      (issueByIntent as jest.Mock).mockResolvedValue(stored);
      (successorOf as jest.Mock).mockResolvedValue(next);
      const out = await svc.reissue('a', TENANT, caller, 'p-1', reissueDto);
      expect(out).toEqual({ row: stored, next });
      expect(successorOf).toHaveBeenCalledWith(prisma, scope, 'r-1');
      expect(runIssueWrite).not.toHaveBeenCalled();
    });

    it('refuses to reissue an issue that was already superseded', async () => {
      const { svc, prisma } = setup();
      prisma.report_card_issues.findFirst.mockResolvedValue(prior);
      (successorOf as jest.Mock).mockResolvedValue({ id: 'later' });
      await expect(
        svc.reissue('a', TENANT, caller, 'p-1', reissueDto),
      ).rejects.toMatchObject({
        code: ErrorCode.REPORT_CARD_REISSUE_NOT_CURRENT,
      });
      expect(runIssueWrite).not.toHaveBeenCalled();
    });

    it('appends a linked version bound to the prior with a trimmed reason', async () => {
      const { svc, prisma } = setup();
      prisma.report_card_issues.findFirst.mockResolvedValue(prior);
      const out = await svc.reissue('actor', TENANT, caller, 'p-1', reissueDto);
      expect(loadReportCardSources).toHaveBeenCalledWith(prisma, scope, {
        studentId: 'stu',
        termId: 'term',
        classSectionId: 'sec',
      });
      expect(renderReportCard).toHaveBeenCalledWith(
        expect.objectContaining({ supersedesId: 'p-1' }),
      );
      expect(runIssueWrite).toHaveBeenCalledWith(
        prisma,
        expect.objectContaining({
          actorId: 'actor',
          scope,
          supersedesId: 'p-1',
          reason: 'wrong mark',
        }),
      );
      expect(out).toEqual({ row: { id: 'new' }, next: null });
    });
  });
});
