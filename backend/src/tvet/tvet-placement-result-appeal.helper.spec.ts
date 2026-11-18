import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  openPlacementResultAppeal,
  resolvePlacementResultAppeal,
} from './tvet-placement-result-appeal.helper';

jest.mock('./tvet-placement-conflict.helper', () => ({
  assertAssessorIndependent: jest.fn().mockResolvedValue(undefined),
  logPlacementDenial: jest.fn(),
}));
jest.mock('./tvet-placement-outcome-rule.helper', () => ({
  evaluateCompletion: jest.fn(),
}));
import { assertAssessorIndependent } from './tvet-placement-conflict.helper';
import { evaluateCompletion } from './tvet-placement-outcome-rule.helper';

const TENANT = 't1';
const ACTOR = 'actor-1';
const scope = { tenantWide: false, organizationIds: ['org1'] };
const rowScope = {
  tenant_id: TENANT,
  organization_id: 'org1',
  placement_id: 'pl1',
};
const version = (over: Record<string, unknown> = {}) => ({
  id: 'v1',
  version_no: 1,
  outcome_id: 'out1',
  outcome_kind: 'incomplete',
  created_at: new Date(0),
  ...over,
});
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 't',
  });

function model() {
  return {
    findFirst: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
  };
}

function setup(policy = 'admitted') {
  const prisma: Record<string, any> = {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue({
        student_id: 'st1',
        students: { organization_id: 'org1' },
        student_program_enrollments: { program_id: 'prog1' },
      }),
    },
    placement_result_appeals: model(),
    placement_result_versions: model(),
  };
  prisma.$transaction = jest.fn((cb: (tx: unknown) => unknown) => cb(prisma));
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  const grants = { granted: jest.fn().mockResolvedValue(['*']) };
  const pol = { admits: jest.fn().mockResolvedValue(policy) };
  const deps = { prisma, audit, grants, policy: pol } as never;
  return { prisma, audit, grants, pol, deps };
}
const grantAll = (grants: { granted: jest.Mock }) =>
  grants.granted.mockResolvedValue([
    'placement.result.appeal.open',
    'placement.result.appeal.resolve',
  ]);

describe('openPlacementResultAppeal', () => {
  const input = { intent_id: 'i1', result_version_id: 'v1', grounds: 'unfair' };
  const call = (deps: never) =>
    openPlacementResultAppeal(deps, {
      placementId: 'pl1',
      tenantId: TENANT,
      actorId: ACTOR,
      input,
      organizationScope: scope,
    } as never);

  it('is denied without the capability and queries nothing further', async () => {
    const { prisma, grants, deps } = setup();
    grants.granted.mockResolvedValue([]);
    await expect(call(deps)).rejects.toBeDefined();
    expect(prisma.placement_result_appeals.findFirst).not.toHaveBeenCalled();
  });

  it('opens an appeal on the latest version and audits it in the same tx', async () => {
    const { prisma, audit, grants, deps } = setup();
    grantAll(grants);
    prisma.placement_result_versions.findFirst.mockResolvedValue(version());
    prisma.placement_result_appeals.create.mockResolvedValue({ id: 'ap1' });
    await expect(call(deps)).resolves.toEqual({ id: 'ap1' });
    expect(
      prisma.placement_result_appeals.create.mock.calls[0][0].data,
    ).toEqual({
      ...rowScope,
      result_version_id: 'v1',
      grounds: 'unfair',
      opened_by: ACTOR,
      intent_id: 'i1',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: TENANT, resourceId: 'ap1' }),
      { tx: prisma },
    );
  });

  it('refuses while no appeal policy admits it, and when the window closed', async () => {
    const a = setup('unconfigured');
    grantAll(a.grants);
    a.prisma.placement_result_versions.findFirst.mockResolvedValue(version());
    await expect(call(a.deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_POLICY_UNCONFIGURED,
    });
    const b = setup('window_closed');
    grantAll(b.grants);
    b.prisma.placement_result_versions.findFirst.mockResolvedValue(version());
    await expect(call(b.deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_WINDOW_CLOSED,
    });
  });

  it('is not-found for a result version outside the placement', async () => {
    const { grants, deps } = setup();
    grantAll(grants);
    await expect(call(deps)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses an appeal against a superseded version', async () => {
    const { prisma, grants, deps } = setup();
    grantAll(grants);
    prisma.placement_result_versions.findFirst
      .mockResolvedValueOnce(version())
      .mockResolvedValueOnce(version({ id: 'v2', version_no: 2 }));
    await expect(call(deps)).rejects.toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });
  });

  it('refuses a second appeal on the same version', async () => {
    const { prisma, grants, deps } = setup();
    grantAll(grants);
    prisma.placement_result_versions.findFirst.mockResolvedValue(version());
    prisma.placement_result_appeals.findFirst
      .mockResolvedValueOnce(null) // replay
      .mockResolvedValueOnce({ id: 'ap0' }); // existing
    await expect(call(deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_EXISTS,
      details: { appeal_id: 'ap0' },
    });
  });

  it('replays an identical intent without consulting the policy, refuses a different body', async () => {
    const { prisma, pol, grants, deps } = setup();
    grantAll(grants);
    prisma.placement_result_appeals.findFirst.mockResolvedValue({
      id: 'ap1',
      result_version_id: 'v1',
      grounds: 'unfair',
      opened_by: ACTOR,
    });
    await expect(call(deps)).resolves.toMatchObject({ id: 'ap1' });
    expect(pol.admits).not.toHaveBeenCalled();
    prisma.placement_result_appeals.findFirst.mockResolvedValue({
      id: 'ap1',
      result_version_id: 'v1',
      grounds: 'other',
      opened_by: ACTOR,
    });
    await expect(call(deps)).rejects.toBeInstanceOf(ConflictException);
  });

  it('resolves a lost create race to the winner, an exists refusal, or rethrows', async () => {
    const { prisma, grants, deps } = setup();
    grantAll(grants);
    prisma.placement_result_versions.findFirst.mockResolvedValue(version());
    prisma.placement_result_appeals.create.mockRejectedValue(unique());
    prisma.placement_result_appeals.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'apw', result_version_id: 'v1' });
    await expect(call(deps)).resolves.toMatchObject({ id: 'apw' });
    prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    await expect(call(deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_EXISTS,
      details: { appeal_id: null },
    });
    const boom = new Error('db');
    prisma.placement_result_appeals.create.mockRejectedValue(boom);
    await expect(call(deps)).rejects.toBe(boom);
  });
});

