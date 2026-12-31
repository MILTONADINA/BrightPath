import { Prisma } from '@prisma/client';
import { type GrantScopeKind } from '../common/capabilities/principal-capabilities.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { lockPersonDuties } from './person-duty-lock.helper';
import { refuse } from './principal-capabilities.helper';
import { readDutyRulesInForce } from './duty-conflicts/duty-rules-in-force.helper';
import { assertReinstatementKeepsDutiesApart } from './duty-conflicts/duty-grant-check.helper';
import {
  type HeldGrantQuery,
  readHeldGrants,
} from './duty-conflicts/duty-held-grants.helper';

/** One grant row (FEATURE-30). Authority comes only from these, never a label. */
export interface GrantRecord {
  id: string;
  tenant_id: string;
  scope_kind: GrantScopeKind;
  organization_id: string | null;
  principal_id: string;
  operations: string[];
  purposes: string[];
  forbidden_purposes: string[];
  delegable: boolean;
  mfa_condition: 'NONE' | 'REQUIRED';
  effective_from: Date;
  effective_to: Date | null;
  status: 'ACTIVE' | 'REVOKED' | 'SUPERSEDED';
  version: number;
  parent_grant_id: string | null;
  granted_by: string;
  intent_id: string;
  request_digest: string;
  grant_key: string;
  created_at: Date;
}

export type NewGrant = Omit<GrantRecord, 'id' | 'created_at'>;

export interface GrantEventRecord {
  tenant_id: string;
  organization_id: string | null;
  grant_id: string;
  kind: 'ISSUED' | 'NARROWED' | 'REVOKED' | 'REINSTATED';
  from_version: number | null;
  to_version: number;
  effective_at: Date;
  actor_id: string;
  intent_id: string;
  request_digest: string;
  reason: string | null;
}

/** Fields a compare-and-set transition may change. */
export type GrantTransitionPatch = Partial<
  Pick<GrantRecord, 'status' | 'effective_to' | 'version'>
>;

export interface DutyConflictRecord {
  operation_a: string;
  operation_b: string;
}

/** A duty held: tenant-wide when `organization_id` is null. */
export interface HeldDuty {
  organization_id: string | null;
  operations: string[];
}

/**
 * Every read and write carries the tenant and, where school-scoped, the leaf
 * school explicitly: backend Prisma bypasses RLS (CLAUDE.md rule 8).
 */
export interface GrantStore {
  transaction<T>(fn: (store: GrantStore) => Promise<T>): Promise<T>;
  /** Grants live at `at` for the principal at this school or tenant-wide. */
  findLiveGrants(input: {
    tenantId: string;
    principalId: string;
    organizationId: string | null;
    at: Date;
  }): Promise<GrantRecord[]>;
  /**
   * The same read with its completeness. The read is capped, so `complete` is
   * false when the cap was reached: the grants are true but are not the
   * principal's full set, and a set decision ("fence ALL", "NO conflicting
   * duty") must not be made from them.
   */
  findLiveGrantSet(input: {
    tenantId: string;
    principalId: string;
    organizationId: string | null;
    at: Date;
  }): Promise<{ grants: GrantRecord[]; complete: boolean }>;
  /**
   * What the person holds for a duty-rule check (feature 82 FR-019). Optional
   * only so partial test doubles compile; the Prisma store always has it.
   */
  findHeldGrants?(query: HeldGrantQuery): Promise<GrantRecord[]>;
  findGrant(tenantId: string, grantId: string): Promise<GrantRecord | null>;
  /** The one ACTIVE row holding `grantKey`, whatever its window. */
  findActiveGrantByKey(
    tenantId: string,
    principalId: string,
    grantKey: string,
  ): Promise<GrantRecord | null>;
  findGrantByIntent(
    tenantId: string,
    intentId: string,
  ): Promise<GrantRecord | null>;
  findEventByIntent(
    tenantId: string,
    intentId: string,
  ): Promise<GrantEventRecord | null>;
  listGrants(input: {
    tenantId: string;
    organizationId: string;
    principalId?: string;
    cursor?: string;
    take: number;
  }): Promise<GrantRecord[]>;
  organizationInTenant(
    tenantId: string,
    organizationId: string,
  ): Promise<boolean>;
  dutyConflicts(
    tenantId: string,
    organizationId: string | null,
  ): Promise<DutyConflictRecord[]>;
  /** The per-person duty lock, to the end of this transaction (FR-037). */
  lockPerson(tenantId: string, principalId: string): Promise<void>;
  /**
   * Every duty the person holds or is scheduled to hold, tenant-wide and at
   * every school, rows ended by a revocation fact excluded. Read to the end,
   * so it is never partial (FR-038).
   */
  findHeldDuties(input: {
    tenantId: string;
    principalId: string;
    at: Date;
  }): Promise<HeldDuty[]>;
  createGrant(grant: NewGrant): Promise<GrantRecord>;
  /** Applies `patch` only when the row still has `expectedVersion`; returns rows changed. */
  transitionGrant(input: {
    tenantId: string;
    grantId: string;
    expectedVersion: number;
    expectedStatus: GrantRecord['status'];
    patch: GrantTransitionPatch;
  }): Promise<number>;
  appendEvent(event: GrantEventRecord): Promise<void>;
}

