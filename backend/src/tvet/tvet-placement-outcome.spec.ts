import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementOutcomeDto } from './dto/placement-outcome.dto';
import { completionRuleGaps } from './tvet-placement-outcome-rule.helper';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { TvetPlacementOutcomeController } from './tvet-placement-outcome.controller';
import { TvetPlacementOutcomeService } from './tvet-placement-outcome.service';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const DECIDER = 'decider-1';
const LEARNER = 'learner-profile-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const ENTRY = '22222222-2222-4222-8222-222222222222';
const COMPONENT_ROW = '33333333-3333-4333-8333-333333333333';

const EVIDENCE = [{ kind: 'log_entry' as const, id: ENTRY }];
const input = (
  patch: Partial<PlacementOutcomeDto> = {},
): PlacementOutcomeDto => ({
  intent_id: 'intent-placement-outcome-01',
  base_version: 4,
  outcome_kind: 'completed',
  reason: 'All approved components were assessed as competent',
  evidence_refs: EVIDENCE,
  ...patch,
});

const SCHEMA = {
  id: 'schema-1',
  schema_version: 2,
  accreditor_ref: 'accreditor-rule-2026-a',
  components: [
    {
      component_key: 'workplace_safety',
      scale_kind: 'categorical',
      scale_values: ['competent', 'not_yet_competent'],
      passing_values: ['competent'],
      scale_min: null,
      scale_max: null,
      passing_min: null,
      required_roles: ['site_supervisor', 'institution_assessor'],
    },
    {
      component_key: 'practical_skill',
      scale_kind: 'numeric',
      scale_values: null,
      passing_values: null,
      scale_min: '0',
      scale_max: '5',
      passing_min: '3',
      required_roles: ['site_supervisor'],
    },
  ],
};
const PASSING = [
  {
    component_key: 'workplace_safety',
    role: 'site_supervisor',
    outcome: 'competent',
  },
  {
    component_key: 'workplace_safety',
    role: 'institution_assessor',
    outcome: 'competent',
  },
  { component_key: 'practical_skill', role: 'site_supervisor', outcome: '4' },
];

function request(sub: string): Request {
  return {
    user: { tenant_id: TENANT, sub },
    authorizedRoles: ['principal'],
    authorizedRoleRows: [{ role: 'principal', organization_id: ORG }],
  } as unknown as Request;
}

