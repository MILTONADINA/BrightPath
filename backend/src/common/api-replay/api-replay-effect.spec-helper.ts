/** Test-only wiring of the effect boundary with in-memory Prisma doubles. */
import { ApiReplayEffectBoundaryService } from './api-replay-effect-boundary.service';
import type { ProviderEffectStatus } from './api-replay-effect.ports';

export const T = '11111111-1111-4111-8111-111111111111';
export const O = '22222222-2222-4222-8222-222222222222';
export const ACTOR = '66666666-6666-4666-8666-666666666666';
export const INTENT = '33333333-3333-4333-8333-333333333333';

export function effectHarness(
  opts: { headroom?: string | null; profile?: boolean } = {},
) {
  const effects: Array<Record<string, unknown>> = [];
  const events: string[] = [];
  let roles: Array<{ role: string; organization_id: string | null }> = [
    { role: 'admin', organization_id: O },
  ];
  const match = (r: Record<string, unknown>, w: Record<string, unknown>) =>
    Object.entries(w).every(([k, v]) => r[k] === v);
  const base = {
    $queryRaw: jest.fn().mockResolvedValue([{ guardian_hold: false }]),
    audit_logs: { create: jest.fn() },
    user_roles: { findMany: jest.fn(() => Promise.resolve(roles)) },
    api_replay_external_effects: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        if (
          effects.some(
            (e) =>
              e.tenant_id === data.tenant_id && e.intent_id === data.intent_id,
          )
        ) {
          return Promise.reject(new Error('unique(tenant_id, intent_id)'));
        }
        const row = {
          id: `effect-${effects.length + 1}`,
          provider_reference: null,
          ...data,
        };
        effects.push(row);
        return Promise.resolve({ id: row.id });
      }),
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(effects.find((e) => match(e, where)) ?? null),
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = effects.filter((e) => match(e, where));
          hits.forEach((e) => Object.assign(e, data));
          return Promise.resolve({ count: hits.length });
        },
      ),
    },
    api_replay_effect_events: {
      create: jest.fn(({ data }: { data: { event: string } }) => {
        events.push(data.event);

        return Promise.resolve();
      }),
    },
  };
  const prisma = Object.assign(base, {
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) =>
      fn(base),
    ),
  });
  const provider = {
    initiate: jest.fn(() => Promise.resolve({ reference: 'sandbox-ref' })),
    status: jest.fn((): Promise<ProviderEffectStatus> =>
      Promise.resolve('CONFIRMED'),
    ),
  };
  const headroom = {
    reserve: jest.fn(() =>
      Promise.resolve(
        opts.headroom === undefined ? 'headroom-1' : opts.headroom,
      ),
    ),
  };
  const profile = {
    isOperationEnabled: jest.fn(() => Promise.resolve(opts.profile ?? true)),
  };
  const service = new ApiReplayEffectBoundaryService(
    prisma as never,
    provider,
    headroom,
    profile,
  );
  const scope = { tenantId: T, organizationId: O, actorId: ACTOR };
  const intent = {
    intentId: INTENT,
    catalogueOperationId: 'EMAIL.TRANSACTIONAL.SEND',
    provider: 'sandbox-email',
  };
  return {
    service,
    prisma,
    provider,
    headroom,
    profile,
    effects,
    events,
    scope,
    intent,
    revokeActor: () => {
      roles = [];
    },
  };
}
