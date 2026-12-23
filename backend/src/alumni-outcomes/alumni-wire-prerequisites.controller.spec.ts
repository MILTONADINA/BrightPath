/** FR-018 routes: validated input, scoped delegation, refused in release. */
import { RequestMethod, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ErrorCode } from '../common/errors/error-codes';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import { PrismaService } from '../prisma/prisma.service';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import {
  build,
  closedSchool,
  ctx,
  foreignTenantSchool,
  reviewer,
} from './governed-evidence/evidence-fixtures.spec';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';
import { AlumniOutcomesActivationGuard } from './alumni-outcomes-activation.guard';
import { AlumniOutcomesModule } from './alumni-outcomes.module';
import { AlumniWirePrerequisitesController } from './alumni-wire-prerequisites.controller';
import { AlumniWirePrerequisitesService } from './alumni-wire-prerequisites.service';
import {
  AlumniWirePrerequisiteDraftDto,
  AlumniWirePrerequisiteListQueryDto,
  AlumniWirePrerequisitePublishDto,
} from './dto/alumni-outcomes-wire-prerequisite.dto';

const SCHOOL = '00000000-0000-4000-8000-000000000002';
const ID = '00000000-0000-4000-8000-000000000004';
const BODY = {
  organization_id: SCHOOL,
  intent_id: ID,
  country_code: 'GB',
  currency: 'GBP',
  account_ownership_ref: 'ACC-1',
  compliance_ref: 'compliance-case',
  fees_fx_ref: 'fees-schedule',
  callback_reconciliation_ref: 'callback-contract',
  refund_recovery_ref: 'refund-runbook',
  verified_at: '2026-01-05T00:00:00.000Z',
  valid_until: '2099-01-01T00:00:00.000Z',
  policy_version_ref: 'wire-policy-version',
  reason: 'first account',
};

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
const validated = (metatype: new () => object, value: object) =>
  pipe.transform(value, { type: 'body', metatype });

const request = {
  user: { tenant_id: 'tenant-1', sub: 'actor-1' },
  organizationScope: {
    tenantId: 'tenant-1',
    actorId: 'actor-1',
    tenantWide: false,
    organizationIds: [SCHOOL],
    schoolIds: [SCHOOL],
  },
};
const CTX = {
  tenantId: 'tenant-1',
  organizationId: SCHOOL,
  actorId: 'actor-1',
};

