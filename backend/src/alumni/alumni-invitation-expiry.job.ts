import { Controller, Get, Inject, Injectable, Logger, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ALUMNI_OEC_FLAG_READER,
  type AlumniOecFlagReader,
} from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { AlumniOecFlagGate, AlumniOecReleaseGuard } from './alumni-oec-release.guard';
import type { AlumniOecDeps } from './alumni-onboarding-events-contribution.helper';
import { settleInvitationOutcome } from './alumni-onboarding-invitation.helper';

/**
 * FR-002 / US-48.1: an ISSUED invitation past `expires_at` settles as EXPIRED
 * through `settleInvitationOutcome`. Only private eligibility/invitation
 * states move: no `alumni` row (no searchable profile) and no academic record.
 * Bounded to INVITATION_EXPIRY_BATCH invitations per run; every read/write
 * after scope discovery carries tenant_id AND organization_id.
 * Release gating: route answers RELEASE.OPERATION.DISABLED and the job returns
 * `disabled: true` while `alumni.onboarding.enabled` is off. No vercel.json
 * cron / CRON_JOBS entry exists until the profile admits it.
 */
export const INVITATION_EXPIRY_BATCH = 100;

export interface AlumniInvitationExpiryResult {
  disabled: boolean;
  scopes: number;
  expired: number;
  retired: number;
  failed: number;
}

interface Scope {
  tenant_id: string;
  organization_id: string;
}

/**
 * The eligibility no longer accepts EXPIRED (withdrawn or already settled) but
 * the invitation is still ISSUED past expiry: retire only the invitation so a
 * stuck row cannot starve later batches. Eligibility and profile untouched.
 */
async function retireInvitationOnly(deps: AlumniOecDeps, scope: Scope, invitationId: string, now: Date) {
  return deps.prisma.$transaction(async (tx) => {
    const moved = await tx.alumni_invitations.updateMany({
      where: { ...scope, id: invitationId, state: 'ISSUED', expires_at: { lte: now } },
      data: { state: 'EXPIRED', updated_at: now },
    });
    if (moved.count !== 1) return false;
    await deps.audit.logAwait(
      {
        tenantId: scope.tenant_id,
        userId: null,
        action: 'UPDATE',
        resourceType: 'alumni.invitation.denied',
        resourceId: invitationId,
        schoolId: scope.organization_id,
        changes: { outcome: 'EXPIRED', eligibility: 'unchanged' },
      },
      { tx },
    );
    return true;
  });
}

@Injectable()
export class AlumniInvitationExpiryJob {
  private readonly logger = new Logger(AlumniInvitationExpiryJob.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_OEC_FLAG_READER) private readonly flags: AlumniOecFlagReader,
  ) {}

  async run(now: Date = new Date()): Promise<AlumniInvitationExpiryResult> {
    const result: AlumniInvitationExpiryResult = { disabled: false, scopes: 0, expired: 0, retired: 0, failed: 0 };
    if (!this.flags.isEnabled('alumni.onboarding.enabled')) return { ...result, disabled: true };
    // Scope discovery only: tenant/school pairs with due invitations, no payload.
    const scopes: Scope[] = await this.prisma.alumni_invitations.findMany({
      where: { state: 'ISSUED', expires_at: { lte: now } },
      distinct: ['tenant_id', 'organization_id'],
      select: { tenant_id: true, organization_id: true },
      orderBy: [{ tenant_id: 'asc' }, { organization_id: 'asc' }],
      take: INVITATION_EXPIRY_BATCH,
    });
    let budget = INVITATION_EXPIRY_BATCH;
    for (const scope of scopes) {
      if (budget <= 0) break;
      result.scopes += 1;
      const settled = await this.runScope(scope, now, budget);
      result.expired += settled.expired;
      result.retired += settled.retired;
      result.failed += settled.failed;
      budget -= settled.expired + settled.retired + settled.failed;
    }
    return result;
  }

  /** Settle up to `limit` (<= 100) due invitations of one leaf school. */
  async runScope(scope: Scope, now: Date, limit: number = INVITATION_EXPIRY_BATCH) {
    const counts = { expired: 0, retired: 0, failed: 0 };
    const deps: AlumniOecDeps = { prisma: this.prisma, audit: this.audit };
    const due = await this.prisma.alumni_invitations.findMany({
      where: { tenant_id: scope.tenant_id, organization_id: scope.organization_id, state: 'ISSUED', expires_at: { lte: now } },
      select: { id: true },
      orderBy: [{ expires_at: 'asc' }, { id: 'asc' }],
      take: Math.max(0, Math.min(limit, INVITATION_EXPIRY_BATCH)),
    });
    for (const { id } of due) {
      try {
        await settleInvitationOutcome(deps, { ...scope, invitationId: id, outcome: 'EXPIRED' });
        counts.expired += 1;
      } catch (error) {
        const stale = error instanceof DomainException && error.code === ErrorCode.ALUMNI_VERSION_STALE;
        if (stale && (await retireInvitationOnly(deps, scope, id, now))) {
          counts.retired += 1;
          continue;
        }
        counts.failed += 1;
        // Code only: never the invitation, learner or destination.
        this.logger.warn(`alumni invitation expiry failed: ${error instanceof DomainException ? error.code : 'INTERNAL'}`);
      }
    }
    return counts;
  }
}

/** Internal cron route (CronSecretGuard bearer); disabled while the flag is off. */
@ApiExcludeController()
@Controller('internal/cron')
@UseGuards(CronSecretGuard, AlumniOecReleaseGuard)
@AlumniOecFlagGate('alumni.onboarding.enabled')
export class AlumniInvitationExpiryCronController {
  constructor(private readonly job: AlumniInvitationExpiryJob) {}

  @Get('alumni-invitation-expiry')
  async run(): Promise<{ ok: true } & AlumniInvitationExpiryResult> {
    return { ok: true, ...(await this.job.run()) };
  }
}