const GRANT_LIST_MAX = 100;
const LIVE_GRANT_MAX = 200;
/** The most duties one person's duty check reads (INV-TRUTH-006). */
const HELD_DUTY_CEILING = 200;

/** Past the ceiling the check could miss the duty it is there to find, so the
 * write is refused: a partial list is never decided on (feature-30 FR-036). */
function assertHeldDutyCeiling(count: number): void {
  if (count > HELD_DUTY_CEILING)
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'Too many duties held to check this combination',
    );
}

/** PrismaService or a transaction client; only the root client can open a transaction. */
export type GrantClient = Prisma.TransactionClient & { $transaction?: unknown };

/** The tables the store touches, so a writer holding a narrower client can use it. */
type GrantStoreClient = Pick<
  Prisma.TransactionClient,
  | 'access_grants'
  | 'access_grant_events'
  | 'access_grant_revocations'
  | 'access_duty_conflicts'
  | 'organizations'
  | '$executeRaw'
  | '$queryRaw'
> & { $transaction?: unknown };

type InteractiveTransaction = (
  fn: (tx: Prisma.TransactionClient) => Promise<unknown>,
) => Promise<unknown>;

/**
 * The duty pairs that bind this tenant and school: the recorded pairs plus the
 * published versions in force (feature 82 FR-017). One read for every grant
 * write path.
 */
export async function readDutyConflicts(
  client: Pick<Prisma.TransactionClient, 'access_duty_conflicts' | '$queryRaw'>,
  tenantId: string,
  organizationId: string | null,
): Promise<DutyConflictRecord[]> {
  const existing = await client.access_duty_conflicts.findMany({
    where: {
      tenant_id: tenantId,
      OR: [{ organization_id: null }, { organization_id: organizationId }],
    },
    select: { operation_a: true, operation_b: true },
    take: LIVE_GRANT_MAX + 1,
  });
  // Part of the rules proves nothing about the rest (INV-TRUTH-004).
  if (existing.length > LIVE_GRANT_MAX)
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'This combination of duties is not allowed',
    );
  const published = await readDutyRulesInForce(
    client,
    tenantId,
    organizationId,
  );
  return [...existing, ...published];
}

