import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { PATH_METADATA } from '@nestjs/common/constants';
import { FinanceFeePolicyController } from './finance-fee-policy.controller';
import type { FeePolicyService } from './fee-policy.service';
import type { FeePolicyPublishService } from './fee-policy-publish.service';

/** @nestjs/swagger stores response metadata under this key (its DECORATORS.API_RESPONSE). */
const API_RESPONSE_METADATA = 'swagger/apiResponse';

const TENANT = '11111111-1111-4111-8111-111111111111';
const DRAFT_ID = '77777777-7777-4777-8777-777777777777';
const ORG_A = '55555555-5555-4555-8555-555555555555';

const schoolScope = { tenantWide: false, organizationIds: [ORG_A] };
const request = {
  user: { sub: 'user-1', tenant_id: TENANT },
  organizationScope: schoolScope,
} as unknown as RoleScopedRequest;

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
});

describe('FinanceFeePolicyController forwarding', () => {
  const policies = {
    create: jest.fn(),
    list: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
  } as unknown as jest.Mocked<FeePolicyService>;
  const publisher = {
    publish: jest.fn(),
  } as unknown as jest.Mocked<FeePolicyPublishService>;
  const controller = new FinanceFeePolicyController(policies, publisher);

  afterEach(() => jest.clearAllMocks());

  it('threads the caller, school scope and tenant into publication', async () => {
    await controller.publishFeePolicy(request, DRAFT_ID, {
      expected_revision: 4,
    });
    expect(publisher.publish).toHaveBeenCalledWith(
      'user-1',
      DRAFT_ID,
      { expected_revision: 4 },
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

    await controller.updateFeePolicy(request, DRAFT_ID, {
      expected_revision: 1,
    });
    expect(policies.update).toHaveBeenCalledWith(
      'user-1',
      DRAFT_ID,
      { expected_revision: 1 },
      schoolScope,
      TENANT,
    );
  });
});
