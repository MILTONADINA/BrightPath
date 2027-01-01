import {
  BadRequestException,
  ForbiddenException,
  UnauthorizedException,
} from '@nestjs/common';

import type { RoleScopedRequest } from '../../auth/roles.guard';
import { StoredSchoolCapabilityGuard } from '../../auth/role-grants/stored-school-capability.guard';
import type { PrismaService } from '../../prisma/prisma.service';
import type { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import { ApiReplayReconciliationController } from './api-replay-reconciliation.controller';
import {
  ApiReplayReconciliationService,
  type ApiReplayCaller,
} from './api-replay-reconciliation.service';
import {
  apiReplayKeysetWhere,
  encodeApiReplayCursor,
} from './api-replay-reconciliation-read.helper';

const TENANT = 'tenant-a';
const SCHOOL = 'school-1';
const INTENT = '11111111-1111-4111-8111-111111111111';
const EFFECT = '22222222-2222-4222-8222-222222222222';

const caller = (over: Partial<ApiReplayCaller> = {}): ApiReplayCaller => ({
  tenantId: TENANT,
  actorId: 'actor-1',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
  ...over,
});

function build() {
  const prisma = {
    api_replay_external_effects: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
    },
    idempotency_keys: { findFirst: jest.fn() },
    audit_logs: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const effects = {
    reconcile: jest.fn().mockResolvedValue({ state: 'SUCCEEDED' }),
  };
  const service = new ApiReplayReconciliationService(
    prisma as unknown as PrismaService,
    effects as unknown as ApiReplayEffectBoundaryService,
  );
  return { prisma, effects, service };
}

afterEach(() => jest.restoreAllMocks());

describe('ApiReplayReconciliationService', () => {
  describe('tenant (the route guard decides who holds the duty)', () => {
    it('denies every operation without a tenant, before any read', async () => {
      const { prisma, service } = build();
      const tenantless = caller({ tenantId: '' });
      await expect(service.intentStatus(tenantless, INTENT)).rejects.toThrow(
        /Reconciliation is not authorized/,
      );
      await expect(service.listIndeterminate(tenantless, {})).rejects.toThrow(
        /Reconciliation is not authorized/,
      );
      await expect(
        service.reconcile(tenantless, EFFECT, INTENT),
      ).rejects.toThrow(/Reconciliation is not authorized/);
      expect(
        prisma.api_replay_external_effects.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        prisma.api_replay_external_effects.findMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('intentStatus', () => {
    it('returns the effect state with tenant and school predicates', async () => {
      const { prisma, service } = build();
      prisma.api_replay_external_effects.findFirst.mockResolvedValue({
        id: EFFECT,
        state: 'INDETERMINATE',
        catalogue_operation_id: 'op.x',
      });
      await expect(service.intentStatus(caller(), INTENT)).resolves.toEqual({
        intent_id: INTENT,
        state: 'INDETERMINATE',
        effect_id: EFFECT,
        catalogue_operation_id: 'op.x',
      });
      expect(prisma.api_replay_external_effects.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: TENANT,
            intent_id: INTENT,
            organization_id: { in: [SCHOOL] },
          },
        }),
      );
      expect(prisma.idempotency_keys.findFirst).not.toHaveBeenCalled();
    });

    it('falls back to the idempotency identity', async () => {
      const { prisma, service } = build();
      prisma.api_replay_external_effects.findFirst.mockResolvedValue(null);
      prisma.idempotency_keys.findFirst.mockResolvedValue({
        state: 'COMPLETED',
        catalogue_operation_id: 'op.y',
      });
      await expect(
        service.intentStatus(
          caller({ scope: { tenantWide: true, organizationIds: [] } }),
          INTENT,
        ),
      ).resolves.toEqual({
        intent_id: INTENT,
        state: 'COMPLETED',
        effect_id: null,
        catalogue_operation_id: 'op.y',
      });
      expect(prisma.idempotency_keys.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: TENANT, intent_id: INTENT },
        }),
      );
    });

    it.each([
      null,
      { state: null, catalogue_operation_id: 'op' },
      { state: 'X', catalogue_operation_id: null },
    ])(
      'answers not found for %p (uniform, no cross-tenant leak)',
      async (identity) => {
        const { prisma, service } = build();
        prisma.api_replay_external_effects.findFirst.mockResolvedValue(null);
        prisma.idempotency_keys.findFirst.mockResolvedValue(identity);
        await expect(service.intentStatus(caller(), INTENT)).rejects.toThrow(
          /Intent not found/,
        );
      },
    );
  });

  describe('listIndeterminate', () => {
    const row = (i: number) => ({
      id: `3333333${i}-3333-4333-8333-333333333333`,
      intent_id: INTENT,
      catalogue_operation_id: 'op',
      created_at: new Date(Date.UTC(2026, 0, i + 1)),
    });

    it('pages with a keyset cursor and clamps the limit', async () => {
      const { prisma, service } = build();
      prisma.api_replay_external_effects.findMany.mockResolvedValue([
        row(0),
        row(1),
      ]);
      const page = await service.listIndeterminate(caller(), { limit: 0 });
      expect(page.items).toEqual([
        {
          effect_id: row(0).id,
          intent_id: INTENT,
          catalogue_operation_id: 'op',
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ]);
      expect(page.next_cursor).toBe(
        encodeApiReplayCursor({ createdAt: row(0).created_at, id: row(0).id }),
      );
      expect(prisma.api_replay_external_effects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          take: 2,
          where: {
            tenant_id: TENANT,
            state: 'INDETERMINATE',
            organization_id: { in: [SCHOOL] },
          },
        }),
      );

      prisma.api_replay_external_effects.findMany.mockResolvedValue([row(1)]);
      const next = await service.listIndeterminate(caller(), {
        limit: 500,
        cursor: page.next_cursor!,
      });
      expect(next.next_cursor).toBeNull();
      expect(
        prisma.api_replay_external_effects.findMany,
      ).toHaveBeenLastCalledWith(
        expect.objectContaining({
          take: 101,
          where: expect.objectContaining(
            apiReplayKeysetWhere({
              createdAt: row(0).created_at,
              id: row(0).id,
            }),
          ),
        }),
      );
    });

    it('defaults the limit and returns an empty page', async () => {
      const { prisma, service } = build();
      prisma.api_replay_external_effects.findMany.mockResolvedValue([]);
      await expect(service.listIndeterminate(caller(), {})).resolves.toEqual({
        items: [],
        next_cursor: null,
        pagination: 'LIVE_KEYSET',
      });
      expect(prisma.api_replay_external_effects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ take: 26 }),
      );
    });

    it('rejects a forged cursor', async () => {
      const { service } = build();
      await expect(
        service.listIndeterminate(caller(), { cursor: 'not-a-cursor' }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('reconcile', () => {
    it('answers not found for an effect outside the caller scope', async () => {
      const { prisma, effects, service } = build();
      prisma.api_replay_external_effects.findFirst.mockResolvedValue(null);
      await expect(service.reconcile(caller(), EFFECT, INTENT)).rejects.toThrow(
        /Effect not found/,
      );
      expect(effects.reconcile).not.toHaveBeenCalled();
    });

    it('reconciles with the stored organization and the caller actor', async () => {
      const { prisma, effects, service } = build();
      prisma.api_replay_external_effects.findFirst.mockResolvedValue({
        organization_id: SCHOOL,
      });
      await expect(
        service.reconcile(caller(), EFFECT, INTENT),
      ).resolves.toEqual({
        state: 'SUCCEEDED',
      });
      expect(prisma.api_replay_external_effects.findFirst).toHaveBeenCalledWith(
        {
          where: {
            id: EFFECT,
            tenant_id: TENANT,
            organization_id: { in: [SCHOOL] },
          },
          select: { organization_id: true },
        },
      );
      expect(effects.reconcile).toHaveBeenCalledWith(
        { tenantId: TENANT, organizationId: SCHOOL, actorId: 'actor-1' },
        EFFECT,
        true,
        expect.any(Function),
      );
    });
  });
});

describe('ApiReplayReconciliationController', () => {
  const service = {
    intentStatus: jest.fn().mockResolvedValue('status'),
    listIndeterminate: jest.fn().mockResolvedValue('page'),
    reconcile: jest.fn().mockResolvedValue('result'),
  };
  const controller = new ApiReplayReconciliationController(
    service as unknown as ApiReplayReconciliationService,
  );
  const scope = { tenantWide: false, organizationIds: [SCHOOL] };
  const req = {
    tenantId: TENANT,
    user: { sub: 'actor-1' },
    organizationScope: scope,
  } as unknown as RoleScopedRequest;
  const expected = {
    tenantId: TENANT,
    actorId: 'actor-1',
    scope,
    sessionId: null,
  };

  it.each([
    ['intentStatus', 'api.replay.status.read'],
    ['listIndeterminate', 'api.replay.status.read'],
    ['reconcile', 'api.replay.effect.reconcile'],
  ] as const)(
    'admits %s only by the stored school capability %s',
    (handler, capability) => {
      expect(
        Reflect.getMetadata('__guards__', ApiReplayReconciliationController),
      ).toContain(StoredSchoolCapabilityGuard);
      const declared = Reflect.getMetadataKeys(
        ApiReplayReconciliationController.prototype[handler],
      ).map(
        (key) =>
          Reflect.getMetadata(
            key,
            ApiReplayReconciliationController.prototype[handler],
          ) as unknown,
      );
      expect(declared).toContainEqual([capability]);
    },
  );

  it('derives the caller from the authenticated request for every route', async () => {
    await expect(controller.intentStatus(INTENT, req)).resolves.toBe('status');
    expect(service.intentStatus).toHaveBeenCalledWith(expected, INTENT);
    await expect(controller.listIndeterminate({ limit: 5 }, req)).resolves.toBe(
      'page',
    );
    expect(service.listIndeterminate).toHaveBeenCalledWith(expected, {
      limit: 5,
    });
    await expect(
      controller.reconcile(EFFECT, { intent_id: INTENT }, req),
    ).resolves.toBe('result');
    expect(service.reconcile).toHaveBeenCalledWith(expected, EFFECT, INTENT);
  });

  it('falls back to the token tenant and an empty scope', async () => {
    await controller.intentStatus(INTENT, {
      user: { sub: 'actor-2', tenant_id: 'tenant-b' },
    } as unknown as RoleScopedRequest);
    expect(service.intentStatus).toHaveBeenLastCalledWith(
      expect.objectContaining({
        tenantId: 'tenant-b',
        actorId: 'actor-2',
      }),
      INTENT,
    );
    let tenantlessError: unknown;
    try {
      const r = controller.intentStatus(INTENT, {
        user: { sub: 'actor-3' },
      } as unknown as RoleScopedRequest);
      if (r instanceof Promise) await r;
    } catch (e: unknown) {
      tenantlessError = e;
    }
    // INV-TENANCY-012: a request without any tenant is refused (403) instead
    // of being coerced to an empty tenant and forwarded to the service.
    expect(tenantlessError).toBeInstanceOf(ForbiddenException);
    expect(service.intentStatus).not.toHaveBeenCalledWith(
      expect.objectContaining({ tenantId: '' }),
      expect.anything(),
    );
  });

  it('fails closed without an actor', () => {
    expect(() =>
      controller.intentStatus(INTENT, {
        tenantId: TENANT,
      } as unknown as RoleScopedRequest),
    ).toThrow(UnauthorizedException);
  });
});
