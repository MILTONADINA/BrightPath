/**
 * The real route chain over in-memory stores: controller, lifecycle authority,
 * grant adapter, source resolver, both step-up adapters and
 * PurposeElevationVerifier. The service behind each controller is a spy.
 */
import { operatorGrantTables } from './authority-source.operator-grant.spec-helper';
import { PurposeElevationVerifier } from '../web-credentials/purpose-elevation.helper';
import { SessionElevationStore } from '../web-credentials/session-elevation.store';
import type { ElevationPurpose } from '../web-credentials/session-elevation.policy';
import { DeletionPlanController } from '../../platform/tenant-lifecycle/deletion-plan.controller';
import { DomainClaimController } from '../../platform/tenant-lifecycle/domain-claim.controller';
import { SlugClaimController } from '../../platform/tenant-lifecycle/slug-claim.controller';
import { SchoolMoveController } from '../../tenancy-lifecycle/school-move.controller';
import { SchoolRenameController } from '../../tenancy-lifecycle/school-rename.controller';
import { StaffTransferController } from '../../tenancy-lifecycle/staff-transfer.controller';
import { CommercialOfferController } from '../../tenancy-lifecycle/commercial-offer.controller';
import { EntitlementSuspensionController } from '../../tenancy-lifecycle/entitlement-suspension.controller';
import { LifecycleTimelineController } from '../../tenancy-lifecycle/lifecycle-timeline.controller';
import { SchoolArchiveController } from '../../tenancy-lifecycle/school-archive.controller';
import { SchoolCreateController } from '../../tenancy-lifecycle/school-create.controller';
import { SessionElevationTenancyLifecycleStepUp } from '../../tenancy-lifecycle/session-elevation-step-up.adapter';
import { TenancyLifecycleAuthority } from '../../tenancy-lifecycle/tenancy-lifecycle-authority.port';
import { TenantCancellationController } from '../../tenancy-lifecycle/tenant-cancellation.controller';
import { TenantSubscriptionTermsController } from '../../tenancy-lifecycle/tenant-subscription-terms.controller';
import { AuthoritySourceResolver } from './authority-source.resolver';
import {
  NOW,
  memoryRosterMark,
  ownerRecord,
  rosterFixture,
} from './authority-source.spec-helper';
import { RoleGrantTenancyLifecycleGrants } from './role-grant-module-adapters';
import { RoleGrantResolver } from './role-grant.resolver';
import { SessionElevationTenantOwnerStepUp } from './session-elevation-owner-step-up';

export const OWNER = '22222222-2222-4222-8222-222222222222';
export const OPERATOR = '33333333-3333-4333-8333-333333333333';
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ID = '44444444-4444-4444-8444-444444444444';

function elevationTable() {
  const rows: Array<Record<string, unknown>> = [];
  const matches = (
    row: Record<string, unknown>,
    where: Record<string, unknown>,
  ) => Object.entries(where).every(([k, v]) => row[k] === v);
  const session_elevations = {
    updateMany: (q: {
      where: Record<string, unknown>;
      data: Record<string, unknown>;
    }) => {
      const hit = rows.filter((row) => matches(row, q.where));
      hit.forEach((row) => Object.assign(row, q.data));
      return Promise.resolve({ count: hit.length });
    },
    create: (q: { data: Record<string, unknown> }) => {
      rows.push({ revoked_at: null, ...q.data });
      return Promise.resolve(q.data);
    },
    findFirst: (q: { where: Record<string, unknown> }) =>
      Promise.resolve(
        [...rows].reverse().find((row) => matches(row, q.where)) ?? null,
      ),
  };
  const tx = { session_elevations };
  return {
    ...tx,
    $transaction: (cb: (t: typeof tx) => unknown) => Promise.resolve(cb(tx)),
  };
}

type Where = { id: string; tenant_id: string | null };

