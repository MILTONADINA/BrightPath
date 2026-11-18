import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  openPlacementResultAppeal,
  resolvePlacementResultAppeal,
} from './tvet-placement-result-appeal.helper';
import { assertPlacementCapability } from './tvet-placement-capability.guard';
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import { evaluateCompletion } from './tvet-placement-outcome-rule.helper';
import {
  assertAppealAdmitted,
  loadResultPlacement,
} from './tvet-placement-result-common.helper';

jest.mock('./tvet-placement-capability.guard', () => ({
  assertPlacementCapability: jest.fn(),
}));
jest.mock('./tvet-placement-conflict.helper', () => ({
  assertAssessorIndependent: jest.fn(),
  logPlacementDenial: jest.fn(),
}));
jest.mock('./tvet-placement-outcome-rule.helper', () => ({
  evaluateCompletion: jest.fn(),
}));
jest.mock('./tvet-placement-result-common.helper', () => ({
  ...jest.requireActual('./tvet-placement-result-common.helper'),
  assertAppealAdmitted: jest.fn(),
  loadResultPlacement: jest.fn(),
}));

const P = {
  id: 'pl-1',
  tenantId: 't1',
  organizationId: 'org-1',
  studentId: 'stu-1',
  programId: 'prog-1',
};
const WHERE = {
  tenant_id: 't1',
  organization_id: 'org-1',
  placement_id: 'pl-1',
};
const VERSION = {
  id: 'v1',
  version_no: 1,
  outcome_id: 'o1',
  outcome_kind: 'not_completed',
  created_at: new Date('2026-11-01T00:00:00Z'),
};
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('unique', {
    code: 'P2002',
    clientVersion: 'test',
  });
const codeOf = (e: unknown) =>
  (e as DomainException).getResponse() as { code?: string };

