import { ConflictException, NotFoundException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementAssessmentSubmissionDto } from './dto/placement-assessment.dto';
import { TvetPlacementAssessmentController } from './tvet-placement-assessment.controller';
import { TvetPlacementAssessmentService } from './tvet-placement-assessment.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const PLACEMENT = '11111111-1111-4111-8111-111111111111';
const SUPERVISOR = 'assessor-site';
const INSTITUTION = 'assessor-institution';
const LEARNER = 'learner-profile-1';

const schemaRow = {
  id: 'schema-1',
  schema_version: 2,
  accreditor_ref: 'accreditor-rule-2026-a',
  components: [
    {
      component_key: 'practical_skill',
      scale_kind: 'numeric',
      scale_values: null,
      scale_min: '0',
      scale_max: '5',
      required_roles: ['site_supervisor'],
    },
    {
      component_key: 'workplace_safety',
      scale_kind: 'categorical',
      scale_values: ['competent', 'not_yet_competent'],
      scale_min: null,
      scale_max: null,
      required_roles: ['site_supervisor', 'institution_assessor'],
    },
  ],
};

const SITE_SUBMISSION: PlacementAssessmentSubmissionDto = {
  intent_id: 'intent-assessment-site-01',
  schema_version: 2,
  role: 'site_supervisor',
  outcomes: [
    { component_key: 'practical_skill', outcome: '4' },
    { component_key: 'workplace_safety', outcome: 'competent' },
  ],
};
const INSTITUTION_SUBMISSION: PlacementAssessmentSubmissionDto = {
  intent_id: 'intent-assessment-inst-01',
  schema_version: 2,
  role: 'institution_assessor',
  outcomes: [{ component_key: 'workplace_safety', outcome: 'competent' }],
};

function request(sub: string): Request {
  return {
    user: { tenant_id: TENANT, sub },
    authorizedRoles: ['teacher'],
    authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
  } as unknown as Request;
}