/** Prisma adapter. `client` is the root PrismaService or a transaction client. */
export function createPrismaGrantStore(client: GrantStoreClient): GrantStore {
  const store: GrantStore = {
    async transaction<T>(fn: (s: GrantStore) => Promise<T>): Promise<T> {
      const open = client.$transaction as InteractiveTransaction | undefined;
      if (typeof open !== 'function') return fn(store);
      return (await open.call(client, (tx) =>
        fn(createPrismaGrantStore(tx)),
      )) as T;
    },
    async findLiveGrants(input) {
      return (await store.findLiveGrantSet(input)).grants;
    },
    async findLiveGrantSet({ tenantId, principalId, organizationId, at }) {
      const scope: Prisma.access_grantsWhereInput[] = [
        { scope_kind: 'TENANT', organization_id: null },
      ];
      if (organizationId) {
        scope.push({ scope_kind: 'SCHOOL', organization_id: organizationId });
      }
      const rows = await client.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          principal_id: principalId,
          status: 'ACTIVE',
          effective_from: { lte: at },
          AND: [
            { OR: [{ effective_to: null }, { effective_to: { gt: at } }] },
            { OR: scope },
          ],
        },
        orderBy: { id: 'asc' },
        take: LIVE_GRANT_MAX,
      });
      return {
        grants: rows as unknown as GrantRecord[],
        complete: rows.length < LIVE_GRANT_MAX,
      };
    },
    findHeldGrants: (query) => readHeldGrants(client, query),
    async findGrant(tenantId, grantId) {
      const row = await client.access_grants.findFirst({
        where: { id: grantId, tenant_id: tenantId },
      });
      return row as unknown as GrantRecord | null;
    },
    async findActiveGrantByKey(tenantId, principalId, grantKey) {
      const row = await client.access_grants.findFirst({
        where: {
          tenant_id: tenantId,
          principal_id: principalId,
          grant_key: grantKey,
          status: 'ACTIVE',
        },
      });
      return row as unknown as GrantRecord | null;
    },
    async findGrantByIntent(tenantId, intentId) {
      const row = await client.access_grants.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
      });
      return row as unknown as GrantRecord | null;
    },
    async findEventByIntent(tenantId, intentId) {
      const row = await client.access_grant_events.findFirst({
        where: { tenant_id: tenantId, intent_id: intentId },
      });
      return row as unknown as GrantEventRecord | null;
    },
    async listGrants({ tenantId, organizationId, principalId, cursor, take }) {
      const rows = await client.access_grants.findMany({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          scope_kind: 'SCHOOL',
          ...(principalId ? { principal_id: principalId } : {}),
          ...(cursor ? { id: { gt: cursor } } : {}),
        },
        orderBy: { id: 'asc' },
        take: Math.min(Math.max(take, 1), GRANT_LIST_MAX),
      });
      return rows as unknown as GrantRecord[];
    },
    async organizationInTenant(tenantId, organizationId) {
      const row = await client.organizations.findFirst({
        where: { id: organizationId, tenant_id: tenantId },
        select: { id: true },
      });
      return row !== null;
    },
    dutyConflicts: (tenantId, organizationId) =>
      readDutyConflicts(client, tenantId, organizationId),
    lockPerson: (tenantId, principalId) =>
      lockPersonDuties(client, tenantId, principalId),
    async findHeldDuties({ tenantId, principalId, at }) {
      const held: HeldDuty[] = [];
      let after: string | undefined;
      for (;;) {
        const rows = await client.access_grants.findMany({
          where: {
            tenant_id: tenantId,
            principal_id: principalId,
            status: 'ACTIVE',
            OR: [{ effective_to: null }, { effective_to: { gt: at } }],
            ...(after ? { id: { gt: after } } : {}),
          },
          orderBy: { id: 'asc' },
          take: LIVE_GRANT_MAX,
        });
        if (rows.length === 0) return held;
        const revoked = await client.access_grant_revocations.findMany({
          where: {
            tenant_id: tenantId,
            grant_id: { in: rows.map((row) => row.id) },
          },
          select: { grant_id: true },
          take: LIVE_GRANT_MAX,
        });
        const ended = new Set(revoked.map((row) => row.grant_id));
        held.push(...rows.filter((row) => !ended.has(row.id)));
        assertHeldDutyCeiling(held.length);
        if (rows.length < LIVE_GRANT_MAX) return held;
        after = rows[rows.length - 1].id;
      }
    },
    async createGrant(grant) {
      const row = await client.access_grants.create({
        data: grant,
      });
      return row as unknown as GrantRecord;
    },
    async transitionGrant({
      tenantId,
      grantId,
      expectedVersion,
      expectedStatus,
      patch,
    }) {
      // Reinstatement gives duties back, so it is checked like an issue (FR-019).
      if (expectedStatus === 'REVOKED' && patch.status === 'ACTIVE') {
        await assertReinstatementKeepsDutiesApart(
          store,
          { tenantId, grantId, expectedVersion },
          new Date(),
        );
      }
      const result = await client.access_grants.updateMany({
        where: {
          id: grantId,
          tenant_id: tenantId,
          version: expectedVersion,
          status: expectedStatus,
        },
        data: { ...patch, updated_at: new Date() },
      });
      return result.count;
    },
    async appendEvent(event) {
      await client.access_grant_events.create({ data: event });
    },
  };
  return store;
}