describe('FR-018 wire prerequisite routes', () => {
  it('AC6 a complete draft validates and every missing or blank element is refused', async () => {
    await expect(
      validated(AlumniWirePrerequisiteDraftDto, BODY),
    ).resolves.toMatchObject(BODY);
    for (const field of Object.keys(BODY))
      await expect(
        validated(AlumniWirePrerequisiteDraftDto, {
          ...BODY,
          [field]: undefined,
        }),
      ).rejects.toMatchObject({ status: 400 });
    for (const bad of [
      { compliance_ref: '   ' },
      { country_code: 'gbr' },
      { currency: 'pounds' },
      { verified_at: 'yesterday' },
      { supersedes_id: 'not-an-id' },
      { published_by: ID },
    ])
      await expect(
        validated(AlumniWirePrerequisiteDraftDto, { ...BODY, ...bad }),
      ).rejects.toMatchObject({ status: 400 });
  });

  it('AC6 the list takes at most 100 rows a page', async () => {
    await expect(
      validated(AlumniWirePrerequisiteListQueryDto, {
        organization_id: SCHOOL,
        limit: '100',
      }),
    ).resolves.toMatchObject({ limit: 100 });
    await expect(
      validated(AlumniWirePrerequisiteListQueryDto, {
        organization_id: SCHOOL,
        limit: '101',
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      validated(AlumniWirePrerequisitePublishDto, {}),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('AC6 each route passes the caller tenant and leaf school to the lifecycle', async () => {
    const service = new AlumniWirePrerequisitesService(prismaClientDouble({}));
    const draft = jest.spyOn(service, 'draft').mockImplementation();
    const publish = jest.spyOn(service, 'publish').mockImplementation();
    const list = jest.spyOn(service, 'list').mockImplementation();
    const controller = new AlumniWirePrerequisitesController(service);
    await controller.draft(BODY, request);
    await controller.publish(ID, { organization_id: SCHOOL }, request);
    await controller.list({ organization_id: SCHOOL }, request);
    expect(draft).toHaveBeenCalledWith(CTX, BODY);
    expect(publish).toHaveBeenCalledWith(CTX, ID);
    expect(list).toHaveBeenCalledWith(CTX, {
      organization_id: SCHOOL,
    });
    await expect(async () =>
      controller.list(
        { organization_id: '00000000-0000-4000-8000-000000000099' },
        request,
      ),
    ).rejects.toThrow();
  });

  it('AC6 each route projects exactly what the lifecycle returns onto its response DTO', async () => {
    const h = await build();
    const service = new AlumniWirePrerequisitesService(
      prismaClientDouble(h.prisma),
      h.approvers,
      h.admission,
    );
    const drafted = await service.draft(ctx, { ...BODY, intent_id: ID });
    const published = await service.publish(reviewer, ID);
    const page = await service.list(ctx, {});
    const prototype = AlumniWirePrerequisitesController.prototype;
    for (const [handler, result] of [
      [prototype.draft, drafted],
      [prototype.publish, published],
      [prototype.list, page],
    ] as const) {
      const dto = Reflect.getMetadata(RESPONSE_DTO_KEY, handler);
      expect(undeclaredResponseKeys(dto, result)).toEqual([]);
      expect(projectResponse(dto, result)).toEqual(result);
    }
  });

  it('AC6 every route is refused while its register row is not activatable', () => {
    const guard = new AlumniOutcomesActivationGuard(new Reflector());
    const prototype = AlumniWirePrerequisitesController.prototype;
    for (const handler of [
      prototype.draft,
      prototype.publish,
      prototype.list,
    ]) {
      expect(Reflect.getMetadata('method', handler)).toBeDefined();
      expect(() =>
        guard.canActivate(
          new ExecutionContextHost(
            [request],
            AlumniWirePrerequisitesController,
            handler,
          ),
        ),
      ).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    }
    expect(
      Reflect.getMetadata('__guards__', AlumniWirePrerequisitesController),
    ).toContain(AlumniOutcomesActivationGuard);
    expect(Reflect.getMetadata('method', prototype.list)).toBe(
      RequestMethod.GET,
    );
  });

  it('AC6 the module registers the routes over refusing default bindings', async () => {
    expect(Reflect.getMetadata('controllers', AlumniOutcomesModule)).toContain(
      AlumniWirePrerequisitesController,
    );
    const module = await Test.createTestingModule({
      imports: [AlumniOutcomesModule],
    })
      .overrideProvider(PrismaService)
      .useValue({ $transaction: jest.fn() })
      .compile();
    // Request scoped since the approver is bound to the grant adapter.
    const service = await module.resolve(AlumniWirePrerequisitesService);
    await expect(service.draft(CTX, BODY)).rejects.toMatchObject({
      response: { code: 'ALUMNI.EVIDENCE.RELEASE_DISABLED' },
    });
  });
});

describe('FR-018 school proof: a tenant-wide role names only its own school', () => {
  /** A role row with no school: the scope check alone passes any id. */
  const tenantWide = {
    user: { tenant_id: ctx.tenantId, sub: ctx.actorId },
    organizationScope: {
      tenantId: ctx.tenantId,
      actorId: ctx.actorId,
      tenantWide: true,
      organizationIds: [],
      schoolIds: [],
    },
  };
  const second = {
    ...tenantWide,
    user: { tenant_id: ctx.tenantId, sub: reviewer.actorId },
  };
  const UNKNOWN_SCHOOL = '00000000-0000-4000-8000-000000000999';
  const refused = { response: { code: 'ALUMNI.EVIDENCE.UNAVAILABLE' } };
  const NOT_THIS_CALLERS_SCHOOL = [
    ['a school of another tenant', foreignTenantSchool.id],
    ['an id that is no school', UNKNOWN_SCHOOL],
    ['a school that is not operational', closedSchool.id],
  ];
  const answer = (error: unknown) =>
    (error as { getResponse(): unknown }).getResponse();

  async function routes() {
    const h = await build();
    const controller = new AlumniWirePrerequisitesController(
      new AlumniWirePrerequisitesService(
        prismaClientDouble(h.prisma),
        h.approvers,
        h.admission,
      ),
    );
    return { h, controller };
  }

  it.each(NOT_THIS_CALLERS_SCHOOL)(
    'FR-018 refuses a publish naming %s before the draft is read, as for a missing draft',
    async (_n, id) => {
      const { h, controller } = await routes();
      const missing = await controller
        .publish(ID, { organization_id: SCHOOL }, second)
        .catch(answer);
      // A draft the caller's school scope would match if the id were believed.
      await controller.draft(BODY, tenantWide);
      h.tx.alumni_evidence_submissions.rows[0].organization_id = id;
      h.tx.alumni_evidence_submissions.findFirst.mockClear();
      h.prisma.$transaction.mockClear();
      const refusal = await controller
        .publish(ID, { organization_id: id }, second)
        .catch(answer);
      expect(refusal).toEqual(missing);
      expect(refusal).toMatchObject({ code: 'ALUMNI.EVIDENCE.UNAVAILABLE' });
      expect(h.tx.alumni_evidence_submissions.findFirst).not.toHaveBeenCalled();
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(h.approvers.isNamedApprover).not.toHaveBeenCalled();
      expect(h.tx.alumni_wire_prerequisites.rows).toEqual([]);
      expect(h.tx.alumni_evidence_publications.rows).toEqual([]);
    },
  );

  it.each(NOT_THIS_CALLERS_SCHOOL)(
    'FR-018 refuses a draft naming %s and stores nothing',
    async (_n, id) => {
      const { h, controller } = await routes();
      await expect(
        controller.draft({ ...BODY, organization_id: id }, tenantWide),
      ).rejects.toMatchObject(refused);
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(h.tx.alumni_evidence_submissions.rows).toEqual([]);
      expect(h.tx.audit_logs.rows).toEqual([]);
    },
  );

  it.each(NOT_THIS_CALLERS_SCHOOL)(
    'FR-018 refuses a list naming %s and reads no row',
    async (_n, id) => {
      const { h, controller } = await routes();
      await expect(
        controller.list({ organization_id: id }, tenantWide),
      ).rejects.toMatchObject(refused);
      expect(h.tx.alumni_evidence_submissions.findMany).not.toHaveBeenCalled();
      expect(h.tx.alumni_evidence_publications.findMany).not.toHaveBeenCalled();
    },
  );

  it('FR-018 asks the operational-school question for the caller tenant, then drafts, publishes and lists', async () => {
    const { h, controller } = await routes();
    await expect(controller.draft(BODY, tenantWide)).resolves.toMatchObject({
      replayed: false,
    });
    await expect(
      controller.publish(ID, { organization_id: SCHOOL }, second),
    ).resolves.toMatchObject({ version: 1 });
    await expect(
      controller.list({ organization_id: SCHOOL }, tenantWide),
    ).resolves.toMatchObject({ data: [{ id: ID }] });
    expect(h.tx.organizations.findFirst.mock.calls).toEqual(
      [1, 2, 3].map(() => [
        {
          where: operationalSchoolWhere(ctx.tenantId, SCHOOL),
          select: { id: true },
        },
      ]),
    );
  });
});