describe('FR-011 immutable component outcomes by independently authorized assessors', () => {
  let controller: TvetPlacementAssessmentController;
  let audit: { logAwait: jest.Mock };
  let grants: { granted: jest.Mock };
  let prisma: {
    industry_attachments: { findFirst: jest.Mock };
    placement_assessment_schemas: { findFirst: jest.Mock };
    placement_assessment_components: {
      findMany: jest.Mock;
      createManyAndReturn: jest.Mock;
    };
    placement_conflict_declarations: { findMany: jest.Mock };
    students: { findFirst: jest.Mock };
    $transaction: jest.Mock;
  };

  async function build(source: PlacementGrantSource) {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetPlacementAssessmentController],
      providers: [
        TvetPlacementAssessmentService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: PlacementGrantSource, useValue: source },
      ],
    }).compile();
    controller = module.get(TvetPlacementAssessmentController);
  }

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    grants = {
      granted: jest.fn().mockResolvedValue(['placement.assessment.record']),
    };
    prisma = {
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({
          status: 'ongoing',
          student_id: 'stu-1',
          students: { organization_id: ORG },
          student_program_enrollments: { program_id: 'prog-1' },
        }),
      },
      placement_assessment_schemas: {
        findFirst: jest.fn().mockResolvedValue(schemaRow),
      },
      placement_assessment_components: {
        findMany: jest.fn().mockResolvedValue([]),
        createManyAndReturn: jest
          .fn()
          .mockImplementation(({ data }: { data: object[] }) =>
            Promise.resolve(data.map((d, i) => ({ id: `out-${i}`, ...d }))),
          ),
      },
      placement_conflict_declarations: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ profile_id: LEARNER }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    await build(grants);
  });

  it('FR-011 refuses with PLACEMENT.CAPABILITY.UNGRANTED while no grant source exists, asking per assessor role', async () => {
    await expect(
      controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
    ).resolves.toBeDefined();
    expect(grants.granted).toHaveBeenCalledWith({
      tenantId: TENANT,
      actorId: SUPERVISOR,
      organizationId: ORG,
      scope: 'site_supervisor',
    });

    await build(new DenyAllPlacementGrantSource());
    prisma.placement_assessment_components.createManyAndReturn.mockClear();
    await expect(
      controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });
    expect(
      prisma.placement_assessment_components.createManyAndReturn,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 refuses a single 0-100 supervisor score against a three-part schema, naming the missing components and roles', async () => {
    const err = await controller
      .record(
        PLACEMENT,
        {
          ...SITE_SUBMISSION,
          outcomes: [{ component_key: 'score', outcome: '85' }],
        },
        request(SUPERVISOR),
      )
      .catch((e: unknown) => e);

    expect(err).toMatchObject({
      code: 'PLACEMENT.SCHEMA.MISMATCH',
      response: {
        details: {
          missing_components: ['practical_skill', 'workplace_safety'],
          unknown_components: ['score'],
          required: [
            {
              component_key: 'practical_skill',
              required_roles: ['site_supervisor'],
            },
            {
              component_key: 'workplace_safety',
              required_roles: ['site_supervisor', 'institution_assessor'],
            },
          ],
        },
      },
    });
    expect(
      prisma.placement_assessment_components.createManyAndReturn,
    ).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-011 a role the schema does not require, a missing component, a duplicate and an out-of-scale outcome are each refused', async () => {
    const attempt = (patch: Partial<PlacementAssessmentSubmissionDto>) =>
      controller
        .record(
          PLACEMENT,
          { ...SITE_SUBMISSION, ...patch },
          request(SUPERVISOR),
        )
        .catch(
          (e: { response?: { details?: Record<string, string[]> } }) =>
            e.response?.details,
        );

    expect(await attempt({ role: 'peer_reviewer' })).toMatchObject({
      missing_components: [],
      unknown_components: ['practical_skill', 'workplace_safety'],
    });
    expect(
      await attempt({ outcomes: [SITE_SUBMISSION.outcomes[0]] }),
    ).toMatchObject({ missing_components: ['workplace_safety'] });
    expect(
      await attempt({
        outcomes: [...SITE_SUBMISSION.outcomes, SITE_SUBMISSION.outcomes[0]],
      }),
    ).toMatchObject({ duplicate_components: ['practical_skill'] });
    expect(
      await attempt({
        outcomes: [
          { component_key: 'practical_skill', outcome: '9' },
          { component_key: 'workplace_safety', outcome: 'maybe' },
        ],
      }),
    ).toMatchObject({
      invalid_outcomes: ['practical_skill', 'workplace_safety'],
    });
    expect(
      await attempt({
        outcomes: [
          { component_key: 'practical_skill', outcome: '4x' },
          { component_key: 'workplace_safety', outcome: 'competent' },
        ],
      }),
    ).toMatchObject({ invalid_outcomes: ['practical_skill'] });
    expect(
      prisma.placement_assessment_components.createManyAndReturn,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 each required role records its own immutable outcome rows; no score, weight or average is written or returned', async () => {
    const site = await controller.record(
      PLACEMENT,
      SITE_SUBMISSION,
      request(SUPERVISOR),
    );
    const institution = await controller.record(
      PLACEMENT,
      INSTITUTION_SUBMISSION,
      request(INSTITUTION),
    );

    const calls =
      prisma.placement_assessment_components.createManyAndReturn.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][0].data).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: ORG,
        placement_id: PLACEMENT,
        schema_id: 'schema-1',
        schema_version: 2,
        component_key: 'practical_skill',
        role: 'site_supervisor',
        assessor_id: SUPERVISOR,
        outcome: '4',
      }),
      expect.objectContaining({
        component_key: 'workplace_safety',
        role: 'site_supervisor',
        outcome: 'competent',
      }),
    ]);
    expect(calls[1][0].data).toEqual([
      expect.objectContaining({
        component_key: 'workplace_safety',
        role: 'institution_assessor',
        assessor_id: INSTITUTION,
      }),
    ]);
    expect(site.outcomes.map((o: { id: string }) => o.id)).toEqual([
      'out-0',
      'out-1',
    ]);
    expect(institution.schema_version).toBe(2);
    const serialized = JSON.stringify([site, institution]);
    expect(serialized).not.toMatch(/final_score|average|weight/);
    expect(audit.logAwait).toHaveBeenCalledTimes(2);
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'placement_assessment' }),
      { tx: prisma },
    );
  });

  it('FR-011 refuses a stale schema version, so an adjudication under a changed rule is not recorded', async () => {
    await expect(
      controller.record(
        PLACEMENT,
        { ...SITE_SUBMISSION, schema_version: 1 },
        request(SUPERVISOR),
      ),
    ).rejects.toMatchObject({
      code: 'WORKFLOW.VERSION.STALE',
      response: { details: { currentSchemaVersion: 2 } },
    });
    expect(
      prisma.placement_assessment_components.createManyAndReturn,
    ).not.toHaveBeenCalled();
  });

  it('FR-011 has no default schema: an unconfigured programme refuses with PLACEMENT.SCHEMA.UNCONFIGURED', async () => {
    prisma.placement_assessment_schemas.findFirst.mockResolvedValue(null);

    await expect(
      controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
    ).rejects.toMatchObject({ code: 'PLACEMENT.SCHEMA.UNCONFIGURED' });
  });

  describe('independence', () => {
    it('FR-011 the placement learner and a declared conflict cannot assess', async () => {
      await expect(
        controller.record(PLACEMENT, SITE_SUBMISSION, request(LEARNER)),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });

      prisma.placement_conflict_declarations.findMany.mockResolvedValue([
        { declared_actor_id: SUPERVISOR },
      ]);
      await expect(
        controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });
      expect(
        prisma.placement_assessment_components.createManyAndReturn,
      ).not.toHaveBeenCalled();
    });

    it('FR-011 one person cannot fill two assessor roles of the same component', async () => {
      prisma.placement_assessment_components.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            component_key: 'workplace_safety',
            role: 'site_supervisor',
            assessor_id: INSTITUTION,
          },
        ]);

      await expect(
        controller.record(
          PLACEMENT,
          INSTITUTION_SUBMISSION,
          request(INSTITUTION),
        ),
      ).rejects.toMatchObject({ code: 'PLACEMENT.ACTOR.CONFLICTED' });
      expect(
        prisma.placement_assessment_components.createManyAndReturn,
      ).not.toHaveBeenCalled();
    });

    it('FR-011 a role that already recorded a component of this schema cannot record it again', async () => {
      prisma.placement_assessment_components.findMany
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([
          {
            component_key: 'workplace_safety',
            role: 'institution_assessor',
            assessor_id: 'someone-else',
          },
        ]);

      await expect(
        controller.record(
          PLACEMENT,
          INSTITUTION_SUBMISSION,
          request(INSTITUTION),
        ),
      ).rejects.toMatchObject({ code: 'WORKFLOW.VERSION.STALE' });
    });
  });

  it('FR-011 a retried intent returns the stored outcomes; the same intent with another outcome is the idempotency conflict', async () => {
    const stored = SITE_SUBMISSION.outcomes.map((o, i) => ({
      id: `out-${i}`,
      ...o,
      role: 'site_supervisor',
      assessor_id: SUPERVISOR,
      schema_version: 2,
    }));
    prisma.placement_assessment_components.findMany.mockResolvedValue(stored);

    await expect(
      controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
    ).resolves.toEqual({ schema_version: 2, outcomes: stored });
    await expect(
      controller.record(
        PLACEMENT,
        {
          ...SITE_SUBMISSION,
          outcomes: [
            { component_key: 'practical_skill', outcome: '1' },
            { component_key: 'workplace_safety', outcome: 'competent' },
          ],
        },
        request(SUPERVISOR),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(
      prisma.placement_assessment_components.createManyAndReturn,
    ).not.toHaveBeenCalled();
  });

  it.each(['pending', 'approved', 'completed'])(
    'FR-011 a %s placement cannot be assessed',
    async (status) => {
      prisma.industry_attachments.findFirst.mockResolvedValue({
        status,
        student_id: 'stu-1',
        students: { organization_id: ORG },
        student_program_enrollments: { program_id: 'prog-1' },
      });

      await expect(
        controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
      ).rejects.toBeInstanceOf(ConflictException);
    },
  );

  it('FR-011 answers a placement in another school with the generic 404 before any grant lookup', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(null);
    grants.granted.mockClear();

    await expect(
      controller.record(PLACEMENT, SITE_SUBMISSION, request(SUPERVISOR)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(grants.granted).not.toHaveBeenCalled();
    expect(prisma.industry_attachments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PLACEMENT,
          tenant_id: TENANT,
          students: { organization_id: { in: [ORG] } },
        }),
      }),
    );
  });
});
