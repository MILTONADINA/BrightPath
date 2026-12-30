/**
 * US-14.4 / FR-011 / BP-TENANT-ARCHIVE-AC-001 wiring: each of the four effect
 * kinds is refused after archive THROUGH ITS REAL CALL SITE (SupabaseGuard,
 * JobDrainService.drain, dispatchExternalDeliveryOnce, SyncUpsertService and
 * SyncDeleteAuthzService), admitted before archive and after restore, and a
 * job or provider reconcile of an effect initiated before the archive still
 * passes. ARCHIVE_ALLOWED_FROM is empty (undecided), so the transition rows
 * are injected directly into the mocked lifecycle store.
 */
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { SupabaseGuard } from '../auth/supabase.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SentryService } from '../common/monitoring/sentry.service';
import { PrismaService } from '../prisma/prisma.service';
import { JobDrainService } from '../queues/job-drain.service';
import { dispatchExternalDeliveryOnce } from '../queues/job-external-effect.helper';
import { JobReaperService } from '../queues/job-reaper.service';
import { QueuedIntentAuthorityGate } from '../queues/queued-intent-authority.helper';
import { AuthorityGenerationService } from '../tenancy-lifecycle/authority-generation.service';
import { EmailProcessor } from '../queues/processors/email.processor';
import { ImportProcessor } from '../queues/processors/import.processor';
import { ReportProcessor } from '../queues/processors/report.processor';
import { SmsProcessor } from '../queues/processors/sms.processor';
import { SyncDeleteAuthzService } from '../sync/sync-delete-authz.service';
import { SyncUpsertService } from '../sync/sync-upsert.service';
import { ARCHIVE_ALLOWED_FROM } from '../common/graph-domain-persistence-policy-helper';
import {
  admitTenantJob,
  admitTenantSession,
  jobEffectRequest,
} from './tenant-archive-admission.helper';
import {
  resetTenantArchiveBlockedEffects,
  tenantArchiveBlockedEffectsSnapshot,
} from './tenant-effect-gate.helper';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const HOUR = 60 * 60 * 1000;
const ARCHIVED_AT = new Date(Date.now() - 2 * HOUR);
const BEFORE_ARCHIVE = new Date(ARCHIVED_AT.getTime() - HOUR);
const AFTER_ARCHIVE = new Date(ARCHIVED_AT.getTime() + HOUR);

const archived = {
  tenant_id: TENANT,
  version: 3,
  from_state: 'CANCELED',
  to_state: 'ARCHIVED',
  effective_at: ARCHIVED_AT,
  created_at: ARCHIVED_AT,
  request_digest: 'd',
};
const restored = {
  ...archived,
  version: 4,
  from_state: 'ARCHIVED',
  to_state: 'CANCELED',
  effective_at: new Date(Date.now() - HOUR),
};
const PHASES = [
  ['before archive', null, true],
  ['after archive', archived, false],
  ['after restore', restored, true],
] as const;

function lifecycle(latest: unknown) {
  return { findFirst: jest.fn().mockResolvedValue(latest) };
}

async function codeOf(p: Promise<unknown>): Promise<string | undefined> {
  try {
    await p;
    return undefined;
  } catch (error) {
    return error instanceof DomainException
      ? error.code
      : `OTHER:${(error as Error).message}`;
  }
}

const ARCHIVED_CODE = ErrorCode.TENANT_ARCHIVED_EFFECT_DENIED;

