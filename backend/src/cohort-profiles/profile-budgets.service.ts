import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { PrismaService } from '../prisma/prisma.service';
import { replayOrConflict } from './cohort-profiles-intent.helper';
import {
  COHORT_PROFILES_FEATURE,
  COHORT_PROFILES_MIGRATION,
  isUniqueViolation,
  requestDigest,
} from './cohort-profiles-schema';
import { writeControlAudit } from './control-plane-audit.helper';
import { missingBudgetMethodology } from './profile-budget.helper';
import type { CohortProfilesRecordBudgetDto } from './dto/cohort-profiles-evidence.dto';

const BUDGET_SELECT = {
  id: true,
  profile_key: true,
  metric: true,
  value: true,
  unit: true,
  percentile: true,
  sample_size: true,
  request_digest: true,
  created_at: true,
} as const;

/**
 * Performance budgets (FR-002): control-plane evidence, append-only, idempotent
 * by intent_id, written with its audit fact in one transaction. A budget
 * without its full methodology is refused; recording one enables nothing.
 */
@Injectable()
export class ProfileBudgetsService {
  constructor(private readonly prisma: PrismaService) {}

  recordBudget(actorId: string, dto: CohortProfilesRecordBudgetDto) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const digest = requestDigest('profile.budget.record', { ...dto });
        const replay = replayOrConflict(
          await this.prisma.performance_budgets.findUnique({
            where: { intent_id: dto.intent_id },
            select: BUDGET_SELECT,
          }),
          digest,
        );
        if (replay) return replay;
        const missing = missingBudgetMethodology(dto);
        if (missing.length > 0) {
          throw new DomainException(
            ErrorCode.PROFILE_BUDGET_METHODOLOGY_MISSING,
            'A performance budget needs its full measurement methodology.',
            { missing },
          );
        }
        const d = dto.device!;
        const n = dto.network!;
        try {
          return await this.prisma.$transaction(async (tx) => {
            const row = await tx.performance_budgets.create({
              data: {
                profile_key: dto.profile_key,
                metric: dto.metric,
                device_model: d.model!,
                device_os: d.os!,
                device_ram_mb: d.ram_mb!,
                device_storage_gb: d.storage_gb!,
                device_browser: d.browser!,
                network_profile: n.name!,
                network_downlink_kbps: n.downlink_kbps!,
                network_rtt_ms: n.rtt_ms!,
                power_condition: dto.power_condition!,
                storage_condition: dto.storage_condition!,
                percentile: dto.percentile!,
                sample_size: dto.sample_size!,
                window_start: new Date(dto.window_start!),
                window_end: new Date(dto.window_end!),
                value: new Prisma.Decimal(dto.value),
                unit: dto.unit,
                owner: dto.owner,
                evidence_ref: dto.evidence_ref,
                intent_id: dto.intent_id,
                request_digest: digest,
                recorded_by: actorId,
              },
              select: BUDGET_SELECT,
            });
            await writeControlAudit(tx, {
              action: 'profile.budget.recorded',
              resource_type: 'performance_budget',
              resource_id: row.id,
              outcome_code: 'RECORDED',
              actor_id: actorId,
              details: { metric: dto.metric },
            });
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const winner = await this.prisma.performance_budgets.findUnique({
            where: { intent_id: dto.intent_id },
            select: BUDGET_SELECT,
          });
          const replayed = replayOrConflict(winner, digest);
          if (replayed) return replayed;
          throw error;
        }
      },
    );
  }
}
