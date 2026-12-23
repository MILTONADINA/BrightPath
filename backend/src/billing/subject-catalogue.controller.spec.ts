import { ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { prismaStub } from '../grades/prisma-stub.spec-helper';
import { NoSubjectCatalogueApprovers } from './subject-catalogue.ports';
import { SubjectCatalogueService } from './subject-catalogue.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';
import { ROLES_KEY } from '../auth/roles.decorator';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { SubjectCatalogueController } from './subject-catalogue.controller';
import {
  DraftSubjectCatalogueDto,
  ListSubjectCatalogueDto,
} from './dto/subject-catalogue.dto';
import {
  APPROVER,
  DRAFTER,
  SCHOOL_A,
  SCHOOL_B,
} from './subject-catalogue.spec-helper';

const TENANT = 'tenant-1';
const actor = (userId: string) => ({ userId, tenantId: TENANT });
const spiedService = (service: SubjectCatalogueService) => ({
  draft: jest.spyOn(service, 'draft').mockImplementation(),
  publish: jest.spyOn(service, 'publish').mockImplementation(),
  list: jest.spyOn(service, 'list').mockImplementation(),
});
let svc: ReturnType<typeof spiedService>;
let controller: SubjectCatalogueController;
beforeAll(async () => {
  const service = new SubjectCatalogueService(
    await prismaStub({}),
    new NoSubjectCatalogueApprovers(),
  );
  svc = spiedService(service);
  controller = new SubjectCatalogueController(service);
});
const request = (sub: string, key?: string) => ({
  user: { sub, tenant_id: TENANT },
  headers: key === undefined ? {} : { 'idempotency-key': key },
  organizationScope: { tenantWide: false, organizationIds: [SCHOOL_A] },
});
const body = {
  organization_id: SCHOOL_A,
  subject_code: 'MATH',
  is_core: true,
  base_version: 0,
  reason: 'Minute 4',
};
const parse = (metatype: new () => object, value: object) =>
  new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: true,
  }).transform(value, { type: 'body', metatype });

describe('STRUCT-SUBJ-004 routes', () => {
  afterEach(() => jest.clearAllMocks());

  it('hands the actor, body and Idempotency-Key to the service', () => {
    controller.draft(request(DRAFTER, 'k1'), body);
    controller.publish(request(APPROVER, 'k2'), 'd', {
      organization_id: SCHOOL_A,
    });
    controller.list(request(DRAFTER), { organization_id: SCHOOL_A });
    expect(svc.draft).toHaveBeenCalledWith(actor(DRAFTER), body, 'k1');
    expect(svc.publish).toHaveBeenCalledWith(
      actor(APPROVER),
      'd',
      { organization_id: SCHOOL_A },
      'k2',
    );
    expect(svc.list).toHaveBeenCalledWith(actor(DRAFTER), {
      organization_id: SCHOOL_A,
    });
  });

  it('refuses a caller without a tenant before the service', () => {
    const anonymous = { ...request(DRAFTER, 'k'), user: { sub: DRAFTER } };
    expect(() => controller.draft(anonymous, body)).toThrow('Tenant context');
    expect(svc.draft).not.toHaveBeenCalled();
  });

  it.each([[undefined], ['  '], ['x'.repeat(129)]])(
    'refuses a write with Idempotency-Key %p',
    (key) => {
      expect(() => controller.draft(request(DRAFTER, key), body)).toThrow(
        'Idempotency-Key',
      );
      expect(() =>
        controller.publish(request(APPROVER, key), 'd', {
          organization_id: SCHOOL_A,
        }),
      ).toThrow('Idempotency-Key');
      expect(svc.draft).not.toHaveBeenCalled();
      expect(svc.publish).not.toHaveBeenCalled();
    },
  );

  it('refuses drafting and listing for a school outside the role scope', () => {
    const other = { organization_id: SCHOOL_B };
    expect(() =>
      controller.draft(request(DRAFTER, 'k'), { ...body, ...other }),
    ).toThrow('not scoped');
    expect(() => controller.list(request(DRAFTER), other)).toThrow(
      'not scoped',
    );
    expect(svc.draft).not.toHaveBeenCalled();
    expect(svc.list).not.toHaveBeenCalled();
  });

  it.each([
    ['a non-uuid school', { organization_id: 'x' }],
    ['a blank subject', { subject_code: ' ' }],
    ['a text boolean', { is_core: 'yes' }],
    ['a negative base', { base_version: -1 }],
    ['a blank reason', { reason: '' }],
    ['an unknown field', { published_by: DRAFTER }],
  ])('rejects a draft with %s', async (_label, over) => {
    await expect(
      parse(DraftSubjectCatalogueDto, { ...body, ...over }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it.each([
    ['draft', ['tenant_id', 'intent_id']],
    ['publish', ['tenant_id', 'published_by']],
    ['list', ['tenant_id', 'intent_id']],
  ] as const)('returns only declared fields from %s', (route, hidden) => {
    const dto = Reflect.getMetadata(
      RESPONSE_DTO_KEY,
      SubjectCatalogueController.prototype[route],
    ) as new () => object;
    const record = {
      id: 'x',
      subject_code: 'MATH',
      tenant_id: 't',
      intent_id: 'k',
      published_by: 'p',
    };
    const value = route === 'list' ? { data: [record], meta: {} } : record;
    const wire = projectResponse(dto, value) as Record<string, unknown>;
    const row = (
      route === 'list' ? (wire.data as object[])[0] : wire
    ) as object;
    expect(row).toMatchObject({ id: 'x', subject_code: 'MATH' });
    for (const field of hidden) expect(row).not.toHaveProperty(field);
  });

  it('caps a page at 100', async () => {
    await expect(
      parse(ListSubjectCatalogueDto, {
        organization_id: SCHOOL_A,
        limit: 101,
      }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('gates drafting by role and leaves publishing to the named approver', () => {
    const reflector = new Reflector();
    const proto = SubjectCatalogueController.prototype;
    expect(reflector.get(ROLES_KEY, proto.draft)).toEqual(['admin']);
    expect(reflector.get(SKIP_ROLES_KEY, proto.publish)).toBe(true);
  });

  it.each(['draft', 'publish', 'list'] as const)(
    'is refused in a release runtime: %s',
    (route) => {
      const environment = process.env;
      process.env = { ...environment, NODE_ENV: 'production' };
      try {
        const guard = new ReleaseAdmissionGuard(new Reflector());
        let thrown: unknown;
        try {
          guard.canActivate(
            new ExecutionContextHost(
              [],
              SubjectCatalogueController,
              SubjectCatalogueController.prototype[route],
            ),
          );
        } catch (error) {
          thrown = error;
        }
        expect(thrown).toMatchObject({ status: 503 });
      } finally {
        process.env = environment;
      }
    },
  );
});
