import { Prisma } from '@prisma/client';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  issueByIntent,
  resolveLearnerScope,
  runIssueWrite,
} from './report-card-issue-run.helper';
import { writeReportCardIssue } from './report-card-issue-write.helper';

jest.mock('./report-card-issue-write.helper', () => ({
  writeReportCardIssue: jest.fn(),
}));

const TENANT = 't-1';
const SCHOOL = 's-1';
const scope = { tenantId: TENANT, organizationId: SCHOOL };

function mkPrisma() {
  return {
    students: { findFirst: jest.fn() },
    report_card_issues: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
}

function known(code: string) {
  return new Prisma.PrismaClientKnownRequestError('x', {
    code,
    clientVersion: 'test',
  });
}

const input = {
  scope,
  intentId: 'i-1',
  intentDigest: 'dig',
  rendered: { contentDigest: 'cd' },
} as never;

describe('resolveLearnerScope', () => {
  it('queries the student by id and tenant and returns the school', async () => {
    const prisma = mkPrisma();
    prisma.students.findFirst.mockResolvedValue({ organization_id: SCHOOL });
    const out = await resolveLearnerScope(
      prisma as never,
      TENANT,
      { tenantWide: false, organizationIds: [SCHOOL] } as never,
      'stu',
    );
    expect(out).toEqual(scope);
    expect(prisma.students.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu', tenant_id: TENANT },
      select: { organization_id: true },
    });
  });

  it('answers 404 for an absent student', async () => {
    const prisma = mkPrisma();
    prisma.students.findFirst.mockResolvedValue(null);
    await expect(
      resolveLearnerScope(
        prisma as never,
        TENANT,
        { tenantWide: true, organizationIds: [] } as never,
        'stu',
      ),
    ).rejects.toMatchObject({ code: ErrorCode.RECORD_BOUNDARY_NOT_FOUND });
  });

  it('answers the same 404 for a student in another school', async () => {
    const prisma = mkPrisma();
    prisma.students.findFirst.mockResolvedValue({ organization_id: 'other' });
    await expect(
      resolveLearnerScope(
        prisma as never,
        TENANT,
        { tenantWide: false, organizationIds: [SCHOOL] } as never,
        'stu',
      ),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('issueByIntent', () => {
  it('returns null when no issue holds the intent, scoped by tenant and school', async () => {
    const prisma = mkPrisma();
    prisma.report_card_issues.findFirst.mockResolvedValue(null);
    expect(
      await issueByIntent(prisma as never, scope, 'i-1', 'dig'),
    ).toBeNull();
    expect(prisma.report_card_issues.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, organization_id: SCHOOL, intent_id: 'i-1' },
      }),
    );
  });

  it('replays the stored issue for the same digest', async () => {
    const prisma = mkPrisma();
    const row = { id: 'r', intent_digest: 'dig' };
    prisma.report_card_issues.findFirst.mockResolvedValue(row);
    expect(await issueByIntent(prisma as never, scope, 'i-1', 'dig')).toBe(row);
  });

  it('refuses a reused key carrying a different effect', async () => {
    const prisma = mkPrisma();
    prisma.report_card_issues.findFirst.mockResolvedValue({
      id: 'r',
      intent_digest: 'other',
    });
    await expect(
      issueByIntent(prisma as never, scope, 'i-1', 'dig'),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
  });
});

describe('runIssueWrite', () => {
  beforeEach(() => jest.clearAllMocks());

  it('runs the write in one serializable transaction', async () => {
    const prisma = mkPrisma();
    const tx = {};
    prisma.$transaction.mockImplementation((fn) => fn(tx));
    (writeReportCardIssue as jest.Mock).mockResolvedValue({ id: 'new' });
    expect(await runIssueWrite(prisma as never, input)).toEqual({ id: 'new' });
    expect(writeReportCardIssue).toHaveBeenCalledWith(tx, input);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });

  it('rethrows an error that is not a race', async () => {
    const prisma = mkPrisma();
    prisma.$transaction.mockRejectedValue(new Error('boom'));
    await expect(runIssueWrite(prisma as never, input)).rejects.toThrow('boom');
    expect(prisma.report_card_issues.findFirst).not.toHaveBeenCalled();
  });

  it('rethrows other Prisma codes', async () => {
    const prisma = mkPrisma();
    prisma.$transaction.mockRejectedValue(known('P2025'));
    await expect(runIssueWrite(prisma as never, input)).rejects.toBeDefined();
  });

  it('returns the intent winner after a lost unique race', async () => {
    const prisma = mkPrisma();
    prisma.$transaction.mockRejectedValue(known('P2002'));
    const row = { id: 'win', intent_digest: 'dig' };
    prisma.report_card_issues.findFirst.mockResolvedValue(row);
    expect(await runIssueWrite(prisma as never, input)).toBe(row);
  });

  it('returns the same-content winner after a serialization abort', async () => {
    const prisma = mkPrisma();
    prisma.$transaction.mockRejectedValue(known('P2034'));
    const row = { id: 'content-win' };
    prisma.report_card_issues.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(row);
    expect(await runIssueWrite(prisma as never, input)).toBe(row);
    expect(prisma.report_card_issues.findFirst).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          content_digest: 'cd',
        },
      }),
    );
  });

  it('re-runs once to raise the typed refusal when nobody won', async () => {
    const prisma = mkPrisma();
    const refusal = new Error('already issued');
    prisma.$transaction
      .mockRejectedValueOnce(known('P2002'))
      .mockRejectedValueOnce(refusal);
    prisma.report_card_issues.findFirst.mockResolvedValue(null);
    await expect(runIssueWrite(prisma as never, input)).rejects.toBe(refusal);
    expect(prisma.$transaction).toHaveBeenCalledTimes(2);
  });

  it('returns the re-run result when the race has cleared', async () => {
    const prisma = mkPrisma();
    prisma.$transaction
      .mockRejectedValueOnce(known('P2002'))
      .mockResolvedValueOnce({ id: 'second' });
    prisma.report_card_issues.findFirst.mockResolvedValue(null);
    expect(await runIssueWrite(prisma as never, input)).toEqual({
      id: 'second',
    });
  });
});
