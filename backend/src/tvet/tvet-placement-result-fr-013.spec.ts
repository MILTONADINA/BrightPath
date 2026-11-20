import { BadRequestException, ConflictException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementResultPublishDto } from './dto/placement-result.dto';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { TvetPlacementResultAppealController } from './tvet-placement-result-appeal.controller';
import {
  PlacementAppealPolicySource,
  UnconfiguredPlacementAppealPolicySource,
} from './tvet-placement-result-policy';
import { readProjectablePlacementResult } from './tvet-placement-result-read.helper';
import { TvetPlacementResultController } from './tvet-placement-result.controller';
import { TvetPlacementResultService } from './tvet-placement-result.service';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const PUBLISHER = 'publisher-1';
const APPELLANT = 'appellant-1';
const RESOLVER = 'resolver-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const OUTCOME = '22222222-2222-4222-8222-222222222222';
const OUTCOME_2 = '33333333-3333-4333-8333-333333333333';
const KEY = 'idem-key-0001';

type Row = Record<string, unknown>;

/** Minimal in-memory table honouring the predicates and unique keys this feature uses. */
function table(uniques: string[][]) {
  const rows: Row[] = [];
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([k, v]) => {
      if (v !== null && typeof v === 'object' && 'lt' in (v as Row)) {
        return (row[k] as number) < ((v as Row).lt as number);
      }
      return row[k] === v;
    });
  const sorted = (orderBy?: Row) => {
    const copy = [...rows];
    const key = orderBy ? Object.keys(orderBy)[0] : undefined;
    if (key) {
      copy.sort((a, b) =>
        (a[key] as number | Date) < (b[key] as number | Date) ? 1 : -1,
      );
    }
    return copy;
  };
  let seq = 0;
  return {
    rows,
    findFirst: jest.fn(
      async (q: { where?: Row; orderBy?: Row }) =>
        sorted(q.orderBy).find((r) => matches(r, q.where)) ?? null,
    ),
    findMany: jest.fn(
      async (q: { where?: Row; orderBy?: Row; take?: number }) =>
        sorted(q.orderBy)
          .filter((r) => matches(r, q.where))
          .slice(0, q.take ?? 1000),
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      const row: Row = {
        id: `row-${++seq}`,
        created_at: new Date(Date.UTC(2026, 10, 1, 0, seq)),
        supersedes: null,
        appeal_id: null,
        appeal_decision: null,
        ...data,
      };
      for (const cols of uniques) {
        if (
          rows.some((r) => cols.every((c) => r[c] !== null && r[c] === row[c]))
        ) {
          throw new Prisma.PrismaClientKnownRequestError('unique', {
            code: 'P2002',
            clientVersion: 'test',
          });
        }
      }
      rows.push(row);
      return row;
    }),
  };
}

function request(sub: string): Request {
  return {
    user: { tenant_id: TENANT, sub },
    authorizedRoles: ['principal'],
    authorizedRoleRows: [{ role: 'principal', organization_id: ORG }],
  } as unknown as Request;
}

const publish = (
  patch: Partial<PlacementResultPublishDto> = {},
): PlacementResultPublishDto => ({
  intent_id: 'intent-result-01',
  outcome_id: OUTCOME,
  base_result_version: 0,
  reason: 'Published after the outcome decision',
  ...patch,
});