describe('US-14.4 archive effect wiring (BP-TENANT-ARCHIVE-AC-001)', () => {
  beforeEach(() => resetTenantArchiveBlockedEffects());

  it('precondition: every archive edge is still undecided, so rows are injected', () => {
    expect(ARCHIVE_ALLOWED_FROM).toHaveLength(0);
  });

  describe('session: SupabaseGuard tenant-scoped principal admission', () => {
    function guardFor(latest: unknown) {
      const reflector = { getAllAndOverride: jest.fn().mockReturnValue(false) };
      const guard = new SupabaseGuard(
        reflector as unknown as Reflector,
        {
          tenant_lifecycle_transitions: lifecycle(latest),
        } as never,
      );
      const passportProto = Object.getPrototypeOf(Object.getPrototypeOf(guard));
      Object.defineProperty(passportProto, 'canActivate', {
        value: jest.fn().mockResolvedValue(true),
        configurable: true,
        writable: true,
      });
      return guard;
    }
    const ctx = (method: string) =>
      ({
        getHandler: () => undefined,
        getClass: () => class {},
        switchToHttp: () => ({
          getRequest: () => ({
            method,
            headers: {},
            user: { sub: 'u-1', tenant_id: TENANT },
          }),
        }),
      }) as unknown as ExecutionContext;

    it.each(PHASES)('%s', async (_label, latest, admitted) => {
      const code = await codeOf(guardFor(latest).canActivate(ctx('POST')));
      expect(code).toBe(admitted ? undefined : ARCHIVED_CODE);
    });

    it('reads (audit and recovery state included) never go through the gate', async () => {
      const store = { tenant_lifecycle_transitions: lifecycle(archived) };
      await admitTenantSession(store as never, {
        method: 'GET',
        user: { tenant_id: TENANT },
      });
      expect(
        store.tenant_lifecycle_transitions.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('fails closed when no lifecycle store is available', async () => {
      expect(
        await codeOf(
          admitTenantSession(undefined, {
            method: 'POST',
            user: { tenant_id: TENANT },
          }),
        ),
      ).toBe(ARCHIVED_CODE);
    });
  });

  describe('job: JobDrainService claim -> gate -> handler', () => {
    async function drainWith(
      latest: unknown,
      job: Record<string, unknown> = {},
    ) {
      const update = jest.fn().mockResolvedValue({});
      const report = { process: jest.fn().mockResolvedValue({}) };
      const row = {
        id: 'job-1',
        queue: 'report',
        // INV-SEC-113: a catalogued kind with a payload bound to the row's tenant.
        name: 'generate-report-card',
        payload: { studentId: TENANT, termId: TENANT, tenantId: TENANT },
        attempts: 0,
        max_attempts: 3,
        tenant_id: TENANT,
        organization_id: null,
        actor_user_id: null,
        effect_id: 'effect-1',
        schedule_run_id: null,
        lease_token: 'lease-1',
        lease_expires_at: new Date(Date.now() + HOUR),
        ...job,
      };
      // The lease claim (SELECT due ... FOR UPDATE SKIP LOCKED, then UPDATE
      // ... RETURNING) hands out the row once; the lease-fence check holds.
      let claimed = false;
      const queryRaw = jest.fn((query: { strings: readonly string[] }) => {
        const sql = query.strings.join(' ');
        if (sql.includes('SKIP LOCKED')) {
          return Promise.resolve(
            claimed ? [] : [{ id: row.id, tenant_id: row.tenant_id }],
          );
        }
        if (sql.includes('RETURNING id, queue')) {
          claimed = true;
          return Promise.resolve([row]);
        }
        if (sql.includes('lease_token ='))
          return Promise.resolve([{ id: row.id }]);
        return Promise.resolve([]);
      });
      const tx = {
        $queryRaw: queryRaw,
        $executeRaw: jest.fn().mockResolvedValue(1),
        job_queue: { update },
      };
      const prisma = {
        tenant_lifecycle_transitions: lifecycle(latest),
        $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
        job_queue: { update, count: jest.fn().mockResolvedValue(0) },
        // FR-009: no versioned drain policy row -> pre-feature drain behaviour.
        job_schedule_policies: { findFirst: jest.fn().mockResolvedValue(null) },
        // Job gate (authority + entitlement) is open for the live tenant, so
        // the archive gate is the only refusal under test.
        tenants: { findFirst: jest.fn().mockResolvedValue({ id: TENANT }) },
        tenant_subscription: {
          findUnique: jest
            .fn()
            .mockResolvedValue({ status: 'active', current_period_end: null }),
        },
      };
      const generations = {
        bump: jest.fn(),
        readCommitted: jest.fn(),
        assertCurrentAuthority: jest.fn(),
      };
      const moduleRef = await Test.createTestingModule({
        providers: [
          JobDrainService,
          { provide: PrismaService, useValue: prisma },
          {
            provide: JobReaperService,
            useValue: { reclaimOrphaned: jest.fn().mockResolvedValue(0) },
          },
          { provide: EmailProcessor, useValue: { process: jest.fn() } },
          { provide: SmsProcessor, useValue: { process: jest.fn() } },
          { provide: ReportProcessor, useValue: report },
          { provide: ImportProcessor, useValue: { process: jest.fn() } },
          { provide: SentryService, useValue: { captureException: jest.fn() } },
          // The real queued-intent authority gate: these report jobs carry no
          // principal, so it admits them as system jobs without a generation
          // read; the archive gate under test is the only refusal source.
          QueuedIntentAuthorityGate,
          { provide: AuthorityGenerationService, useValue: generations },
        ],
      }).compile();
      await moduleRef.get(JobDrainService).drain(1);
      expect(generations.readCommitted).not.toHaveBeenCalled();
      expect(generations.assertCurrentAuthority).not.toHaveBeenCalled();
      return { report, update };
    }

    it.each(PHASES)('%s', async (_label, latest, admitted) => {
      const { report, update } = await drainWith(latest);
      expect(report.process).toHaveBeenCalledTimes(admitted ? 1 : 0);
      if (!admitted) {
        // Refused before the handler and kept for retry, so restore resumes it.
        expect(update).toHaveBeenCalledWith(
          expect.objectContaining({
            data: expect.objectContaining({ status: 'pending' }),
          }),
        );
        expect(tenantArchiveBlockedEffectsSnapshot().job).toBe(1);
      }
    });

    // No `reconcile.*` job kind is registered yet, so INV-SEC-113 refuses one
    // at the drain before any gate; the archive allowance is proved on the
    // drain's archive admission itself.
    const reconcileJob = (initiatedAt: Date) => ({
      name: 'reconcile.report-delivery',
      tenant_id: TENANT,
      payload: { reconcile_initiated_at: initiatedAt.toISOString() },
    });
    const archivedStore = () => ({
      tenant_lifecycle_transitions: lifecycle(archived),
    });

    it('a reconcile job for an effect initiated before the archive still runs', async () => {
      await expect(
        admitTenantJob(archivedStore(), reconcileJob(BEFORE_ARCHIVE)),
      ).resolves.toBeUndefined();
    });

    it('a reconcile job for an effect initiated after the archive is a new effect', async () => {
      expect(
        await codeOf(
          admitTenantJob(archivedStore(), reconcileJob(AFTER_ARCHIVE)),
        ),
      ).toBe(ARCHIVED_CODE);
    });

    it('a reconcile marker on an ordinary job name is ignored', () => {
      expect(
        jobEffectRequest('job', {
          name: 'send-email',
          payload: { reconcile_initiated_at: BEFORE_ARCHIVE.toISOString() },
        }),
      ).toEqual({ kind: 'job' });
    });
  });

  describe('provider: dispatchExternalDeliveryOnce outbound effect', () => {
    function run(latest: unknown, job: Record<string, unknown> = {}) {
      // The at-most-once marker is a lease-fenced update: the lease is held.
      const jobQueue = { update: jest.fn().mockResolvedValue({}) };
      const tx = {
        $queryRaw: jest.fn().mockResolvedValue([{ id: 'job-2' }]),
        job_queue: jobQueue,
      };
      const prisma = {
        tenant_lifecycle_transitions: lifecycle(latest),
        job_queue: jobQueue,
        $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
      };
      const dispatch = jest.fn().mockResolvedValue({ success: true });
      const outcome = dispatchExternalDeliveryOnce(
        prisma as never,
        {
          id: 'job-2',
          queue: 'email',
          name: 'send-email',
          payload: {},
          tenant_id: TENANT,
          lease_token: 'lease-2',
          ...job,
        },
        dispatch,
        jest.fn(),
      );
      return { prisma, dispatch, outcome };
    }

    it.each(PHASES)('%s', async (_label, latest, admitted) => {
      const { prisma, dispatch, outcome } = run(latest);
      const code = await codeOf(outcome);
      expect(code === ARCHIVED_CODE).toBe(!admitted);
      expect(dispatch).toHaveBeenCalledTimes(admitted ? 1 : 0);
      // A refused provider effect never writes the at-most-once marker.
      if (!admitted) expect(prisma.job_queue.update).not.toHaveBeenCalled();
    });

    it('a provider reconcile of an effect initiated before the archive still dispatches', async () => {
      const { dispatch, outcome } = run(archived, {
        name: 'reconcile.delivery-status',
        payload: { reconcile_initiated_at: BEFORE_ARCHIVE.toISOString() },
      });
      expect(await codeOf(outcome)).not.toBe(ARCHIVED_CODE);
      expect(dispatch).toHaveBeenCalledTimes(1);
    });
  });

  describe('local_client: offline sync push/replay and delete', () => {
    it.each(PHASES)('push %s', async (_label, latest, admitted) => {
      const prisma = { tenant_lifecycle_transitions: lifecycle(latest) };
      const service = new SyncUpsertService(
        prisma as never,
        { log: jest.fn() } as never,
      );
      // students is read-only for sync: an admitted push reaches that 400.
      const code = await codeOf(
        service.upsert('students', {}, 'u-1', TENANT, ['admin']),
      );
      expect(code === ARCHIVED_CODE).toBe(!admitted);
    });

    it.each(PHASES)('delete %s', async (_label, latest, admitted) => {
      // assertSyncStudentDeletable (the DELETE /students/:id record check)
      // reads the actor's own role rows and then a live student in those
      // schools: the fake holds the school admin's row and that student.
      const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
      const prisma = {
        tenant_lifecycle_transitions: lifecycle(latest),
        user_roles: {
          findMany: jest
            .fn()
            .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
        },
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 's-1', organization_id: SCHOOL }),
        },
      };
      const service = new SyncDeleteAuthzService(prisma as never);
      const code = await codeOf(
        service.assertCanDelete('students', 's-1', TENANT, 'u-1', ['admin']),
      );
      expect(code).toBe(admitted ? undefined : ARCHIVED_CODE);
      expect(prisma.students.findFirst).toHaveBeenCalledTimes(admitted ? 1 : 0);
      expect(prisma.user_roles.findMany).toHaveBeenCalledTimes(
        admitted ? 1 : 0,
      );
      if (admitted) {
        // The real check ran: the actor's own rows, then a live student in
        // the tenant and in the actor's school.
        expect(prisma.user_roles.findMany).toHaveBeenCalledWith(
          expect.objectContaining({
            where: { user_id: 'u-1', tenant_id: TENANT },
          }),
        );
        expect(prisma.students.findFirst).toHaveBeenCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({
              id: 's-1',
              tenant_id: TENANT,
              deleted_at: null,
            }),
          }),
        );
      }
    });

    it('a local client never gets the reconcile allowance', async () => {
      const prisma = { tenant_lifecycle_transitions: lifecycle(archived) };
      const service = new SyncUpsertService(
        prisma as never,
        { log: jest.fn() } as never,
      );
      expect(
        await codeOf(service.upsert('students', {}, 'u-1', TENANT, ['admin'])),
      ).toBe(ARCHIVED_CODE);
    });
  });

  it('denials are counted by kind only', async () => {
    const prisma = { tenant_lifecycle_transitions: lifecycle(archived) };
    await codeOf(
      new SyncUpsertService(
        prisma as never,
        { log: jest.fn() } as never,
      ).upsert('students', {}, 'u', TENANT, []),
    );
    const snapshot = tenantArchiveBlockedEffectsSnapshot();
    expect(Object.keys(snapshot).sort()).toEqual([
      'job',
      'local_client',
      'provider',
      'session',
    ]);
    expect(snapshot.local_client).toBe(1);
    expect(JSON.stringify(snapshot)).not.toContain(TENANT);
  });
});
