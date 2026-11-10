import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { PlacementAssessmentSchemaDto } from './dto/placement-assessment-schema.dto';
import { assessmentSchemaProblems } from './tvet-placement-assessment-schema.helper';
import { TvetPlacementAssessmentSchemaController } from './tvet-placement-assessment-schema.controller';
import { TvetPlacementAssessmentSchemaService } from './tvet-placement-assessment-schema.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';

const TENANT = 'tenant-a';
const ORG = 'org-1';
const ACTOR = 'actor-1';
const PROGRAM = '11111111-1111-4111-8111-111111111111';
const PLACEMENT = '22222222-2222-4222-8222-222222222222';

const SAFETY = {
  component_key: 'workplace_safety',
  label: 'Workplace safety',
  scale_kind: 'categorical' as const,
  scale_values: ['competent', 'not_yet_competent'],
  passing_values: ['competent'],
  required_roles: ['site_supervisor', 'institution_assessor'],
};
const PRACTICE = {
  component_key: 'practical_skill',
  label: 'Practical skill',
  scale_kind: 'numeric' as const,
  scale_min: '0',
  scale_max: '5',
  passing_min: '3',
  required_roles: ['site_supervisor'],
};
const INPUT: PlacementAssessmentSchemaDto = {
  intent_id: 'intent-assessment-schema-01',
  schema_version: 1,
  accreditor_ref: 'accreditor-rule-2026-a',
  components: [SAFETY, PRACTICE],
};

function request(): Request {
  return {
    user: { tenant_id: TENANT, sub: ACTOR },
    authorizedRoles: ['principal'],
    authorizedRoleRows: [{ role: 'principal', organization_id: ORG }],
  } as unknown as Request;
}

