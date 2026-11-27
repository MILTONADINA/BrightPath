import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { routePlacementCase } from './tvet-placement-case-route.helper';
import {
  emitPlacementCaseSignal,
  loadPlacementForCase,
} from './tvet-placement-case-scope.helper';

jest.mock('./tvet-placement-case-scope.helper', () => ({
  ...jest.requireActual('./tvet-placement-case-scope.helper'),
  loadPlacementForCase: jest.fn(),
  emitPlacementCaseSignal: jest.fn(),
}));

const CASE = {
  id: 'c1',
  placement_id: 'pl-1',
  organization_id: 'org-1',
  kind: 'employer_outage',
  state: 'open',
  case_version: 1,
};
const INPUT = {
  intent_id: 'i1',
  base_case_version: 1,
  route: 'review',
  reason: 'r',
};
const codeOf = (e: unknown) =>
  ((e as DomainException).getResponse() as { code?: string }).code;

function makePrisma() {
  const prisma = {
    placement_cases: {
      findFirst: jest.fn().mockResolvedValue(CASE),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    placement_case_routes: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(async ({ data }: { data: object }) => ({
        id: 'route-1',
        ...data,
      })),
    },
    placement_outcomes: { findFirst: jest.fn() },
    $transaction: jest.fn(async (fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  return prisma;
}
const audit = { logAwait: jest.fn() };
const run = (
  prisma: ReturnType<typeof makePrisma>,
  input: Record<string, unknown> = INPUT,
  actorId = 'actor-1',
) =>
  routePlacementCase(prisma as never, audit as never, {} as never, {
    caseId: 'c1',
    tenantId: 't1',
    actorId,
    input: input as never,
  });

beforeEach(() => {
  jest.clearAllMocks();
  (loadPlacementForCase as jest.Mock).mockResolvedValue({
    organizationId: 'org-1',
  });
});

describe('routePlacementCase', () => {
  it('hides an unknown case and a case of another school', async () => {
    const prisma = makePrisma();
    prisma.placement_cases.findFirst.mockResolvedValueOnce(null);
    await expect(run(prisma)).rejects.toBeInstanceOf(NotFoundException);
    (loadPlacementForCase as jest.Mock).mockResolvedValue({
      organizationId: 'org-2',
    });
    await expect(run(prisma)).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.placement_case_routes.findFirst).not.toHaveBeenCalled();
    expect(loadPlacementForCase).toHaveBeenCalledWith(
      prisma,
      {},
      expect.objectContaining({
        capability: 'placement.case.route',
        capabilityScope: 'review',
        tenantId: 't1',
      }),
    );
  });

  it('replays an identical route and refuses a divergent reuse', async () => {
    const prisma = makePrisma();
    const stored = {
      route: 'review',
      base_case_version: 1,
      reason: 'r',
      outcome_id: null,
      closes_case: false,
      decided_by: 'actor-1',
    };
    prisma.placement_case_routes.findFirst.mockResolvedValueOnce(stored);
    await expect(run(prisma)).resolves.toBe(stored);
    prisma.placement_case_routes.findFirst.mockResolvedValueOnce({
      ...stored,
      decided_by: 'someone-else',
    });
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('refuses a closed case, a foreign route and a stale version', async () => {
    const prisma = makePrisma();
    prisma.placement_cases.findFirst.mockResolvedValueOnce({
      ...CASE,
      state: 'closed',
    });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_CASE_NOT_OPEN,
    );
    await expect(
      run(prisma, { ...INPUT, route: 'transfer' }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(
      codeOf(
        await run(prisma, { ...INPUT, base_case_version: 4 }).catch(
          (e: unknown) => e,
        ),
      ),
    ).toBe(ErrorCode.WORKFLOW_VERSION_STALE);
  });

  it('only a review may close, and never an unsafe placement', async () => {
    const prisma = makePrisma();
    prisma.placement_cases.findFirst.mockResolvedValueOnce({
      ...CASE,
      kind: 'unsafe_placement',
    });
    expect(
      codeOf(
        await run(prisma, { ...INPUT, close: true }).catch((e: unknown) => e),
      ),
    ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
    prisma.placement_cases.findFirst.mockResolvedValueOnce({
      ...CASE,
      kind: 'unsafe_placement',
    });
    expect(
      codeOf(
        await run(prisma, { ...INPUT, route: 'transfer', close: true }).catch(
          (e: unknown) => e,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_CASE_ROUTE_INVALID);
  });

  it('closes a reviewed case and signals the closure', async () => {
    const prisma = makePrisma();
    const row = await run(prisma, { ...INPUT, close: true });
    expect(row).toMatchObject({ closes_case: true, outcome_id: null });
    expect(prisma.placement_cases.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't1',
          organization_id: 'org-1',
          case_version: 1,
        }),
        data: expect.objectContaining({ state: 'closed' }),
      }),
    );
    expect(audit.logAwait.mock.calls[0][0].changes.event).toBe(
      'placement.recovery_closed',
    );
    expect(emitPlacementCaseSignal).toHaveBeenCalledWith(
      'closed',
      expect.objectContaining({ state: 'closed', route: 'review' }),
    );
  });

  it('routes without closing when no close is asked', async () => {
    const prisma = makePrisma();
    await run(prisma);
    expect(emitPlacementCaseSignal).toHaveBeenCalledWith(
      'routed',
      expect.objectContaining({ state: 'routed' }),
    );
  });

  it('requires an outcome exactly for explicit_incomplete', async () => {
    const prisma = makePrisma();
    await expect(
      run(prisma, { ...INPUT, route: 'explicit_incomplete' }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      run(prisma, { ...INPUT, outcome_id: 'o1' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses an outcome of another placement or a completion outcome', async () => {
    const prisma = makePrisma();
    const input = { ...INPUT, route: 'explicit_incomplete', outcome_id: 'o1' };
    prisma.placement_outcomes.findFirst.mockResolvedValueOnce(null);
    await expect(run(prisma, input)).rejects.toThrow(
      'outcome_id is not an outcome of this placement',
    );
    expect(prisma.placement_outcomes.findFirst).toHaveBeenCalledWith({
      where: { id: 'o1', tenant_id: 't1', placement_id: 'pl-1' },
      select: { outcome_kind: true },
    });
    prisma.placement_outcomes.findFirst.mockResolvedValueOnce({
      outcome_kind: 'completed',
    });
    expect(codeOf(await run(prisma, input).catch((e: unknown) => e))).toBe(
      ErrorCode.PLACEMENT_CASE_ROUTE_INVALID,
    );
  });

  it('links an incomplete outcome and closes the case', async () => {
    const prisma = makePrisma();
    prisma.placement_outcomes.findFirst.mockResolvedValueOnce({
      outcome_kind: 'incomplete',
    });
    const row = await run(prisma, {
      ...INPUT,
      route: 'explicit_incomplete',
      outcome_id: 'o1',
    });
    expect(row).toMatchObject({ outcome_id: 'o1', closes_case: true });
  });

  it('treats a lost compare-and-set as stale', async () => {
    const prisma = makePrisma();
    prisma.placement_cases.updateMany.mockResolvedValueOnce({ count: 0 });
    expect(codeOf(await run(prisma).catch((e: unknown) => e))).toBe(
      ErrorCode.WORKFLOW_VERSION_STALE,
    );
    expect(prisma.placement_case_routes.create).not.toHaveBeenCalled();
  });

  it('on a write race replays the winner of the same intent', async () => {
    const prisma = makePrisma();
    const winner = {
      route: 'review',
      base_case_version: 1,
      reason: 'r',
      outcome_id: null,
      closes_case: false,
      decided_by: 'actor-1',
    };
    prisma.placement_case_routes.create.mockRejectedValueOnce(new Error('p'));
    prisma.placement_case_routes.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(winner);
    await expect(run(prisma)).resolves.toBe(winner);
  });

  it('maps any other write failure to a retryable conflict', async () => {
    const prisma = makePrisma();
    prisma.placement_case_routes.create.mockRejectedValueOnce(new Error('p'));
    await expect(run(prisma)).rejects.toBeInstanceOf(ConflictException);
    expect(emitPlacementCaseSignal).not.toHaveBeenCalled();
  });
});
