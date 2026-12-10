/**
 * G2.6 / G3.3, BP-TENANT-RESTRICT-001 FR-023 and BP-REVOCATION-001 FR-003/004.
 * Real PostgreSQL, real Prisma delegates, real guards and settlement handler.
 * The injected admission is SYNTHETIC TEST INPUT, not an approved release profile.
 * Authentication/provider ceremonies and the full enabled-operation census are
 * not established by this bounded counterexample. No fence is added by the test.
 */
import 'reflect-metadata';
import { randomUUID } from 'node:crypto';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { PrismaService } from '../prisma/prisma.service';
import { ErrorCode } from '../common/errors/error-codes';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments/finance-adjustments-admission.guard';
import type { FinanceAdjustmentsPrincipal } from '../finance-adjustments/finance-adjustments-admission.guard';
import { FinanceSettlementsController } from '../finance-adjustments/finance-settlements.controller';
import { FinanceSettlementsService } from '../finance-adjustments/finance-settlements.service';
import { FinanceCorrectionsService } from '../finance-adjustments/finance-corrections.service';
import { GLOBAL_CRITERIA } from '../identity/identity-requirement-gate';
import { buildFinanceReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { revokeRoleGrant } from '../auth/role-grants/role-grant-revoke.helper';
import { AuthorityGenerationService } from './authority-generation.service';
import { AuthorityGenerationGuard } from './authority-generation.guard';
import { LifecycleBoundaryGuard } from './lifecycle-boundary.guard';
import { TenantRestrictionService } from './tenant-restriction.service';
import { bumpPrincipalAuthority } from './authority-generation-bump.helper';
import { fenceFinanceEffect } from '../finance-adjustments/finance-effect-fence-helper';
import {
  barrier,
  seedEffectFenceFixture,
  type EffectFenceFixture,
} from './testing/pg-effect-fence.fixture';

const REQUIREMENT = 'BP-FIN-MANUAL-SETTLEMENT-001';
const TEST_ADMISSION = {
  ...EMPTY_RELEASE_ADMISSION,
  finance: buildFinanceReleaseAdmission([REQUIREMENT], {
    [REQUIREMENT]: Object.fromEntries(
      GLOBAL_CRITERIA.map((criterion) => [criterion, 'APPLIES']),
    ),
  }),
};
const reflector = new Reflector();
let effectDb: PrismaService;
let controlDb: PrismaService;
let fixture: EffectFenceFixture;
let controller: FinanceSettlementsController;

function boundaryContext(
  handler = FinanceSettlementsController.prototype.record,
) {
  return new ExecutionContextHost(
    [{ user: { sub: fixture.ids.actor, tenant_id: fixture.ids.tenant } }],
    FinanceSettlementsController,
    handler,
  );
}

function guards() {
  const generation = new AuthorityGenerationGuard(
    reflector,
    new AuthorityGenerationService(effectDb),
    effectDb,
  );
  const lifecycle = new LifecycleBoundaryGuard(reflector, effectDb);
  const capability = new FinanceAdjustmentsAdmissionGuard(
    reflector,
    effectDb,
    TEST_ADMISSION,
  );
  return {
    generation,
    lifecycle,
    capability,
    async admit() {
      const context = boundaryContext();
      expect(await generation.canActivate(context)).toBe(true);
      expect(await lifecycle.canActivate(context)).toBe(true);
      expect(await capability.canActivate(context)).toBe(true);
      const request = context.switchToHttp().getRequest<{
        financeAdjustmentsPrincipal?: FinanceAdjustmentsPrincipal;
      }>();
      const principal = request.financeAdjustmentsPrincipal;
      if (!principal)
        throw new Error('Real finance guard attached no principal');
      return principal;
    },
  };
}

async function restrict() {
  return new TenantRestrictionService(controlDb).restrict(
    fixture.ids.tenant,
    fixture.ids.admin,
    {
      kind: 'restrict',
      effective_at: new Date().toISOString(),
      reason: 'Synthetic effect-time race',
      intent_id: randomUUID(),
    },
  );
}

async function facts() {
  const where = { tenant_id: fixture.ids.tenant };
  return {
    settlements: await controlDb.ledger_settlements.count({ where }),
    collectionFacts: await controlDb.collection_settlements.count({ where }),
    audits: await controlDb.audit_logs.count({
      where: { ...where, action: 'finance.settlement.recorded' },
    }),
  };
}

function ownedFencesUrl(): string {
  const raw = process.env.BP_PG_FENCES_URL;
  if (!raw)
    throw new Error('BP_PG_FENCES_URL is required; use the owned runner');
  return raw;
}

// INV-VERIFY-014: behavioural cases register only against the runner-owned
// database. scripts/run-pg-effect-fences.mjs floors their count and rejects
// omissions and skips, so an absent database can never read as a pass.
if (!process.env.BP_PG_FENCES_URL) {
  describe('PG effect-fence harness admission', () => {
    it('requires the runner-owned database, without ambient fallback', () => {
      expect(ownedFencesUrl).toThrow(
        'BP_PG_FENCES_URL is required; use the owned runner',
      );
    });
  });
}
const describePg = process.env.BP_PG_FENCES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

describePg('PG effect fences on the runner-owned database', () => {
  beforeAll(async () => {
    const raw = ownedFencesUrl();
    const url = new URL(raw);
    if (
      url.hostname !== '127.0.0.1' ||
      !/^bp_job_pg_fences_[a-f0-9]+$/.test(url.pathname.slice(1)) ||
      process.env.DATABASE_URL !== raw ||
      process.env.PG_POOL_MAX !== '1'
    )
      throw new Error(
        'PG fences require the owned loopback database and two one-connection pools',
      );
    effectDb = new PrismaService();
    controlDb = new PrismaService();
    await Promise.all([effectDb.$connect(), controlDb.$connect()]);
    const [a, b] = await Promise.all([
      effectDb.$queryRaw<Array<{ pid: number; version: string }>>`
      SELECT pg_backend_pid() AS pid, current_setting('server_version_num') AS version`,
      controlDb.$queryRaw<Array<{ pid: number }>>`
      SELECT pg_backend_pid() AS pid`,
    ]);
    expect(Math.trunc(Number(a[0].version) / 10000)).toBe(17);
    expect(a[0].pid).not.toBe(b[0].pid);
    console.log(
      `PG_FENCES_CONNECTIONS effect_pid=${a[0].pid} control_pid=${b[0].pid} version=${a[0].version}`,
    );
  });

  beforeEach(async () => {
    fixture = await seedEffectFenceFixture(controlDb);
    controller = new FinanceSettlementsController(
      new FinanceSettlementsService(effectDb),
      new FinanceCorrectionsService(effectDb),
    );
  });

  afterAll(async () => {
    await Promise.all([effectDb?.$disconnect(), controlDb?.$disconnect()]);
  });

  it('active legitimate caller commits exactly one settlement, collection fact and audit; same-intent replay is not new work', async () => {
    const principal = await guards().admit();
    const committed = await controller.record(principal, fixture.body);
    expect(committed.money).toEqual({
      amount: '100.00',
      amount_minor: '10000',
      currency: 'KES',
      exponent: 2,
    });
    expect(await controller.record(principal, fixture.body)).toMatchObject({
      id: committed.id,
      replayed: true,
    });
    expect(await facts()).toEqual({
      settlements: 1,
      collectionFacts: 1,
      audits: 1,
    });
  });

  it.each([
    'tenant_restriction',
    'principal_revocation',
    'grant_revocation',
  ] as const)(
    '%s committed between authorization and effect refuses the already-admitted new settlement',
    async (kind) => {
      const admitted = barrier();
      const continueEffect = barrier();
      const boundary = guards();
      const pending = (async () => {
        const principal = await boundary.admit();
        admitted.release();
        await continueEffect.ready;
        return controller.record(principal, fixture.body);
      })();
      const outcome = Promise.allSettled([pending]);
      try {
        // The request is live but paused AFTER the actual deciding guards and
        // BEFORE its real handler, while the independent instance commits a fence.
        await Promise.race([
          admitted.ready,
          pending.then(() => {
            throw new Error('Request completed before barrier');
          }),
        ]);
        if (kind === 'tenant_restriction') {
          const changed = await restrict();
          expect(changed.state).toBe('in_force');
          await expect(
            boundary.lifecycle.canActivate(boundaryContext()),
          ).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTED });
        } else if (kind === 'principal_revocation') {
          await controlDb.$transaction((tx) =>
            bumpPrincipalAuthority(tx, {
              tenantId: fixture.ids.tenant,
              principalId: fixture.ids.actor,
              reason: 'ROLE',
              actorUserId: fixture.ids.admin,
            }),
          );
          await expect(
            boundary.generation.canActivate(boundaryContext()),
          ).rejects.toMatchObject({
            code: ErrorCode.AUTHORITY_GENERATION_STALE,
          });
        } else {
          await revokeRoleGrant(
            controlDb,
            {
              tenantId: fixture.ids.tenant,
              principalId: fixture.ids.admin,
              impersonated: false,
            },
            fixture.ids.grant,
            { intent_id: randomUUID(), reason: 'Synthetic race revocation' },
          );
          await expect(
            boundary.capability.canActivate(boundaryContext()),
          ).rejects.toMatchObject({
            code: ErrorCode.FINANCE_CAPABILITY_DENIED,
          });
        }
      } finally {
        continueEffect.release();
      }
      const [result] = await outcome;
      const observed = { outcome: result.status, ...(await facts()) };
      console.log(`PG_FENCES_RACE ${kind} ${JSON.stringify(observed)}`);
      expect(observed).toEqual({
        outcome: 'rejected',
        settlements: 0,
        collectionFacts: 0,
        audits: 0,
      });
      if (result.status === 'rejected') {
        expect(result.reason).toMatchObject({
          code:
            kind === 'tenant_restriction'
              ? ErrorCode.TENANT_RESTRICTED
              : kind === 'principal_revocation'
                ? ErrorCode.AUTHORITY_GENERATION_STALE
                : ErrorCode.FINANCE_CAPABILITY_DENIED,
        });
      }
    },
  );

  it('an admitted principal without its authority snapshot cannot commit new money', async () => {
    const principal = await guards().admit();
    const unstamped = {
      tenantId: principal.tenantId,
      organizationId: principal.organizationId,
      actorId: principal.actorId,
      operationId: principal.operationId,
    };
    await expect(
      controller.record(unstamped, fixture.body),
    ).rejects.toMatchObject({
      code: ErrorCode.AUTHORITY_GENERATION_STALE,
    });
    expect(await facts()).toEqual({
      settlements: 0,
      collectionFacts: 0,
      audits: 0,
    });
  });

  it('generation-zero admission commits and then replays without a generation insertion gap', async () => {
    fixture = await seedEffectFenceFixture(controlDb, false);
    const principal = await guards().admit();
    expect(principal.authoritySnapshot?.principalGeneration).toBe(0n);
    const committed = await controller.record(principal, fixture.body);
    expect(await controller.record(principal, fixture.body)).toMatchObject({
      id: committed.id,
      replayed: true,
    });
    expect(await facts()).toEqual({
      settlements: 1,
      collectionFacts: 1,
      audits: 1,
    });
  });

  it('a first principal-generation insertion after generation-zero admission refuses the effect', async () => {
    fixture = await seedEffectFenceFixture(controlDb, false);
    const principal = await guards().admit();
    await controlDb.$transaction((tx) =>
      bumpPrincipalAuthority(tx, {
        tenantId: fixture.ids.tenant,
        principalId: fixture.ids.actor,
        reason: 'ROLE',
        actorUserId: fixture.ids.admin,
      }),
    );
    await expect(
      controller.record(principal, fixture.body),
    ).rejects.toMatchObject({ code: ErrorCode.AUTHORITY_GENERATION_STALE });
    expect(await facts()).toEqual({
      settlements: 0,
      collectionFacts: 0,
      audits: 0,
    });
  });

  it.each([
    'tenant_restriction',
    'principal_revocation',
    'grant_revocation',
    'grant_status_transition',
  ] as const)(
    'the production fence holds %s until its enclosing transaction ends, including generation-zero subjects',
    async (kind) => {
      fixture = await seedEffectFenceFixture(controlDb, false);
      const principal = await guards().admit();
      const locked = barrier();
      const release = barrier();
      const observer = new PrismaService();
      await observer.$connect();
      const [control] = await controlDb.$queryRaw<
        Array<{ pid: number }>
      >`SELECT pg_backend_pid() AS pid`;
      const held = effectDb.$transaction(
        async (tx) => {
          await fenceFinanceEffect(tx, principal);
          locked.release();
          await release.ready;
        },
        { timeout: 60000, maxWait: 30000 },
      );
      const heldOutcome = Promise.allSettled([held]);
      let revocation: Promise<unknown> | undefined;
      try {
        await Promise.race([
          locked.ready,
          held.then(() => {
            throw new Error('Fence transaction ended before lock barrier');
          }),
        ]);
        revocation =
          kind === 'tenant_restriction'
            ? restrict()
            : kind === 'principal_revocation'
              ? controlDb.$transaction((tx) =>
                  bumpPrincipalAuthority(tx, {
                    tenantId: fixture.ids.tenant,
                    principalId: fixture.ids.actor,
                    reason: 'ROLE',
                    actorUserId: fixture.ids.admin,
                  }),
                )
              : kind === 'grant_revocation'
                ? revokeRoleGrant(
                    controlDb,
                    {
                      tenantId: fixture.ids.tenant,
                      principalId: fixture.ids.admin,
                      impersonated: false,
                    },
                    fixture.ids.grant,
                    { intent_id: randomUUID(), reason: 'Lock proof' },
                  )
                : controlDb.access_grants.updateMany({
                    where: {
                      id: fixture.ids.grant,
                      tenant_id: fixture.ids.tenant,
                      organization_id: fixture.ids.school,
                    },
                    data: { status: 'REVOKED', version: { increment: 1 } },
                  });
        const revoked = Promise.allSettled([revocation]);
        let blocked = false;
        for (let attempt = 0; attempt < 100; attempt += 1) {
          const [row] = await observer.$queryRaw<
            Array<{ blocked: boolean }>
          >`SELECT cardinality(pg_blocking_pids(${control.pid}::integer)) > 0 AS blocked`;
          if (row.blocked) {
            blocked = true;
            break;
          }
          await new Promise<void>((resolve) => setTimeout(resolve, 20));
        }
        expect(blocked).toBe(true);
        console.log(
          `PG_FENCES_LOCK ${kind} blocked_until_transaction_end=true generation_zero=true`,
        );
        release.release();
        expect(await heldOutcome).toEqual([
          { status: 'fulfilled', value: undefined },
        ]);
        expect((await revoked)[0].status).toBe('fulfilled');
      } finally {
        release.release();
        await heldOutcome;
        await Promise.allSettled(revocation ? [revocation] : []);
        await observer.$disconnect();
      }
    },
    120000,
  );

  it('a committed fact remains durable under restriction, but its ordinary read is not a retained reconciliation path', async () => {
    const principal = await guards().admit();
    const committed = await controller.record(principal, fixture.body);
    await restrict();
    // A service read demonstrates persistence ONLY, not HTTP retained access.
    expect(await controller.get(principal, committed.id)).toMatchObject({
      id: committed.id,
      intent_id: fixture.body.intent_id,
    });
    expect(await facts()).toEqual({
      settlements: 1,
      collectionFacts: 1,
      audits: 1,
    });
    const readContext = new ExecutionContextHost(
      [{ user: { sub: fixture.ids.admin, tenant_id: fixture.ids.tenant } }],
      FinanceSettlementsController,
      FinanceSettlementsController.prototype.get,
    );
    await expect(
      new LifecycleBoundaryGuard(reflector, effectDb).canActivate(readContext),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_RESTRICTED });
    console.log(
      'PG_FENCES_PRESERVATION committed_fact=durable ordinary_read=denied retained_reconciliation=NOT_PROVEN',
    );
  });
});