function makePrisma() {
  const prisma = {
    placement_result_appeals: { findFirst: jest.fn(), create: jest.fn() },
    placement_result_versions: { findFirst: jest.fn(), create: jest.fn() },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const deps = (prisma: ReturnType<typeof makePrisma>) => ({
  prisma: prisma as never,
  audit: { logAwait: jest.fn() } as never,
  grants: {} as never,
  policy: {} as never,
});
const caller = {
  tenantId: 't1',
  actorId: 'actor-1',
  organizationScope: undefined,
};

beforeEach(() => {
  jest.clearAllMocks();
  (loadResultPlacement as jest.Mock).mockResolvedValue(P);
});

describe('openPlacementResultAppeal', () => {
  const input = { intent_id: 'i1', result_version_id: 'v1', grounds: 'g' };
  const run = (prisma: ReturnType<typeof makePrisma>) =>
    openPlacementResultAppeal(deps(prisma), {
      placementId: 'pl-1',
      ...caller,
      input: input as never,
    });

  it('replays the stored appeal for the same intent and body', async () => {
    const prisma = makePrisma();
    const stored = {
      id: 'a1',
      result_version_id: 'v1',
      grounds: 'g',
      opened_by: 'actor-1',
    };
    prisma.placement_result_appeals.findFirst.mockResolvedValueOnce(stored);
    await expect(run(prisma)).resolves.toBe(stored);
    expect(prisma.placement_result_appeals.findFirst).toHaveBeenCalledWith({
      where: { ...WHERE, intent_id: 'i1' },
    });
    expect(assertPlacementCapability).toHaveBeenCalledWith(
      expect.anything(),
      { tenantId: 't1', actorId: 'actor-1', organizationId: 'org-1' },
      'placement.result.appeal.open',
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a reused intent with a different body', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValueOnce({
      result_version_id: 'v1',
      grounds: 'other',
      opened_by: 'actor-1',
    });
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });

  it('hides a result version outside the placement scope', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst.mockResolvedValue(null);
    await expect(run(prisma)).rejects.toBeInstanceOf(NotFoundException);
    expect(assertAppealAdmitted).not.toHaveBeenCalled();
  });

  it('refuses an appeal against a superseded version as stale', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst
      .mockResolvedValueOnce(VERSION)
      .mockResolvedValueOnce({ ...VERSION, id: 'v2', version_no: 2 });
    const err = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    expect(assertAppealAdmitted).toHaveBeenCalledWith(
      expect.anything(),
      'open',
      expect.objectContaining({ resultVersionId: 'v1', programId: 'prog-1' }),
    );
  });

  it('reports version 0 as current when no version exists any more', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst
      .mockResolvedValueOnce(VERSION)
      .mockResolvedValueOnce(null);
    const err = await run(prisma).catch((e: unknown) => e);
    expect((err as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });
  });

  it('refuses a second appeal against the same version', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'a-old' });
    prisma.placement_result_versions.findFirst.mockResolvedValue(VERSION);
    const err = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.PLACEMENT_APPEAL_EXISTS);
  });

  it('creates the appeal with an in-transaction audit row', async () => {
    const prisma = makePrisma();
    const d = deps(prisma);
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst.mockResolvedValue(VERSION);
    prisma.placement_result_appeals.create.mockResolvedValue({ id: 'a1' });
    await expect(
      openPlacementResultAppeal(d, {
        placementId: 'pl-1',
        ...caller,
        input: input as never,
      }),
    ).resolves.toEqual({ id: 'a1' });
    expect(prisma.placement_result_appeals.create).toHaveBeenCalledWith({
      data: {
        ...WHERE,
        result_version_id: 'v1',
        grounds: 'g',
        opened_by: 'actor-1',
        intent_id: 'i1',
      },
    });
    expect(
      (d.audit as unknown as { logAwait: jest.Mock }).logAwait,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceId: 'a1',
        resourceType: 'placement_result_appeal',
      }),
      { tx: prisma },
    );
  });

  it('on a unique race replays the winner of the same intent', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'a9', result_version_id: 'v1' });
    prisma.placement_result_versions.findFirst.mockResolvedValue(VERSION);
    prisma.placement_result_appeals.create.mockRejectedValue(unique());
    await expect(run(prisma)).resolves.toEqual({
      id: 'a9',
      result_version_id: 'v1',
    });
  });

  it('on a unique race without an intent row reports the existing appeal', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst.mockResolvedValue(VERSION);
    prisma.placement_result_appeals.create.mockRejectedValue(unique());
    const err = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.PLACEMENT_APPEAL_EXISTS);
  });

  it('rethrows any other write failure', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    prisma.placement_result_versions.findFirst.mockResolvedValue(VERSION);
    prisma.placement_result_appeals.create.mockRejectedValue(new Error('db'));
    await expect(run(prisma)).rejects.toThrow('db');
  });
});