describe('FR-012 reasoned, versioned, idempotent placement outcomes', () => {
  let controller: TvetPlacementOutcomeController;
  let audit: { logAwait: jest.Mock };
  let grants: { granted: jest.Mock };
  let prisma: {
    industry_attachments: { findFirst: jest.Mock; updateMany: jest.Mock };
    placement_outcomes: { findFirst: jest.Mock; create: jest.Mock };
    placement_conflict_declarations: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    attachment_logbooks: { count: jest.Mock };
    placement_assessment_components: { count: jest.Mock; findMany: jest.Mock };
    placement_assessment_schemas: { findFirst: jest.Mock };
    placement_starts: { findFirst: jest.Mock };
    placement_log_disputes: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };

  const placementRow = (status = 'ongoing', version = 4) => ({
    status,
    placement_version: version,
    student_id: 'stu-1',
    students: { organization_id: ORG },
    student_program_enrollments: { program_id: 'prog-1' },
  });

  async function build(source: PlacementGrantSource) {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetPlacementOutcomeController],
      providers: [
        TvetPlacementOutcomeService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: PlacementGrantSource, useValue: source },
      ],
    }).compile();
    controller = module.get(TvetPlacementOutcomeController);
  }

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    grants = {
      granted: jest.fn().mockResolvedValue(['placement.outcome.record']),
    };
    prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue(placementRow()),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      placement_outcomes: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'outcome-1' }),
      },
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ profile_id: LEARNER }),
      },
      attachment_logbooks: { count: jest.fn().mockResolvedValue(1) },
      placement_assessment_components: {
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue(PASSING),
      },
      placement_assessment_schemas: {
        findFirst: jest.fn().mockResolvedValue(SCHEMA),
      },
      placement_starts: {
        findFirst: jest.fn().mockResolvedValue({ id: 'start-1' }),
      },
      placement_log_disputes: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    await build(grants);
  });

  it('FR-012 refuses with PLACEMENT.CAPABILITY.UNGRANTED while no grant source exists and changes nothing', async () => {
    await build(new DenyAllPlacementGrantSource());

    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
  });

  it('FR-012 a passed end date with disputed log evidence yields no completed outcome, no status change and no grade', async () => {
    prisma.placement_log_disputes.findFirst.mockResolvedValueOnce({
      id: 'dispute-1',
    });

    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({
      code: 'PLACEMENT.OUTCOME.RULE_UNMET',
      response: {
        details: {
          unmet: [{ component_key: '*', role: null, reason: 'disputed_entry' }],
        },
      },
    });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
    // The decision never reads the placement's dates.
    const select =
      prisma.industry_attachments.findFirst.mock.calls[0][0].select;
    expect(select).not.toHaveProperty('end_date');
    expect(select).not.toHaveProperty('start_date');
  });

  it('FR-012 completed is refused when an approved component has no recorded outcome from a required role', async () => {
    prisma.placement_assessment_components.findMany.mockResolvedValue(
      PASSING.slice(0, 2),
    );

    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({
      code: 'PLACEMENT.OUTCOME.RULE_UNMET',
      response: {
        details: {
          unmet: [
            {
              component_key: 'practical_skill',
              role: 'site_supervisor',
              reason: 'missing_outcome',
            },
          ],
        },
      },
    });
  });

  it('FR-012 completed is refused with no approved schema (no default rule) and for a placement that never started', async () => {
    prisma.placement_assessment_schemas.findFirst.mockResolvedValueOnce(null);
    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.SCHEMA.UNCONFIGURED' });

    prisma.placement_starts.findFirst.mockResolvedValueOnce(null);
    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({
      response: {
        details: {
          unmet: [{ component_key: '*', role: null, reason: 'not_started' }],
        },
      },
    });
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
  });

  it('FR-012 the schema rule alone derives the gaps: not passing, no pass rule and missing outcomes', () => {
    const components = [
      ...SCHEMA.components,
      {
        ...SCHEMA.components[0],
        component_key: 'portfolio',
        passing_values: null,
        required_roles: ['institution_assessor'],
      },
    ];
    const gaps = completionRuleGaps(components, [
      {
        component_key: 'workplace_safety',
        role: 'site_supervisor',
        outcome: 'not_yet_competent',
      },
      {
        component_key: 'practical_skill',
        role: 'site_supervisor',
        outcome: '2.99',
      },
      {
        component_key: 'portfolio',
        role: 'institution_assessor',
        outcome: 'competent',
      },
    ]);

    expect(gaps).toEqual([
      {
        component_key: 'workplace_safety',
        role: 'site_supervisor',
        reason: 'not_passing',
      },
      {
        component_key: 'workplace_safety',
        role: 'institution_assessor',
        reason: 'missing_outcome',
      },
      {
        component_key: 'practical_skill',
        role: 'site_supervisor',
        reason: 'not_passing',
      },
      {
        component_key: 'portfolio',
        role: 'institution_assessor',
        reason: 'no_pass_rule',
      },
    ]);
    expect(completionRuleGaps(SCHEMA.components, PASSING)).toEqual([]);
  });

  it('FR-012 records completed when the approved rule is met: one outcome, a version-guarded status flip and audit in one transaction, no score written', async () => {
    const res = await controller.record(PLACEMENT, input(), request(DECIDER));

    expect(res).toEqual({ id: 'outcome-1' });
    expect(grants.granted).toHaveBeenCalledWith({
      tenantId: TENANT,
      actorId: DECIDER,
      organizationId: ORG,
      scope: 'completed',
    });
    expect(prisma.industry_attachments.updateMany).toHaveBeenCalledWith({
      where: {
        id: PLACEMENT,
        tenant_id: TENANT,
        status: { in: ['ongoing'] },
        placement_version: 4,
        students: { organization_id: { in: [ORG] } },
        student_program_enrollments: {
          programs: { organization_id: { in: [ORG] } },
        },
      },
      data: {
        status: 'completed',
        under_review: false,
        placement_version: { increment: 1 },
      },
    });
    const data = prisma.placement_outcomes.create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      placement_id: PLACEMENT,
      outcome_kind: 'completed',
      base_version: 4,
      reason: input().reason,
      evidence_refs: [{ kind: 'log_entry', id: ENTRY }],
      schema_version: 2,
      decided_by: DECIDER,
      intent_id: 'intent-placement-outcome-01',
    });
    expect(
      prisma.industry_attachments.updateMany.mock.calls[0][0].data,
    ).not.toHaveProperty('final_score');
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'industry_attachment',
        changes: expect.objectContaining({
          decision: 'completed',
          outcome_id: 'outcome-1',
        }),
      }),
      { tx: prisma },
    );
  });

  it.each([
    ['incomplete', 'ongoing', ['ongoing', 'suspended']],
    ['suspended', 'ongoing', ['ongoing']],
    ['terminated', 'suspended', ['ongoing', 'suspended']],
  ])(
    'FR-012 records an explicit %s decision from a %s placement with its reason and without the completion rule',
    async (kind, from, allowedFrom) => {
      prisma.industry_attachments.findFirst.mockResolvedValue(
        placementRow(from),
      );
      prisma.placement_assessment_schemas.findFirst.mockResolvedValue(null);

      await controller.record(
        PLACEMENT,
        input({
          outcome_kind: kind as PlacementOutcomeDto['outcome_kind'],
          evidence_refs: [],
          reason: 'Learner left the programme early',
        }),
        request(DECIDER),
      );

      expect(
        prisma.industry_attachments.updateMany.mock.calls[0][0],
      ).toMatchObject({
        where: { status: { in: allowedFrom }, placement_version: 4 },
        data: { status: kind },
      });
      expect(
        prisma.placement_outcomes.create.mock.calls[0][0].data,
      ).toMatchObject({
        outcome_kind: kind,
        schema_version: null,
        rule_snapshot: {},
      });
    },
  );

  it('FR-012 replaying an intent returns the stored decision and creates no second outcome; another body is the idempotency conflict', async () => {
    const stored = {
      id: 'outcome-1',
      outcome_kind: 'completed',
      base_version: 4,
      reason: input().reason,
      decided_by: DECIDER,
      evidence_refs: [{ kind: 'log_entry', id: ENTRY }],
    };
    prisma.placement_outcomes.findFirst.mockResolvedValue(stored);

    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).resolves.toBe(stored);
    await expect(
      controller.record(
        PLACEMENT,
        input({ outcome_kind: 'terminated' }),
        request(DECIDER),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it.each(['completed', 'incomplete', 'terminated'])(
    'FR-012 a %s placement answers a new intent with PLACEMENT.OUTCOME.EXISTS naming the recorded outcome',
    async (status) => {
      prisma.industry_attachments.findFirst.mockResolvedValue(
        placementRow(status, 5),
      );
      prisma.placement_outcomes.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'outcome-0', outcome_kind: status });

      await expect(
        controller.record(
          PLACEMENT,
          input({ intent_id: 'intent-placement-outcome-02' }),
          request(DECIDER),
        ),
      ).rejects.toMatchObject({
        code: 'PLACEMENT.OUTCOME.EXISTS',
        response: {
          details: { outcome_id: 'outcome-0', outcome_kind: status },
        },
      });
      expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
    },
  );

  it('FR-012 refuses a stale base version, and a concurrent flip at the guarded update, with WORKFLOW.VERSION.STALE', async () => {
    await expect(
      controller.record(
        PLACEMENT,
        input({ base_version: 3 }),
        request(DECIDER),
      ),
    ).rejects.toMatchObject({
      code: 'WORKFLOW.VERSION.STALE',
      response: { details: { currentVersion: 4 } },
    });

    prisma.industry_attachments.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
  });

  it.each(['pending', 'approved'])(
    'FR-012 a %s placement cannot receive an outcome',
    async (status) => {
      prisma.industry_attachments.findFirst.mockResolvedValue(
        placementRow(status),
      );

      await expect(
        controller.record(PLACEMENT, input(), request(DECIDER)),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('FR-012 a completed outcome needs evidence and every reference must belong to this placement', async () => {
    await expect(
      controller.record(
        PLACEMENT,
        input({ evidence_refs: [] }),
        request(DECIDER),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      controller.record(
        PLACEMENT,
        input({
          outcome_kind: 'terminated',
          evidence_refs: [{ kind: 'assessment_component', id: COMPONENT_ROW }],
        }),
        request(DECIDER),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.placement_assessment_components.count).toHaveBeenCalledWith({
      where: {
        id: { in: [COMPONENT_ROW] },
        tenant_id: TENANT,
        placement_id: PLACEMENT,
      },
    });
    expect(prisma.placement_outcomes.create).not.toHaveBeenCalled();
  });

  it('FR-012 the learner and a declared conflict cannot decide the outcome', async () => {
    await expect(
      controller.record(PLACEMENT, input(), request(LEARNER)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

    prisma.placement_conflict_declarations.findMany.mockResolvedValue([
      { declared_actor_id: DECIDER },
    ]);
    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });
    expect(prisma.industry_attachments.updateMany).not.toHaveBeenCalled();
  });

  it('FR-012 answers a placement in another school with the generic 404 before any grant lookup', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    grants.granted.mockClear();

    await expect(
      controller.record(PLACEMENT, input(), request(DECIDER)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(grants.granted).not.toHaveBeenCalled();
  });

  it('FR-012 no TVET source file sets a placement to completed outside the outcome transition', () => {
    const dir = __dirname;
    const offenders = readdirSync(dir)
      .filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'))
      .filter((f) =>
        /status:\s*'completed'|status:\s*"completed"/.test(
          readFileSync(join(dir, f), 'utf8'),
        ),
      );

    expect(offenders).toEqual([]);
  });
});
