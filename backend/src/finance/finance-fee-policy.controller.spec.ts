import { UnauthorizedException, BadRequestException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Test, TestingModule } from '@nestjs/testing';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import { FeePolicyService } from './fee-policy.service';
import { FeePolicyPublishService } from './fee-policy-publish.service';

const passThroughGuard = { canActivate: () => true };

type ActorRequest = {
  user: { sub?: string; tenant_id?: string };
  organizationScope?: ActorOrganizationScope;
};

/** @nestjs/swagger stores response metadata under this key (its DECORATORS.API_RESPONSE). */
const API_RESPONSE_METADATA = 'swagger/apiResponse';
/** @nestjs/swagger stores header/parameter metadata under this key (its DECORATORS.API_PARAMETERS). */
const API_PARAMETERS_METADATA = 'swagger/apiParameters';

const TENANT = '11111111-1111-4111-8111-111111111111';
const DRAFT_ID = '77777777-7777-4777-8777-777777777777';
const ORG_A = '55555555-5555-4555-8555-555555555555';
const KEY = 'fee-policy-key-1';

const schoolScope = { tenantWide: false, organizationIds: [ORG_A] };
const request: ActorRequest = {
  user: { sub: 'user-1', tenant_id: TENANT },
  organizationScope: schoolScope,
};
/** A verified token that carries only the `userId` alias: no `sub`. */
const requestWithoutSub: ActorRequest = {
  user: { tenant_id: TENANT },
  organizationScope: schoolScope,
};

const rolesOf = (method: keyof FinanceFeePolicyController) =>
  Reflect.getMetadata(
    ROLES_KEY,
    FinanceFeePolicyController.prototype[method] as object,
  ) as string[];

const pathOf = (method: keyof FinanceFeePolicyController) =>
  Reflect.getMetadata(
    PATH_METADATA,
    FinanceFeePolicyController.prototype[method] as object,
  ) as string;

const documentedStatusesOf = (method: keyof FinanceFeePolicyController) =>
  Object.keys(
    (Reflect.getMetadata(
      API_RESPONSE_METADATA,
      FinanceFeePolicyController.prototype[method] as object,
    ) ?? {}) as Record<string, unknown>,
  );

const documentedHeadersOf = (method: keyof FinanceFeePolicyController) =>
  (Reflect.getMetadata(
    API_PARAMETERS_METADATA,
    FinanceFeePolicyController.prototype[method] as object,
  ) ?? []) as Array<{ name: string; in?: string; required?: boolean }>;

describe('FinanceFeePolicyController authority split (LB-06-F06)', () => {
  it('lets finance draft and edit, but does not let finance publish', () => {
    expect(rolesOf('createFeePolicy')).toEqual(
      expect.arrayContaining([UserRole.FINANCE]),
    );
    expect(rolesOf('updateFeePolicy')).toEqual(
      expect.arrayContaining([UserRole.FINANCE]),
    );
    expect(rolesOf('publishFeePolicy')).not.toContain(UserRole.FINANCE);
  });

  it('denies a teacher-type role from every fee policy route', () => {
    for (const route of [
      'createFeePolicy',
      'listFeePolicies',
      'getFeePolicy',
      'updateFeePolicy',
      'publishFeePolicy',
    ] as const) {
      expect(rolesOf(route)).not.toContain(UserRole.TEACHER);
    }
  });

  it('publishes only for bursar or admin', () => {
    expect([...rolesOf('publishFeePolicy')].sort()).toEqual(
      [UserRole.ADMIN, UserRole.BURSAR].sort(),
    );
  });
});

describe('FinanceFeePolicyController routes and contract documentation', () => {
  it('serves the feature-19 paths under fee-policy-drafts (proposed API table)', () => {
    expect(pathOf('createFeePolicy')).toBe('fee-policy-drafts');
    expect(pathOf('updateFeePolicy')).toBe('fee-policy-drafts/:id');
    expect(pathOf('publishFeePolicy')).toBe('fee-policy-drafts/:id/publish');
  });

  it.each([
    ['createFeePolicy', ['400', '404']],
    ['listFeePolicies', ['400']],
    ['getFeePolicy', ['400', '404']],
    ['updateFeePolicy', ['400', '404', '409']],
    ['publishFeePolicy', ['400', '404', '409']],
  ] as const)(
    'documents the 4xx responses %s can return',
    (route, expected) => {
      expect(documentedStatusesOf(route)).toEqual(
        expect.arrayContaining([...expected]),
      );
    },
  );

  it.each(['createFeePolicy', 'updateFeePolicy', 'publishFeePolicy'] as const)(
    'declares a required idempotency-key header on %s',
    (route) => {
      expect(documentedHeadersOf(route)).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            name: 'idempotency-key',
            in: 'header',
            required: true,
          }),
        ]),
      );
    },
  );
});