describe('resolvePlacementResultAppeal', () => {
  const upheld = {
    intent_id: 'i2',
    decision: 'upheld',
    reason: 'sound',
    base_result_version: 1,
  };
  const call = (deps: never, input: Record<string, unknown> = upheld) =>
    resolvePlacementResultAppeal(deps, {
      placementId: 'pl1',
      tenantId: TENANT,
      actorId: ACTOR,
      appealId: 'ap1',
      input,
      organizationScope: scope,
    } as never);

  /** appeal ap1 (opened by someone else) against v1; v1 is current. */
  function ready() {
    const s = setup();
    grantAll(s.grants);
    s.prisma.placement_result_appeals.findFirst.mockResolvedValue({
      id: 'ap1',
      result_version_id: 'v1',
      opened_by: 'appellant',
    });
    s.prisma.placement_result_versions.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) => {
        if (where.id === 'v1') return Promise.resolve(version());
        if (where.intent_id || where.appeal_id) return Promise.resolve(null);
        return Promise.resolve(version()); // current
      },
    );
    s.prisma.placement_result_versions.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'v2', ...data }),
    );
    return s;
  }

  beforeEach(() => {
    (assertAssessorIndependent as jest.Mock).mockClear();
    (evaluateCompletion as jest.Mock).mockReset();
  });

  it('is not-found for an unknown appeal or appealed version', async () => {
    const s = ready();
    s.prisma.placement_result_appeals.findFirst.mockResolvedValue(null);
    await expect(call(s.deps)).rejects.toBeInstanceOf(NotFoundException);
    const t = ready();
    t.prisma.placement_result_versions.findFirst.mockResolvedValue(null);
    await expect(call(t.deps)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('appends a superseding version for an upheld appeal, keeping the kind', async () => {
    const s = ready();
    const out = await call(s.deps);
    expect(
      s.prisma.placement_result_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      ...rowScope,
      version_no: 2,
      outcome_kind: 'incomplete',
      basis: 'appeal_resolution',
      appeal_id: 'ap1',
      appeal_decision: 'upheld',
      supersedes: 'v1',
      rule_snapshot: {},
      published_by: ACTOR,
    });
    expect(out).toMatchObject({ id: 'v2' });
    expect(assertAssessorIndependent).toHaveBeenCalledWith(
      s.prisma,
      TENANT,
      { id: 'pl1', studentId: 'st1' },
      ACTOR,
      'placement.outcome',
    );
  });

  it('refuses while the appeal policy names no resolving authority', async () => {
    const s = ready();
    s.pol.admits.mockResolvedValue('unconfigured');
    await expect(call(s.deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_POLICY_UNCONFIGURED,
    });
    expect(s.prisma.placement_result_versions.create).not.toHaveBeenCalled();
  });

  it('refuses a self-resolution by the appellant', async () => {
    const s = ready();
    s.prisma.placement_result_appeals.findFirst.mockResolvedValue({
      id: 'ap1',
      result_version_id: 'v1',
      opened_by: ACTOR,
    });
    await expect(call(s.deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_ACTOR_CONFLICTED,
    });
  });

  it('refuses an appeal that already has a resolving version', async () => {
    const s = ready();
    s.prisma.placement_result_versions.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id === 'v1' ? version() : where.appeal_id ? { id: 'v9' } : null,
        ),
    );
    await expect(call(s.deps)).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_APPEAL_NOT_OPEN,
      details: { result_version_id: 'v9' },
    });
  });

  it('requires a varied decision to change the outcome kind', async () => {
    const s = ready();
    const varied = { ...upheld, decision: 'varied' };
    await expect(
      call(s.deps, { ...varied, outcome_kind: null }),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      call(s.deps, { ...varied, outcome_kind: 'incomplete' }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('refuses a stale base version', async () => {
    const s = ready();
    await expect(
      call(s.deps, { ...upheld, base_result_version: 5 }),
    ).rejects.toMatchObject({ code: ErrorCode.WORKFLOW_VERSION_STALE });
  });

  it('refuses varying to completed while the assessment rule is unmet', async () => {
    const s = ready();
    (evaluateCompletion as jest.Mock).mockResolvedValue({
      gaps: ['practical'],
      snapshot: {},
    });
    await expect(
      call(s.deps, {
        ...upheld,
        decision: 'varied',
        outcome_kind: 'completed',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_OUTCOME_RULE_UNMET,
      details: { unmet: ['practical'] },
    });
    expect(evaluateCompletion).toHaveBeenCalledWith(s.prisma, {
      tenantId: TENANT,
      placementId: 'pl1',
      programId: 'prog1',
    });
  });

  it('snapshots the met rule when varying to completed', async () => {
    const s = ready();
    (evaluateCompletion as jest.Mock).mockResolvedValue({
      gaps: [],
      snapshot: { rule: 'r1' },
    });
    await call(s.deps, {
      ...upheld,
      decision: 'varied',
      outcome_kind: 'completed',
    });
    expect(
      s.prisma.placement_result_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      outcome_kind: 'completed',
      rule_snapshot: { rule: 'r1' },
    });
  });

  it('replays an identical intent and refuses a different body', async () => {
    const s = ready();
    const stored = {
      id: 'v2',
      appeal_id: 'ap1',
      appeal_decision: 'upheld',
      outcome_kind: 'incomplete',
      reason: 'sound',
      published_by: ACTOR,
    };
    s.prisma.placement_result_versions.findFirst.mockImplementation(
      ({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(
          where.id === 'v1' ? version() : where.intent_id ? stored : null,
        ),
    );
    await expect(call(s.deps)).resolves.toMatchObject({ id: 'v2' });
    expect(s.prisma.placement_result_versions.create).not.toHaveBeenCalled();
    await expect(
      call(s.deps, { ...upheld, reason: 'changed' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('resolves a lost append race to the winner or a stale refusal, else rethrows', async () => {
    const s = ready();
    s.prisma.placement_result_versions.create.mockRejectedValue(unique());
    const base =
      s.prisma.placement_result_versions.findFirst.getMockImplementation()!;
    let intentLookups = 0;
    s.prisma.placement_result_versions.findFirst.mockImplementation(
      (q: { where: Record<string, unknown> }) => {
        if (q.where.intent_id && ++intentLookups === 2) {
          return Promise.resolve({ id: 'vw', appeal_id: 'ap1' });
        }
        return base(q);
      },
    );
    await expect(call(s.deps)).resolves.toMatchObject({ id: 'vw' });
    s.prisma.placement_result_versions.findFirst.mockImplementation(base);
    await expect(call(s.deps)).rejects.toMatchObject({
      code: ErrorCode.WORKFLOW_VERSION_STALE,
    });
    const boom = new Error('db');
    s.prisma.placement_result_versions.create.mockRejectedValue(boom);
    await expect(call(s.deps)).rejects.toBe(boom);
  });
});
