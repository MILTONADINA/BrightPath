import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { type PrincipalGrantNotifier } from './principal-grant-delivery.helper';
import {
  MemoryGrantStore,
  actor,
  deliveryPrisma,
  issueDto,
} from './principal-capabilities.spec-helper';

/** Service under test over the in-memory store; the notifier is a test adapter. */
export function issueHarness(
  store: MemoryGrantStore,
  notify: jest.Mock = jest.fn().mockResolvedValue(undefined),
) {
  const prisma = deliveryPrisma();
  const notifier: PrincipalGrantNotifier = {
    channel: 'test',
    notifyGrantIssued: notify,
  };
  const service = new PrincipalCapabilitiesService(prisma as never, notifier);
  jest.spyOn(service, 'store').mockReturnValue(store);
  /** Issues with a fresh authority stamp read the way the portal reads it. */
  const issue = async (
    overrides: Record<string, unknown> = {},
    who = actor(),
  ) => {
    const dto = issueDto(overrides);
    const scope =
      dto.scope_kind === 'SCHOOL' ? (dto.organization_id ?? null) : null;
    if (!dto.grantor_authority_stamp) {
      try {
        dto.grantor_authority_stamp = (
          await service.delegableSet(who, dto.scope_kind, scope, store)
        ).authorityStamp;
      } catch {
        dto.grantor_authority_stamp = '0'.repeat(64);
      }
    }
    return service.issue(who, dto);
  };
  return { service, prisma, notify, issue };
}

/** Transition service over the same in-memory store. */
export function transitionHarness(store: MemoryGrantStore) {
  const { service } = issueHarness(store);
  return new PrincipalGrantTransitionsService(service);
}

/** Exit-fence prisma double: work items, remaining-grant count and transactions. */
/** Grant ids that carry a BP-GRANT-REVOKE-001 revocation fact (tests push into it). */
export const revokedGrantIds: string[] = [];

export function exitPrisma(store: MemoryGrantStore) {
  const liveGrants = (
    where: { tenant_id: string; principal_id: string },
    at: Date = new Date(),
  ) =>
    store.grants.filter(
      (g) =>
        g.tenant_id === where.tenant_id &&
        g.principal_id === where.principal_id &&
        g.status === 'ACTIVE' &&
        (g.effective_to === null || g.effective_to > at),
    );

  /**
   * The role and scope a grant page asks for, as the database applies them.
   * The effective_to clauses are already answered by `liveGrants`.
   */
  const scoped = (row: object, clause: object): boolean =>
    Object.entries(clause).every(([key, want]: [string, unknown]) => {
      if (key === 'AND')
        return (want as object[]).every((part) => scoped(row, part));
      if (key === 'OR')
        return (want as object[]).some((part) => scoped(row, part));
      if (!['scope_kind', 'organization_id', 'role'].includes(key)) return true;
      const have = (row as Record<string, unknown>)[key] ?? null;
      const list = (want as { in?: unknown[] } | null)?.in;
      return list ? list.includes(have) : have === want;
    });

  const items: Record<string, unknown>[] = [];
  const match = (r: Record<string, unknown>, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => r[k] === v);
  const prisma = {
    items,
    access_exit_work_items: {
      findMany: jest.fn(({ where }: { where: Record<string, unknown> }) =>
        Promise.resolve(items.filter((r) => match(r, where))),
      ),
      updateMany: jest.fn(
        ({
          where,
          data,
        }: {
          where: Record<string, unknown>;
          data: Record<string, unknown>;
        }) => {
          const hits = items.filter((r) => match(r, where));
          hits.forEach((r) => Object.assign(r, data));
          return Promise.resolve({ count: hits.length });
        },
      ),
    },
    access_grants: {
      count: jest.fn(
        ({ where }: { where: { tenant_id: string; principal_id: string } }) =>
          Promise.resolve(liveGrants(where).length),
      ),
      findMany: jest.fn(
        ({ where }: { where: { tenant_id: string; principal_id: string } }) =>
          Promise.resolve(
            liveGrants(where)
              .filter((g) => scoped(g, where))
              .map((g) => ({
                id: g.id,
                organization_id: g.organization_id,
                role: (g as { role?: string | null }).role ?? null,
                version: g.version,
                effective_from: g.effective_from,
              })),
          ),
      ),
    },
    access_grant_revocations: {
      findMany: jest.fn(
        ({ where }: { where: { grant_id: { in: string[] } } }) =>
          Promise.resolve(
            revokedGrantIds
              .filter((id) => where.grant_id.in.includes(id))
              .map((grant_id) => ({ grant_id })),
          ),
      ),
    },
  };
  // The database count of live, unrevoked grants (countUnrevokedLiveGrants):
  // its parameters are tenant, principal, the boundary instant, tenant.
  const $queryRaw = jest.fn(
    (
      _sql: TemplateStringsArray,
      tenantId: string,
      principalId: string,
      at: Date,
    ) =>
      Promise.resolve([
        {
          remaining: BigInt(
            liveGrants(
              { tenant_id: tenantId, principal_id: principalId },
              at,
            ).filter((g) => !revokedGrantIds.includes(g.id)).length,
          ),
        },
      ]),
  );
  const $transaction = jest.fn(
    (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(withTx),
  );
  const withTx = Object.assign(prisma, { $transaction, $queryRaw });
  return withTx;
}