describe('FinanceFeePolicyController forwarding', () => {
  const policies = {
    create: jest.fn(),
    list: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  };
  const publisher = { publish: jest.fn() };
  let controller: FinanceFeePolicyController;

  beforeEach(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceFeePolicyController,
        { provide: FeePolicyService, useValue: policies },
        { provide: FeePolicyPublishService, useValue: publisher },
      ],
    })
      // Guards are not under test here (authority is asserted via metadata above).
      .overrideGuard(SupabaseGuard)
      .useValue(passThroughGuard)
      .overrideGuard(RolesGuard)
      .useValue(passThroughGuard)
      .compile();
    controller = moduleRef.get(FinanceFeePolicyController);
  });

  afterEach(() => jest.clearAllMocks());

  it('threads the caller, school scope and tenant into publication', async () => {
    await controller.publishFeePolicy(
      request,
      DRAFT_ID,
      { expected_revision: 4 },
      KEY,
    );
    expect(publisher.publish).toHaveBeenCalledWith(
      'user-1',
      DRAFT_ID,
      { expected_revision: 4 },
      schoolScope,
      TENANT,
    );
  });

  it('threads the caller, school scope and tenant into draft creation', async () => {
    const body = { name: 'Term 1', academic_year_id: ORG_A };
    await controller.createFeePolicy(request, body, KEY);
    expect(policies.create).toHaveBeenCalledWith(
      'user-1',
      body,
      schoolScope,
      TENANT,
    );
  });

  it('threads the school scope and tenant into draft reads and edits', async () => {
    await controller.getFeePolicy(request, DRAFT_ID);
    expect(policies.findOne).toHaveBeenCalledWith(
      DRAFT_ID,
      schoolScope,
      TENANT,
    );

    await controller.updateFeePolicy(
      request,
      DRAFT_ID,
      { expected_revision: 1 },
      KEY,
    );
    expect(policies.update).toHaveBeenCalledWith(
      'user-1',
      DRAFT_ID,
      { expected_revision: 1 },
      schoolScope,
      TENANT,
    );
  });

  it('rejects a mutation without an idempotency-key before any write', () => {
    expect(() =>
      controller.createFeePolicy(request, {
        name: 'Term 1',
        academic_year_id: ORG_A,
      }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.updateFeePolicy(request, DRAFT_ID, { expected_revision: 1 }),
    ).toThrow(BadRequestException);
    expect(() =>
      controller.publishFeePolicy(request, DRAFT_ID, { expected_revision: 1 }),
    ).toThrow(BadRequestException);
    expect(policies.create).not.toHaveBeenCalled();
    expect(policies.update).not.toHaveBeenCalled();
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('rejects a malformed idempotency-key before any write', () => {
    expect(() =>
      controller.publishFeePolicy(
        request,
        DRAFT_ID,
        { expected_revision: 1 },
        'x',
      ),
    ).toThrow(BadRequestException);
    expect(publisher.publish).not.toHaveBeenCalled();
  });

  it('fails closed when the verified principal carries no sub', () => {
    expect(() =>
      controller.createFeePolicy(
        requestWithoutSub,
        { name: 'Term 1', academic_year_id: ORG_A },
        KEY,
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.updateFeePolicy(
        requestWithoutSub,
        DRAFT_ID,
        { expected_revision: 1 },
        KEY,
      ),
    ).toThrow(UnauthorizedException);
    expect(() =>
      controller.publishFeePolicy(
        requestWithoutSub,
        DRAFT_ID,
        { expected_revision: 1 },
        KEY,
      ),
    ).toThrow(UnauthorizedException);
    expect(policies.create).not.toHaveBeenCalled();
    expect(policies.update).not.toHaveBeenCalled();
    expect(publisher.publish).not.toHaveBeenCalled();
  });
});