export function elevationWorld(
  holder: 'owner' | 'operator',
  capability: string,
  options: {
    rostered?: boolean;
    ownerPersonId?: string;
    platformGrant?: boolean;
  } = {},
) {
  const person = holder === 'owner' ? OWNER : OPERATOR;
  const sessionTenant = holder === 'owner' ? TENANT : null;
  const profiles = [
    { id: OWNER, tenant_id: TENANT, status: 'active', archived_at: null },
    { id: OPERATOR, tenant_id: null, status: 'active', archived_at: null },
  ];
  const findFirst = ({ where }: { where: Where }) =>
    Promise.resolve(
      profiles.find(
        (p) => p.id === where.id && p.tenant_id === where.tenant_id,
      ) ?? null,
    );
  const empty = { findMany: () => Promise.resolve([]) };
  // FR-094: the stored grant, held by the operator unless a test withholds it.
  const stored = operatorGrantTables(() =>
    options.platformGrant === false ? [] : [OPERATOR],
  );
  const prisma = {
    profiles: { findFirst, ...stored.profiles },
    access_grants: stored.access_grants,
    access_grant_revocations: empty,
    platform_grant_revocations: empty,
  };
  const store = new SessionElevationStore(elevationTable() as never);
  const runtime = {
    context: {
      policy: { sessionHandle: () => 'handle' },
      store: {
        load: () =>
          Promise.resolve({
            binding: {
              userId: person,
              tenantId: sessionTenant,
              sessionId: 's-acting',
              generation: 1,
            },
          }),
      },
      crypto: { digestHandle: () => 'digest' },
    },
    purposeElevation: new PurposeElevationVerifier({
      bindings: {
        active: () =>
          Promise.resolve([{ providerFactorId: 'f1', factorVersion: 1 }]),
      } as never,
      elevations: store,
      platformOperator: (userId: string) =>
        Promise.resolve(options.platformGrant !== false && userId === OPERATOR),
    }),
  };
  const roster = rosterFixture({
    personId: options.rostered === false ? 'someone-else' : OPERATOR,
    capabilities: [capability],
  });
  const ownerOf = jest.fn((tenantId: string) =>
    Promise.resolve(
      ownerRecord({ tenantId, ownerPersonId: options.ownerPersonId ?? OWNER }),
    ),
  );
  const resolver = new AuthoritySourceResolver(
    prisma as never,
    { nominationsFor: () => Promise.resolve([]) },
    { ownerOf },
    new SessionElevationTenantOwnerStepUp(runtime as never),
    { current: () => Promise.resolve(roster.current()) },
    memoryRosterMark(),
  );
  const authority = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(
      new RoleGrantResolver(prisma as never),
      resolver,
    ),
    new SessionElevationTenancyLifecycleStepUp(runtime as never),
  );

  // `items` is what the owner views of a plan and a timeline page read.
  const spy = jest.fn((..._args: unknown[]) =>
    Promise.resolve({ ok: true, items: [] }),
  );
  const service = {
    create: spy,
    archive: spy,
    cancel: spy,
    createDryRun: spy,
    execute: spy,
    read: spy,
    page: spy,
    suspend: spy,
    lift: spy,
    start: spy,
    createDraft: spy,
    approve: spy,
    rename: spy,
    topology: spy,
    move: spy,
    transfer: spy,
    reserve: spy,
    confirm: spy,
    release: spy,
    request: spy,
    verify: spy,
    rotate: spy,
    remove: spy,
  } as never;
  const controllers = {
    schoolCreate: new SchoolCreateController(authority, service),
    schoolArchive: new SchoolArchiveController(authority, service),
    cancellation: new TenantCancellationController(authority, service),
    deletionPlan: new DeletionPlanController(authority, service),
    timeline: new LifecycleTimelineController(authority, service),
    suspension: new EntitlementSuspensionController(authority, service),
    terms: new TenantSubscriptionTermsController(
      authority,
      service,
      service,
      {} as never,
      { invalidateTenantCache: jest.fn() } as never,
    ),
    offers: new CommercialOfferController(authority, service),
    schoolRename: new SchoolRenameController(authority, service),
    schoolMove: new SchoolMoveController(authority, service),
    staffTransfer: new StaffTransferController(authority, service),
    slug: new SlugClaimController(authority, service),
    domain: new DomainClaimController(authority, service),
  };

  return {
    person,
    tenant: TENANT,
    id: ID,
    dto: { intent_id: ID } as never,
    authority,
    ownerOf,
    controllers,
    resolver,
    runtime,
    effects: () => spy.mock.calls.length,
    request: () =>
      ({
        __bff: true,
        user: { sub: person, userId: person, tenant_id: sessionTenant },
        organizationScope: { tenantWide: true, organizationIds: [] },
        headers: {},
      }) as never,
    elevate: (purpose: ElevationPurpose) =>
      store.grant(
        {
          tenantId: sessionTenant,
          userId: person,
          sessionId: 's-acting',
          sessionGeneration: 1,
        },
        purpose,
        { id: 'f1', version: 1 },
        'PASSWORD_TOTP',
        NOW.getTime() - 60_000,
      ),
  };
}