describe('resolvePlacementResultAppeal', () => {
  const APPEAL = { id: 'a1', result_version_id: 'v1', opened_by: 'appellant' };
  const base = {
    intent_id: 'r1',
    decision: 'upheld',
    reason: 'why',
    base_result_version: 1,
  };
  const run = (
    prisma: ReturnType<typeof makePrisma>,
    input: Record<string, unknown> = base,
    actorId = 'actor-1',
  ) =>
    resolvePlacementResultAppeal(deps(prisma), {
      placementId: 'pl-1',
      appealId: 'a1',
      ...caller,
      actorId,
      input: input as never,
    });
  /** appeal lookup, appealed version, then intent replay, resolved, current. */
  const setup = (
    prisma: ReturnType<typeof makePrisma>,
    versions: unknown[],
  ) => {
    prisma.placement_result_appeals.findFirst.mockResolvedValue(APPEAL);
    const fv = prisma.placement_result_versions.findFirst;
    versions.forEach((v) => fv.mockResolvedValueOnce(v));
  };

  it('hides an unknown appeal and an unknown appealed version', async () => {
    const prisma = makePrisma();
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    await expect(run(prisma)).rejects.toBeInstanceOf(NotFoundException);
    prisma.placement_result_appeals.findFirst.mockResolvedValue(APPEAL);
    prisma.placement_result_versions.findFirst.mockResolvedValue(null);
    await expect(run(prisma)).rejects.toThrow('Result version not found');
  });

  it('replays a stored resolution and refuses a divergent one', async () => {
    const prisma = makePrisma();
    const stored = {
      appeal_id: 'a1',
      appeal_decision: 'upheld',
      outcome_kind: 'not_completed',
      reason: 'why',
      published_by: 'actor-1',
    };
    setup(prisma, [VERSION, stored]);
    await expect(run(prisma)).resolves.toBe(stored);
    setup(prisma, [VERSION, { ...stored, reason: 'other' }]);
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
  });

  it('refuses an already resolved appeal', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, { id: 'v2' }]);
    const err = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.PLACEMENT_APPEAL_NOT_OPEN);
  });

  it('refuses the appellant resolving their own appeal', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null]);
    const err = await run(prisma, base, 'appellant').catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.PLACEMENT_ACTOR_CONFLICTED);
    expect(assertAssessorIndependent).not.toHaveBeenCalled();
  });

  it('refuses a varied decision without a different outcome kind', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null]);
    await expect(
      run(prisma, {
        ...base,
        decision: 'varied',
        outcome_kind: 'not_completed',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    setup(prisma, [VERSION, null, null]);
    await expect(
      run(prisma, { ...base, decision: 'varied' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a stale base result version', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null, VERSION]);
    const err = await run(prisma, { ...base, base_result_version: 9 }).catch(
      (e: unknown) => e,
    );
    expect(codeOf(err).code).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
    setup(prisma, [VERSION, null, null, null]);
    const err2 = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err2).code).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
  });

  it('refuses varying to completed while the assessment rule is unmet', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null, VERSION]);
    (evaluateCompletion as jest.Mock).mockResolvedValue({
      gaps: ['hours'],
      snapshot: {},
    });
    const err = await run(prisma, {
      ...base,
      decision: 'varied',
      outcome_kind: 'completed',
    }).catch((e: unknown) => e);
    expect(codeOf(err).code).toBe(ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET);
    expect(prisma.placement_result_versions.create).not.toHaveBeenCalled();
  });

  it('appends a superseding varied version with the rule snapshot', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null, VERSION]);
    (evaluateCompletion as jest.Mock).mockResolvedValue({
      gaps: [],
      snapshot: { rule: 'r' },
    });
    prisma.placement_result_versions.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: 'v2', ...data }),
    );
    const out = await run(prisma, {
      ...base,
      decision: 'varied',
      outcome_kind: 'completed',
    });
    expect(out).toMatchObject({
      version_no: 2,
      outcome_kind: 'completed',
      basis: 'appeal_resolution',
      appeal_id: 'a1',
      rule_snapshot: { rule: 'r' },
      supersedes: 'v1',
      ...WHERE,
    });
    expect(assertAssessorIndependent).toHaveBeenCalledWith(
      prisma,
      't1',
      { id: 'pl-1', studentId: 'stu-1' },
      'actor-1',
      'placement.outcome',
    );
  });

  it('upholds with the appealed outcome kind and no snapshot', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null, VERSION]);
    prisma.placement_result_versions.create.mockImplementation(
      async ({ data }: { data: object }) => ({ id: 'v2', ...data }),
    );
    await expect(run(prisma)).resolves.toMatchObject({
      outcome_kind: 'not_completed',
      rule_snapshot: {},
    });
    expect(evaluateCompletion).not.toHaveBeenCalled();
  });

  it('on a unique race replays the same intent or reports staleness', async () => {
    const prisma = makePrisma();
    prisma.placement_result_versions.create.mockRejectedValue(unique());
    setup(prisma, [
      VERSION,
      null,
      null,
      VERSION,
      { id: 'v2', appeal_id: 'a1' },
    ]);
    await expect(run(prisma)).resolves.toEqual({ id: 'v2', appeal_id: 'a1' });

    setup(prisma, [VERSION, null, null, VERSION, null, { version_no: 3 }]);
    const err = await run(prisma).catch((e: unknown) => e);
    expect((err as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });

    setup(prisma, [VERSION, null, null, VERSION, null, null]);
    const err2 = await run(prisma).catch((e: unknown) => e);
    expect(codeOf(err2).code).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
  });

  it('rethrows any other write failure', async () => {
    const prisma = makePrisma();
    setup(prisma, [VERSION, null, null, VERSION]);
    prisma.placement_result_versions.create.mockRejectedValue(new Error('db'));
    await expect(run(prisma)).rejects.toThrow('db');
  });
});
