import { ConflictException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { ERROR_REGISTRY } from '../common/errors/error-contract.registry';
import {
  NATIVE_OFFLINE_ADMITTED_OPERATIONS,
  NativeOfflineJourneysHelper,
  registryPage,
} from './native-offline-journeys.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const USER = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const OP = 'attendance.commit';
const DIGEST = 'a'.repeat(64);
const scope = { tenantId: TENANT, organizationId: SCHOOL, userId: USER };
const dto = {
  intent_id: INTENT,
  catalogue_operation_id: OP,
  organization_id: SCHOOL,
  request_digest: DIGEST,
};
const row = {
  intent_id: INTENT,
  catalogue_operation_id: OP,
  state: 'committed',
  effect_ids: ['55555555-5555-4555-8555-555555555555'],
  reconciliation_id: '66666666-6666-4666-8666-666666666666',
  owner_user_id: USER,
  request_digest: DIGEST,
  updated_at: new Date('2026-11-10T00:00:00.000Z'),
};

function build(found: unknown = null) {
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    user_roles: { findFirst: jest.fn().mockResolvedValue({ id: 'r' }) },
    native_offline_intent_receipts: {
      findFirst: jest.fn().mockResolvedValue(found),
      create: jest
        .fn()
        .mockResolvedValue({ ...row, state: 'received', effect_ids: [] }),
    },
  };
  return { prisma, helper: new NativeOfflineJourneysHelper(prisma as never) };
}

describe('NativeOfflineJourneysHelper (feature 25)', () => {
  afterEach(() => (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).clear());

  it('FR-001 FR-002 US-25.1: publishes the registry keyset-paged at most 100', () => {
    const first = registryPage(undefined, 5);
    expect(first.items).toHaveLength(5);
    expect(first.next_cursor).toBe(first.items[4].code);
    const all = registryPage(undefined, 500);
    expect(all.items).toHaveLength(Math.min(ERROR_REGISTRY.length, 100));
    const second = registryPage(first.next_cursor!, 100);
    expect(second.items[0].code > first.items[4].code).toBe(true);
  });

  it('FR-009 US-25.4: an unadmitted catalogue operation is refused before any database access', async () => {
    const { prisma, helper } = build();
    await expect(helper.registerIntent(scope, dto)).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(prisma.organizations.findFirst).not.toHaveBeenCalled();
    expect(
      prisma.native_offline_intent_receipts.findFirst,
    ).not.toHaveBeenCalled();
  });

  it('FR-009 US-25.4: registration issues a reconciliation id scoped by tenant, school and owner', async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(OP);
    const { prisma, helper } = build();
    const result = await helper.registerIntent(scope, dto);
    expect(result.state).toBe('received');
    const create =
      prisma.native_offline_intent_receipts.create.mock.calls[0][0];
    expect(create.data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      owner_user_id: USER,
      intent_id: INTENT,
    });
    expect(create.data.reconciliation_id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('FR-009 US-25.4: a replay after a lost response returns the one existing receipt, not a conflict', async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(OP);
    const { prisma, helper } = build(row);
    const replay = await helper.registerIntent(scope, dto);
    expect(replay.reconciliation_id).toBe(row.reconciliation_id);
    expect(replay.effect_ids).toEqual(row.effect_ids);
    expect(prisma.native_offline_intent_receipts.create).not.toHaveBeenCalled();
  });

  it('FR-009 US-25.4: the same intent id with a different request is refused', async () => {
    (NATIVE_OFFLINE_ADMITTED_OPERATIONS as Set<string>).add(OP);
    const { helper } = build(row);
    const err = await helper
      .registerIntent(scope, { ...dto, request_digest: 'b'.repeat(64) })
      .catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).getResponse()).toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('FR-007 FR-009: status read is owner+tenant+school scoped and non-disclosing', async () => {
    const { prisma, helper } = build(null);
    const missing = await helper
      .readStatus(scope, INTENT)
      .catch((e: unknown) => e);
    expect(missing).toBeInstanceOf(DomainException);
    expect((missing as DomainException).code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect(
      prisma.native_offline_intent_receipts.findFirst,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          organization_id: SCHOOL,
          owner_user_id: USER,
          intent_id: INTENT,
        },
      }),
    );
    prisma.user_roles.findFirst.mockResolvedValueOnce(null);
    const outOfScope = await helper
      .readStatus(scope, INTENT)
      .catch((e: unknown) => e);
    expect((outOfScope as DomainException).code).toBe(
      ErrorCode.RESOURCE_NOT_FOUND,
    );
    expect((outOfScope as DomainException).getResponse()).toEqual(
      (missing as DomainException).getResponse(),
    );
  });
});