describe('FR-010 approved placement assessment schema per programme', () => {
  let controller: TvetPlacementAssessmentSchemaController;
  let audit: { logAwait: jest.Mock };
  let grants: { granted: jest.Mock };
  let prisma: {
    programs: { findFirst: jest.Mock };
    industry_attachments: { findFirst: jest.Mock };
    placement_assessment_schemas: { findFirst: jest.Mock; create: jest.Mock };
    placement_assessment_schema_components: { createMany: jest.Mock };
    $transaction: jest.Mock;
  };

  async function build(source: PlacementGrantSource) {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [TvetPlacementAssessmentSchemaController],
      providers: [
        TvetPlacementAssessmentSchemaService,
        { provide: PrismaService, useValue: prisma },
        { provide: AuditService, useValue: audit },
        { provide: PlacementGrantSource, useValue: source },
      ],
    }).compile();
    controller = module.get(TvetPlacementAssessmentSchemaController);
  }

  beforeEach(async () => {
    audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
    grants = {
      granted: jest
        .fn()
        .mockResolvedValue(['placement.assessment.schema.publish']),
    };
    prisma = {
      programs: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: ORG }),
      },
      industry_attachments: {
        findFirst: jest.fn().mockResolvedValue({
          student_program_enrollments: { program_id: PROGRAM },
        }),
      },
      placement_assessment_schemas: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'schema-1' }),
      },
      placement_assessment_schema_components: {
        createMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      $transaction: jest.fn((cb: (tx: unknown) => unknown) => cb(prisma)),
    };
    await build(grants);
  });

  it('FR-010 publication refuses with PLACEMENT.CAPABILITY.UNGRANTED while no grant source exists', async () => {
    await build(new DenyAllPlacementGrantSource());

    await expect(
      controller.publish(PROGRAM, INPUT, request()),
    ).rejects.toMatchObject({ code: 'PLACEMENT.CAPABILITY.UNGRANTED' });
    expect(prisma.placement_assessment_schemas.create).not.toHaveBeenCalled();
    expect(audit.logAwait).not.toHaveBeenCalled();
  });

  it('FR-010 publishes components, scales, passing rules, roles and a second assessor as data, with the school from the programme and audit in the transaction', async () => {
    const res = await controller.publish(PROGRAM, INPUT, request());

    expect(res).toEqual({ id: 'schema-1' });
    expect(grants.granted).toHaveBeenCalledWith({
      tenantId: TENANT,
      actorId: ACTOR,
      organizationId: ORG,
    });
    expect(prisma.placement_assessment_schemas.create).toHaveBeenCalledWith({
      data: {
        tenant_id: TENANT,
        organization_id: ORG,
        program_id: PROGRAM,
        schema_version: 1,
        accreditor_ref: 'accreditor-rule-2026-a',
        intent_id: INPUT.intent_id,
        published_by: ACTOR,
      },
    });
    const rows =
      prisma.placement_assessment_schema_components.createMany.mock.calls[0][0]
        .data;
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      schema_id: 'schema-1',
      component_key: 'workplace_safety',
      scale_values: ['competent', 'not_yet_competent'],
      required_roles: ['site_supervisor', 'institution_assessor'],
      weight_percent: null,
    });
    expect(rows[1]).toMatchObject({
      component_key: 'practical_skill',
      scale_min: '0',
      scale_max: '5',
      passing_min: '3',
      scale_values: Prisma.DbNull,
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({ resourceType: 'placement_assessment_schema' }),
      { tx: prisma },
    );
  });

  it.each([
    [
      'a duplicate component key',
      {
        components: [
          SAFETY,
          { ...PRACTICE, component_key: SAFETY.component_key },
        ],
      },
      'duplicate key',
    ],
    [
      'a passing value outside the scale',
      { components: [{ ...SAFETY, passing_values: ['excellent'] }] },
      'passing value outside the scale',
    ],
    [
      'a numeric scale whose minimum is not below its maximum',
      { components: [{ ...PRACTICE, scale_min: '5', scale_max: '5' }] },
      'scale_min must be below scale_max',
    ],
    [
      'a numeric pass mark outside the scale',
      { components: [{ ...PRACTICE, passing_min: '9' }] },
      'passing_min outside the scale',
    ],
    [
      'weights on some components only',
      { components: [{ ...SAFETY, weight_percent: '100' }, PRACTICE] },
      'every component or none must carry a weight',
    ],
    [
      'weights that do not sum to 100',
      {
        components: [
          { ...SAFETY, weight_percent: '60' },
          { ...PRACTICE, weight_percent: '30' },
        ],
      },
      'sum is 90',
    ],
    [
      'the same assessor role twice on one component',
      { components: [{ ...SAFETY, required_roles: ['a', 'a'] }] },
      'duplicate required role',
    ],
  ])(
    'FR-010 refuses a self-contradicting schema with PLACEMENT.SCHEMA.INVALID: %s',
    async (_name, patch, problem) => {
      await expect(
        controller.publish(PROGRAM, { ...INPUT, ...patch }, request()),
      ).rejects.toMatchObject({
        code: 'PLACEMENT.SCHEMA.INVALID',
        response: {
          details: { problems: [expect.stringContaining(problem)] },
        },
      });
      expect(prisma.placement_assessment_schemas.create).not.toHaveBeenCalled();
    },
  );

  it('FR-010 accepts weights that sum to exactly 100 and never derives an outcome from them', () => {
    expect(
      assessmentSchemaProblems([
        { ...SAFETY, weight_percent: '33.33' },
        { ...PRACTICE, weight_percent: '66.67' },
      ]),
    ).toEqual([]);
  });

  it('FR-010 refuses a version that is not current + 1 with WORKFLOW.VERSION.STALE', async () => {
    prisma.placement_assessment_schemas.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ schema_version: 3 });

    await expect(
      controller.publish(PROGRAM, { ...INPUT, schema_version: 2 }, request()),
    ).rejects.toMatchObject({
      code: 'WORKFLOW.VERSION.STALE',
      response: { details: { currentVersion: 3 } },
    });
    expect(prisma.placement_assessment_schemas.create).not.toHaveBeenCalled();
  });

  it('FR-010 a retried intent returns the stored schema; the same intent with another body is the idempotency conflict', async () => {
    const stored = {
      id: 'schema-1',
      schema_version: 1,
      accreditor_ref: INPUT.accreditor_ref,
      components: [
        {
          ...SAFETY,
          scale_min: null,
          scale_max: null,
          passing_min: null,
          weight_percent: null,
        },
        {
          ...PRACTICE,
          scale_values: null,
          passing_values: null,
          scale_min: new Prisma.Decimal('0.00'),
          scale_max: new Prisma.Decimal('5.00'),
          passing_min: new Prisma.Decimal('3.00'),
          weight_percent: null,
        },
      ],
    };
    prisma.placement_assessment_schemas.findFirst.mockResolvedValue(stored);

    await expect(controller.publish(PROGRAM, INPUT, request())).resolves.toBe(
      stored,
    );
    await expect(
      controller.publish(
        PROGRAM,
        { ...INPUT, components: [SAFETY, { ...PRACTICE, passing_min: '4' }] },
        request(),
      ),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    expect(prisma.placement_assessment_schemas.create).not.toHaveBeenCalled();
  });

  it('FR-010 answers a programme in another school with the generic 404 before any grant lookup', async () => {
    prisma.programs.findFirst.mockResolvedValue(null);

    await expect(
      controller.publish(PROGRAM, INPUT, request()),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.programs.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: PROGRAM,
          tenant_id: TENANT,
          organization_id: { in: [ORG] },
        },
      }),
    );
    expect(grants.granted).not.toHaveBeenCalled();
  });

  it('FR-010 has no default: a placement whose programme has no published schema refuses with PLACEMENT.SCHEMA.UNCONFIGURED', async () => {
    await expect(
      controller.requirements(PLACEMENT, request()),
    ).rejects.toMatchObject({ code: 'PLACEMENT.SCHEMA.UNCONFIGURED' });
    await expect(controller.current(PROGRAM, request())).rejects.toMatchObject({
      code: 'PLACEMENT.SCHEMA.UNCONFIGURED',
    });
  });

  it('FR-010 lists the required components and assessor roles of the programme schema for a placement', async () => {
    prisma.placement_assessment_schemas.findFirst.mockResolvedValue({
      schema_version: 2,
      accreditor_ref: 'accreditor-rule-2026-a',
      components: [
        {
          ...SAFETY,
          scale_min: null,
          scale_max: null,
          passing_min: null,
          weight_percent: null,
        },
      ],
    });

    const res = await controller.requirements(PLACEMENT, request());

    expect(res).toEqual({
      schema_version: 2,
      accreditor_ref: 'accreditor-rule-2026-a',
      components: [
        expect.objectContaining({
          component_key: 'workplace_safety',
          required_roles: ['site_supervisor', 'institution_assessor'],
          scale_min: null,
        }),
      ],
    });
    expect(prisma.industry_attachments.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: PLACEMENT,
          tenant_id: TENANT,
          students: { organization_id: { in: [ORG] } },
        }),
      }),
    );
    expect(prisma.placement_assessment_schemas.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, program_id: PROGRAM },
      }),
    );
  });

  it('FR-010 answers a placement in another school with the generic 404', async () => {
    prisma.industry_attachments.findFirst.mockResolvedValue(null);

    await expect(
      controller.requirements(PLACEMENT, request()),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
