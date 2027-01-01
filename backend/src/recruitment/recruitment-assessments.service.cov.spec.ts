import { ErrorCode } from '../common/errors/error-codes';
import { reloadApplication } from './recruitment-application-write.helper';
import {
  RecruitmentAssessmentsService,
  ASSESSMENT_OPERATION,
} from './recruitment-assessments.service';
import { intentDigest } from './recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));

jest.mock('./recruitment-application-write.helper', () => ({
  reloadApplication: jest.fn(),
}));

const actor = { tenantId: 'tenant-1', userId: 'interviewer-1' } as never;
const dto = {
  intent_id: 'idem-test-1',
  criterion_version: 2,
  scores: { skill: 4 },
  notes: 'solid',
} as never;
const digest = intentDigest(ASSESSMENT_OPERATION, 'app-1', {
  criterion_version: 2,
  scores: { skill: 4 },
  notes: 'solid',
});
const row = (over: Record<string, unknown> = {}) => ({
  id: 'as-1',
  application_id: 'app-1',
  interviewer_user_id: actor.userId,
  criterion_version: 2,
  scores: { skill: 4 },
  notes_minimised: 'solid',
  recorded_at: new Date('2026-11-02T00:00:00.000Z'),
  digest,
  ...over,
});

function mk(txOver: Record<string, unknown> = {}) {
  const tx = {
    recruitment_assessments: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    recruitment_requisitions: { findFirst: jest.fn().mockResolvedValue(null) },
    ...txOver,
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
    recruitment_assessments: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  return {
    tx,
    prisma,
    service: new RecruitmentAssessmentsService(
      prisma as never,
      { logAwait: jest.fn() } as never,
    ),
  };
}

beforeEach(() => {
  (reloadApplication as jest.Mock)
    .mockReset()
    .mockResolvedValue({ organization_id: 'org-1', requisition_id: 'req-1' });
});

describe('RecruitmentAssessmentsService intent handling', () => {
  it('replays the stored scorecard for an identical prior intent', async () => {
    const m = mk();
    m.tx.recruitment_assessments.findFirst.mockResolvedValue(row());
    await expect(m.service.record(actor, 'app-1', dto)).resolves.toMatchObject({
      id: 'as-1',
      notes: 'solid',
      recorded_at: '2026-11-02T00:00:00.000Z',
    });
    expect(reloadApplication).not.toHaveBeenCalled();
  });

  it('conflicts when the intent was used for a different scorecard', async () => {
    const m = mk();
    m.tx.recruitment_assessments.findFirst.mockResolvedValue(
      row({ digest: 'other' }),
    );
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toMatchObject({
      code: ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    });
    m.tx.recruitment_assessments.findFirst.mockResolvedValue(
      row({ application_id: 'app-2' }),
    );
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toMatchObject({
      code: ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    });
  });

  it('404s when the application requisition has gone', async () => {
    const m = mk();
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    expect(
      m.tx.recruitment_requisitions.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: 'tenant-1',
      organization_id: 'org-1',
      id: 'req-1',
    });
  });
});

describe('RecruitmentAssessmentsService unique race', () => {
  const race = () => Object.assign(new Error('unique'), { code: 'P2002' });

  it('reports already-recorded when the race left no row for the intent', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValueOnce(race());
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toMatchObject({
      code: ErrorCode.RECRUITMENT_ASSESSMENT_ALREADY_RECORDED,
    });
  });

  it('conflicts when the race winner holds a different scorecard', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValueOnce(race());
    m.tx.recruitment_assessments.findFirst.mockResolvedValue(
      row({ digest: 'other' }),
    );
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toMatchObject({
      code: ErrorCode.RECRUITMENT_INTENT_CONFLICT,
    });
  });

  it('returns the winner when it is the same scorecard', async () => {
    const m = mk();
    m.prisma.$transaction.mockRejectedValueOnce(race());
    m.tx.recruitment_assessments.findFirst.mockResolvedValue(row());
    await expect(m.service.record(actor, 'app-1', dto)).resolves.toMatchObject({
      id: 'as-1',
      application_id: 'app-1',
    });
  });

  it('rethrows any other failure unchanged', async () => {
    const m = mk();
    const boom = Object.assign(new Error('db down'), { code: 'P1001' });
    m.prisma.$transaction.mockRejectedValue(boom);
    await expect(m.service.record(actor, 'app-1', dto)).rejects.toBe(boom);
  });
});