describe('FR-013 published, appealable placement result versions', () => {
  let results: TvetPlacementResultController;
  let appeals: TvetPlacementResultAppealController;
  let audit: { logAwait: jest.Mock };
  let grants: { granted: jest.Mock };
  let policy: { admits: jest.Mock };
  let prisma: {
    industry_attachments: {
      findFirst: jest.Mock;
      update: jest.Mock;
      updateMany: jest.Mock;
    };
    placement_outcomes: ReturnType<typeof table>;
    placement_result_versions: ReturnType<typeof table>;
    placement_result_appeals: ReturnType<typeof table>;
    placement_conflict_declarations: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };

  async function build(
    source: PlacementGrantSource,
    appealPolicy: PlacementAppealPolicySource,
  ) {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [
        TvetPlacementResultController,
        TvetPlacementResultAppealController,
      ],
      providers: [
        TvetPlacementResultService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: PlacementGrantSource, useValue: source },
        { provide: PlacementAppealPolicySource, useValue: appealPolicy },
      ],
    }).compile();
    results = module.get(TvetPlacementResultController);
    appeals = module.get(TvetPlacementResultAppealController);
  }

  const scope = {
    tenant_id: TENANT,
    organization_id: ORG,
    placement_id: PLACEMENT,
  };

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    grants = {
      granted: jest
        .fn()
        .mockResolvedValue([
          'placement.result.publish',
          'placement.result.appeal.open',
          'placement.result.appeal.resolve',
        ]),
    };
    policy = { admits: jest.fn().mockResolvedValue('admitted') };
    prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({
          student_id: 'stu-1',
          students: { organization_id: ORG },
          student_program_enrollments: { program_id: 'prog-1' },
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
      },
      placement_outcomes: table([]),
      placement_result_versions: table([
        ['tenant_id', 'placement_id', 'version_no'],
        ['tenant_id', 'placement_id', 'intent_id'],
        ['tenant_id', 'appeal_id'],
      ]),
      placement_result_appeals: table([
        ['tenant_id', 'placement_id', 'intent_id'],
        ['tenant_id', 'result_version_id'],
      ]),
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ profile_id: 'learner-1' }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    prisma.placement_outcomes.rows.push({
      id: OUTCOME,
      ...scope,
      outcome_kind: 'incomplete',
      created_at: new Date(Date.UTC(2026, 9, 1)),
    });
    await build(grants, policy);
  });

  const projectable = () =>
    readProjectablePlacementResult(prisma as unknown as PrismaService, {
      tenantId: TENANT,
      organizationId: ORG,
      placementId: PLACEMENT,
    });

  it('FR-013 refuses publication with PLACEMENT.CAPABILITY.UNGRANTED while no grant source exists', async () => {
    await build(new DenyAllPlacementGrantSource(), policy);
    await expect(
      results.publish(PLACEMENT, publish(), request(PUBLISHER), KEY),
    ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });
    expect(prisma.placement_result_versions.create).not.toHaveBeenCalled();
  });

  it('FR-013 requires the Idempotency-Key header', () => {
    expect(() =>
      results.publish(PLACEMENT, publish(), request(PUBLISHER), undefined),
    ).toThrow(BadRequestException);
  });

  it('FR-013 publishes version 1 with an in-transaction audit row and makes it projectable', async () => {
    expect(await projectable()).toBeNull();
    const v = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    expect(v).toMatchObject({
      version_no: 1,
      basis: 'publication',
      supersedes: null,
      outcome_kind: 'incomplete',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'placement_result_version',
        resourceId: v.id,
      }),
      { tx: prisma },
    );
    expect(await projectable()).toMatchObject({ id: v.id });
    // The publication path never writes the placement or its legacy final_score.
    expect(prisma.industry_attachments.update).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-013 replay returns the same version and never creates a second one', async () => {
    const first = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    const again = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    expect(again).toBe(first);
    expect(prisma.placement_result_versions.rows).toHaveLength(1);
    await expect(
      results.publish(
        PLACEMENT,
        publish({ reason: 'different' }),
        request(PUBLISHER),
        KEY,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('FR-013 a second publication of the same outcome under a new intent is refused', async () => {
    await results.publish(PLACEMENT, publish(), request(PUBLISHER), KEY);
    await expect(
      results.publish(
        PLACEMENT,
        publish({ intent_id: 'intent-result-02', base_result_version: 1 }),
        request(PUBLISHER),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.RESULT.ALREADY_PUBLISHED' });
  });

  it('FR-013 a stale base result version is refused with WORKFLOW.VERSION.STALE and writes nothing', async () => {
    await expect(
      results.publish(
        PLACEMENT,
        publish({ base_result_version: 3 }),
        request(PUBLISHER),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });
    expect(prisma.placement_result_versions.rows).toHaveLength(0);
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-013 only the latest outcome may be published, and a newer unpublished outcome hides the old version from the projection', async () => {
    await results.publish(PLACEMENT, publish(), request(PUBLISHER), KEY);
    prisma.placement_outcomes.rows.push({
      id: OUTCOME_2,
      ...scope,
      outcome_kind: 'terminated',
      created_at: new Date(Date.UTC(2026, 9, 5)),
    });
    expect(await projectable()).toBeNull();
    await expect(
      results.publish(
        PLACEMENT,
        publish({ intent_id: 'intent-old', base_result_version: 1 }),
        request(PUBLISHER),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.RESULT.OUTCOME_SUPERSEDED' });
    const v2 = await results.publish(
      PLACEMENT,
      publish({
        intent_id: 'intent-new',
        outcome_id: OUTCOME_2,
        base_result_version: 1,
      }),
      request(PUBLISHER),
      KEY,
    );
    const v1 = prisma.placement_result_versions.rows[0];
    expect(v2).toMatchObject({
      version_no: 2,
      supersedes: v1.id,
      outcome_kind: 'terminated',
    });
    // History is immutable: v1 is untouched.
    expect(v1).toMatchObject({ version_no: 1, outcome_kind: 'incomplete' });
    expect(await projectable()).toMatchObject({ id: v2.id });
  });

  it('FR-013 appeals are refused with PLACEMENT.APPEAL.POLICY_UNCONFIGURED while no appeal policy exists', async () => {
    const v = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    await build(grants, new UnconfiguredPlacementAppealPolicySource());
    await expect(
      appeals.open(
        PLACEMENT,
        { intent_id: 'appeal-1', result_version_id: v.id, grounds: 'g' },
        request(APPELLANT),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.APPEAL.POLICY_UNCONFIGURED' });
    expect(prisma.placement_result_appeals.create).not.toHaveBeenCalled();
    expect(await projectable()).toMatchObject({ id: v.id });
  });

  it('FR-013 an open appeal withdraws the result from the projection and blocks a new publication; only a superseding resolution restores it', async () => {
    const v1 = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    const appeal = await appeals.open(
      PLACEMENT,
      {
        intent_id: 'appeal-1',
        result_version_id: v1.id,
        grounds: 'Evidence was misread',
      },
      request(APPELLANT),
      KEY,
    );
    const replayed = await appeals.open(
      PLACEMENT,
      {
        intent_id: 'appeal-1',
        result_version_id: v1.id,
        grounds: 'Evidence was misread',
      },
      request(APPELLANT),
      KEY,
    );
    expect(replayed).toBe(appeal);
    expect(await projectable()).toBeNull();

    prisma.placement_outcomes.rows.push({
      id: OUTCOME_2,
      ...scope,
      outcome_kind: 'terminated',
      created_at: new Date(Date.UTC(2026, 9, 9)),
    });
    await expect(
      results.publish(
        PLACEMENT,
        publish({
          intent_id: 'x',
          outcome_id: OUTCOME_2,
          base_result_version: 1,
        }),
        request(PUBLISHER),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.RESULT.APPEAL_PENDING' });
    prisma.placement_outcomes.rows.pop();

    await expect(
      appeals.resolve(
        PLACEMENT,
        appeal.id,
        {
          intent_id: 'res-1',
          base_result_version: 1,
          decision: 'upheld',
          reason: 'r',
        },
        request(APPELLANT),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    const v2 = await appeals.resolve(
      PLACEMENT,
      appeal.id,
      {
        intent_id: 'res-1',
        base_result_version: 1,
        decision: 'varied',
        outcome_kind: 'terminated',
        reason: 'Varied on review',
      },
      request(RESOLVER),
      KEY,
    );
    expect(v2).toMatchObject({
      version_no: 2,
      basis: 'appeal_resolution',
      appeal_id: appeal.id,
      appeal_decision: 'varied',
      outcome_kind: 'terminated',
      supersedes: v1.id,
    });
    expect(await projectable()).toMatchObject({ id: v2.id });

    await expect(
      appeals.resolve(
        PLACEMENT,
        appeal.id,
        {
          intent_id: 'res-2',
          base_result_version: 2,
          decision: 'upheld',
          reason: 'again',
        },
        request(RESOLVER),
        KEY,
      ),
    ).rejects.toMatchObject({ code: 'PLACEMENT.APPEAL.NOT_OPEN' });
    expect(prisma.placement_result_versions.rows).toHaveLength(2);
  });

  it('BP-BLUEPRINT-0622-001 FR-013 only a published appealable version is projected; replay creates no outcome; history is immutable with supersession links', async () => {
    // Nothing is projectable before publication.
    expect(await projectable()).toBeNull();
    const v1 = await results.publish(
      PLACEMENT,
      publish(),
      request(PUBLISHER),
      KEY,
    );
    const snapshot = { ...prisma.placement_result_versions.rows[0] };
    expect(await projectable()).toMatchObject({ id: v1.id, version_no: 1 });

    // Replay returns the very same version and creates nothing else.
    expect(
      await results.publish(PLACEMENT, publish(), request(PUBLISHER), KEY),
    ).toBe(v1);
    expect(prisma.placement_result_versions.rows).toHaveLength(1);
    expect(prisma.placement_outcomes.rows).toHaveLength(1);

    // The result is appealable: an open appeal withdraws it from the projection.
    const appeal = await appeals.open(
      PLACEMENT,
      {
        intent_id: 'appeal-fr13',
        result_version_id: v1.id,
        grounds: 'Evidence was misread',
      },
      request(APPELLANT),
      KEY,
    );
    expect(await projectable()).toBeNull();

    // Resolution appends a superseding version; v1 is never rewritten.
    const v2 = await appeals.resolve(
      PLACEMENT,
      appeal.id,
      {
        intent_id: 'res-fr13',
        base_result_version: 1,
        decision: 'varied',
        outcome_kind: 'terminated',
        reason: 'Varied on review',
      },
      request(RESOLVER),
      KEY,
    );
    expect(v2).toMatchObject({
      version_no: 2,
      supersedes: v1.id,
      basis: 'appeal_resolution',
    });
    expect(prisma.placement_result_versions.rows[0]).toEqual(snapshot);
    expect(prisma.placement_result_versions.rows).toHaveLength(2);
    expect(await projectable()).toMatchObject({ id: v2.id });
    // The legacy placement row is never written by the result path.
    expect(prisma.industry_attachments.update).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });
});
