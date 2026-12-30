/**
 * Feature 36 US-36.4 anchor: schools are moved only within their tenant
 * topology and staff transferred only between sibling leaves, under BOTH
 * scopes; a label, a cross-tenant parent or a one-sided authorization can never
 * create orphan topology or widen access. LB-04: move and transfer have no
 * production journey, so both stay denied by default until a grant source is
 * approved (OWNER-GRANT-001).
 */
import { ForbiddenException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DenyAllTenancyLifecycleGrants,
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';
import { SchoolMoveController } from './school-move.controller';
import { StaffTransferController } from './staff-transfer.controller';
import {
  assertMovableTopology,
  assertSourceAndDestinationAuthority,
} from './school-move.helper';
import { assertBothSchoolScopes } from './staff-transfer.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const ROOT_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const ROOT_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const LEAF_1 = '55555555-5555-4555-8555-555555555555';
const LEAF_2 = '66666666-6666-4666-8666-666666666666';
const ACTOR = '22222222-2222-4222-8222-222222222222';

function codeOf(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as { code?: unknown }).code;
  }
  return undefined;
}

const denyAll = () =>
  new TenancyLifecycleAuthority(
    new DenyAllTenancyLifecycleGrants(),
    new UnverifiedTenancyLifecycleStepUp(),
  );
const request = () =>
  ({
    user: { sub: ACTOR, tenant_id: TENANT },
    organizationScope: { tenantWide: true, organizationIds: [] },
  }) as any;

describe('US-36.4 school topology under leaf scope', () => {
  it('school move is denied by default before any domain read (LB-04)', async () => {
    const service = { move: jest.fn() };
    const controller = new SchoolMoveController(denyAll(), service as any);
    await expect(
      controller.move(
        LEAF_1,
        {
          destination_parent_id: ROOT_B,
          expected_parent_id: ROOT_A,
          reason: 'Regrouping',
          intent_id: 'm-1',
        },
        request(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
    expect(service.move).not.toHaveBeenCalled();
  });

  it('staff transfer is denied by default before any domain read (LB-04)', async () => {
    const service = { transfer: jest.fn() };
    const controller = new StaffTransferController(denyAll(), service as any);
    await expect(
      controller.transfer(
        {
          staff_id: LEAF_1,
          source_organization_id: LEAF_1,
          destination_organization_id: LEAF_2,
          reason: 'Rebalance',
          intent_id: 't-1',
        },
        request(),
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
    expect(service.transfer).not.toHaveBeenCalled();
  });

  it('a one-sided authorization never moves a school', () => {
    const sourceOnly = { tenantWide: false, organizationIds: [LEAF_1, ROOT_A] };
    expect(() =>
      assertSourceAndDestinationAuthority(sourceOnly, LEAF_1, ROOT_A, ROOT_B),
    ).toThrow(ForbiddenException);
    const both = {
      tenantWide: false,
      organizationIds: [LEAF_1, ROOT_A, ROOT_B],
    };
    expect(() =>
      assertSourceAndDestinationAuthority(both, LEAF_1, ROOT_A, ROOT_B),
    ).not.toThrow();
  });

  it('a one-sided authorization never transfers staff', () => {
    expect(() =>
      assertBothSchoolScopes(
        { tenantWide: false, organizationIds: [LEAF_1] },
        LEAF_1,
        LEAF_2,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertBothSchoolScopes(
        { tenantWide: false, organizationIds: [LEAF_2] },
        LEAF_1,
        LEAF_2,
      ),
    ).toThrow(ForbiddenException);
    expect(() =>
      assertBothSchoolScopes(
        { tenantWide: false, organizationIds: [LEAF_1, LEAF_2] },
        LEAF_1,
        LEAF_2,
      ),
    ).not.toThrow();
  });

  it('no deeper nesting by implication: a leaf cannot become a parent', () => {
    const leaf = { id: LEAF_1, type: 'school', parent_organization_id: ROOT_A };
    const sibling = {
      id: LEAF_2,
      type: 'school',
      parent_organization_id: ROOT_A,
    };
    expect(codeOf(() => assertMovableTopology(leaf, sibling, ROOT_A))).toBe(
      ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID,
    );
  });

  it('a standalone root (root is the leaf) is not movable', () => {
    const standalone = {
      id: LEAF_1,
      type: 'school',
      parent_organization_id: null,
    };
    const root = { id: ROOT_B, type: 'group', parent_organization_id: null };
    expect(codeOf(() => assertMovableTopology(standalone, root, ROOT_A))).toBe(
      ErrorCode.SCHOOL_MOVE_TOPOLOGY_INVALID,
    );
  });

  it('a valid move returns the observed source for the compare-and-set', () => {
    const leaf = { id: LEAF_1, type: 'school', parent_organization_id: ROOT_A };
    const root = { id: ROOT_B, type: 'group', parent_organization_id: null };
    expect(assertMovableTopology(leaf, root, ROOT_A)).toBe(ROOT_A);
  });
});
