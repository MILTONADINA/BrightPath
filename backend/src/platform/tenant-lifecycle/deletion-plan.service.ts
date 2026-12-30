import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { withNaturalKeyLock } from '../../common/natural-key-lock.helper';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  lifecycleRequestDigest,
  replayOrRefuse,
} from '../../tenancy-lifecycle/tenancy-lifecycle-intent.helper';
import {
  DELETION_EXECUTION_ADMISSION,
  DELETION_LEGAL_HOLDS,
  DELETION_RETENTION_POLICY,
  DELETION_STORE_EXECUTOR,
  type DeletionExecutionAdmissionPort,
  type DeletionLegalHoldPort,
  type DeletionRetentionPolicyPort,
  type DeletionStoreExecutorPort,
} from './deletion-plan.ports';
import {
  computePlanItems,
  deletionExecutionDisabled,
  projectPlan,
  readOwnPlan,
} from './deletion-plan.helper';
import { runStoreEffects } from './deletion-plan-execution.helper';
import {
  createDryRunInTx,
  finishExecutePassInTx,
  startExecutePassInTx,
} from './deletion-plan-write.helper';
import type {
  TenancyLifecycleCreateDeletionPlanDto,
  TenancyLifecycleDeletionPlanResponseDto as PlanView,
  TenancyLifecycleExecuteDeletionPlanDto,
} from './dto/deletion-plan.dto';

/**
 * BP-TENANT-DELETE-001 (feature 36 FR-019, FR-020). Deletion is a dry-run-first,
 * identity-verified (grant + step-up in the controller), jurisdiction- and
 * data-class-specific plan with a per-store inventory. Nothing here cascades
 * from cancellation, and no request flag can skip a hold or erase audit or
 * recovery. Execution is not admitted in FIRST_SCHOOL_PORTAL_V1
 * (retain-and-restrict); with no counsel policy row the plan cannot purge.
 */
@Injectable()
export class DeletionPlanService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DELETION_RETENTION_POLICY)
    private readonly policies: DeletionRetentionPolicyPort,
    @Inject(DELETION_LEGAL_HOLDS) private readonly holds: DeletionLegalHoldPort,
    @Inject(DELETION_EXECUTION_ADMISSION)
    private readonly admission: DeletionExecutionAdmissionPort,
    @Inject(DELETION_STORE_EXECUTOR)
    private readonly executor: DeletionStoreExecutorPort,
  ) {}

  async createDryRun(
    tenantId: string,
    actorUserId: string,
    dto: TenancyLifecycleCreateDeletionPlanDto,
  ): Promise<PlanView> {
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { id: true, country_code: true },
    });
    if (!tenant)
      throw new DomainException(ErrorCode.TENANT_NOT_FOUND, 'Tenant not found');
    const jurisdiction = tenant.country_code.toUpperCase();
    const digest = lifecycleRequestDigest('TENANT_DELETION_PLAN', {
      tenant_id: tenantId,
      reason: dto.reason,
    });
    const policy = await this.policies.read(jurisdiction);
    const holds = await this.holds.activeHolds(tenantId);
    const items = computePlanItems(policy, holds);
    return withNaturalKeyLock(
      this.prisma,
      'tenant-deletion-intent',
      [tenantId, dto.intent_id],
      (tx) =>
        createDryRunInTx(
          tx,
          tenantId,
          actorUserId,
          dto,
          digest,
          jurisdiction,
          policy,
          holds,
          items,
        ),
    );
  }

  read(tenantId: string, planId: string): Promise<PlanView> {
    return this.prisma.$transaction(async (tx) =>
      projectPlan(await readOwnPlan(tx, tenantId, planId)),
    );
  }

  /** One resumable pass. Replaying an intent returns the recorded plan; a new intent resumes. */
  async execute(
    tenantId: string,
    planId: string,
    actorUserId: string,
    dto: TenancyLifecycleExecuteDeletionPlanDto,
    now = new Date(),
  ): Promise<PlanView> {
    if (!this.admission.isAdmitted()) throw deletionExecutionDisabled();
    const digest = lifecycleRequestDigest('TENANT_DELETION_EXECUTE', {
      tenant_id: tenantId,
      plan_id: planId,
    });
    const lockKey = [tenantId, planId];
    const pre = await this.prisma.$transaction(async (tx) => {
      const replay = replayOrRefuse(
        await tx.tenant_deletion_plan_runs.findUnique({
          where: {
            tenant_id_intent_id: {
              tenant_id: tenantId,
              intent_id: dto.intent_id,
            },
          },
        }),
        digest,
      );
      return { replay, plan: await readOwnPlan(tx, tenantId, planId) };
    });
    if (pre.replay || pre.plan.state === 'completed')
      return projectPlan(pre.plan);
    const policy = await this.policies.read(pre.plan.jurisdiction);
    const holds = await this.holds.activeHolds(tenantId);
    const attemptable = await withNaturalKeyLock(
      this.prisma,
      'tenant-deletion-plan',
      lockKey,
      (tx) => startExecutePassInTx(tx, tenantId, planId, policy, holds, now),
    );
    const results = await runStoreEffects(
      this.executor,
      attemptable.plan,
      attemptable.items,
    );
    return withNaturalKeyLock(
      this.prisma,
      'tenant-deletion-plan',
      lockKey,
      (tx) =>
        finishExecutePassInTx(
          tx,
          tenantId,
          planId,
          actorUserId,
          dto,
          digest,
          attemptable,
          results,
          now,
        ),
    );
  }
}
