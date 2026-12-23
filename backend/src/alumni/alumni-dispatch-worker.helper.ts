import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import {
  ALUMNI_DISPATCH_POLICY_PORTS,
  type AlumniPolicyPorts,
  REFUSED_ALUMNI_POLICY_PORTS,
} from './governed-policies/governed-policy.ports';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  ALUMNI_DISPATCH_BATCH_MAX,
  runAlumniDispatchBatch,
} from './alumni-consent-dispatch.helper';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import {
  acquireDispatchLease,
  boundedDispatchPorts,
  listQueuedDispatchScopes,
  releaseDispatchLease,
  resolveDispatchPrincipal,
  type AlumniDispatchScope,
} from './alumni-dispatch-worker-claim.helper';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY durable dispatch worker (FR-005, FR-006, FR-007,
 * US-47.3, US-47.4; spec API table "(no HTTP route) durable dispatch job").
 *
 * This is NOT a controller and adds no route, OpenAPI operation or client
 * method: there is deliberately no `/alumni/communications/dispatch` path.
 * It drains `alumni_newsletter_dispatches` rows that `approveNewsletter` (and
 * the internal `enqueuePurposeMessage`) left QUEUED:
 *  - work is found per (tenant, leaf) scope and run under a scope lease;
 *  - the job principal carries that tenant and leaf and the APPROVING actor;
 *  - each batch is at most ALUMNI_DISPATCH_BATCH_MAX rows and goes through
 *    `runAlumniDispatchBatch`, which re-checks consent, purpose, frequency,
 *    approved content, emergency authority, quiet hours, cost approval and
 *    provider approval at send time and drops stale rows with an audit;
 *  - the job key on each row is (newsletter_id or reminder reference,
 *    recipient, purpose, channel), unique per tenant, and the batch claims
 *    each row QUEUED -> SENDING before any provider call, so a duplicate
 *    trigger sends once;
 *  - provider calls go only through the injected deny-by-default ports,
 *    bounded so a timeout is INDETERMINATE and never SENT.
 *
 * The flag `alumni.comms.enabled` is checked per tenant before any lease or
 * row read; off means the scope is not touched. INVOCATION: no non-HTTP
 * runner may call this yet (see the integrator wiring notes); until one is
 * approved the worker is registered but never started, i.e. disabled.
 */

export interface AlumniDispatchRunOptions {
  /** Stop starting new batches after this many milliseconds (0 = one pass). */
  budgetMs?: number;
  /** Batches per scope per run; each batch is <= ALUMNI_DISPATCH_BATCH_MAX rows. */
  maxBatchesPerScope?: number;
  maxScopes?: number;
}

export interface AlumniDispatchRunSummary {
  scopes: number;
  disabled: number;
  lease_busy: number;
  unattributable: number;
  failed: number;
  batches: number;
  sent: number;
  dropped: number;
  indeterminate: number;
  skipped: number;
}

const DEFAULT_BATCHES_PER_SCOPE = 10;

function emptySummary(): AlumniDispatchRunSummary {
  return {
    scopes: 0,
    disabled: 0,
    lease_busy: 0,
    unattributable: 0,
    failed: 0,
    batches: 0,
    sent: 0,
    dropped: 0,
    indeterminate: 0,
    skipped: 0,
  };
}

@Injectable()
export class AlumniDispatchWorker {
  private readonly logger = new Logger(AlumniDispatchWorker.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS)
    private readonly ports: AlumniJobsCommunityPorts,
    @Optional()
    @Inject(ALUMNI_DISPATCH_POLICY_PORTS)
    private readonly policyPorts: AlumniPolicyPorts = REFUSED_ALUMNI_POLICY_PORTS,
  ) {}

  private get deps(): AlumniJcDeps {
    return {
      prisma: this.prisma,
      audit: this.audit,
      policyPorts: this.policyPorts,
      ports: boundedDispatchPorts(this.ports),
    };
  }

  /** One worker pass. `clock` is injectable so tests pin send-time checks. */
  async run(
    opts: AlumniDispatchRunOptions = {},
    clock: () => Date = () => new Date(),
  ): Promise<AlumniDispatchRunSummary> {
    const summary = emptySummary();
    const started = clock().getTime();
    const deadline =
      opts.budgetMs && opts.budgetMs > 0 ? started + opts.budgetMs : 0;
    const scopes = await listQueuedDispatchScopes(this.prisma, opts.maxScopes);
    for (const scope of scopes) {
      if (deadline !== 0 && clock().getTime() >= deadline) break;
      summary.scopes += 1;
      try {
        await this.runScope(scope, opts, clock, deadline, summary);
      } catch (error) {
        summary.failed += 1;
        const message = error instanceof Error ? error.message : String(error);
        // Opaque tenant id only (LB-26); no recipient, consent or payload.
        this.logger.warn(
          JSON.stringify({
            signal: 'alumni_dispatch_scope_failed',
            tenantId: scope.tenantId,
            message,
          }),
        );
      }
    }
    return summary;
  }

  private async runScope(
    scope: AlumniDispatchScope,
    opts: AlumniDispatchRunOptions,
    clock: () => Date,
    deadline: number,
    summary: AlumniDispatchRunSummary,
  ): Promise<void> {
    if (
      !(await this.ports.flagEnabled(scope.tenantId, 'alumni.comms.enabled'))
    ) {
      summary.disabled += 1;
      return;
    }
    const holderId = randomUUID();
    const maxBatches = Math.max(
      1,
      opts.maxBatchesPerScope ?? DEFAULT_BATCHES_PER_SCOPE,
    );
    let held = false;
    try {
      for (let batch = 0; batch < maxBatches; batch += 1) {
        if (deadline !== 0 && clock().getTime() >= deadline) return;
        // Renewed per batch so a long scope never outlives its lease.
        held = await acquireDispatchLease(
          this.prisma,
          scope,
          holderId,
          clock(),
        );
        if (!held) {
          summary.lease_busy += 1;
          return;
        }
        const principal = await resolveDispatchPrincipal(this.prisma, scope);
        if (principal.kind === 'empty') return;
        if (principal.kind === 'unattributable') {
          summary.unattributable += 1;
          this.logger.warn(
            JSON.stringify({
              signal: 'alumni_dispatch_unattributable',
              tenantId: scope.tenantId,
            }),
          );
          return;
        }
        const result = await runAlumniDispatchBatch(
          this.deps,
          {
            tenantId: scope.tenantId,
            organizationId: scope.organizationId,
            approverUserId: principal.approverUserId,
          },
          clock(),
          Math.min(principal.count, ALUMNI_DISPATCH_BATCH_MAX),
        );
        summary.batches += 1;
        summary.sent += result.sent;
        summary.dropped += result.dropped;
        summary.indeterminate += result.indeterminate;
        summary.skipped += result.skipped;
        // No decided row means another holder took them: stop, never spin.
        if (result.sent + result.dropped + result.indeterminate === 0) return;
      }
    } finally {
      if (held)
        await releaseDispatchLease(this.prisma, scope, holderId, clock());
    }
  }
}
