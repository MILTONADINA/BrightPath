import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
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
import { validateSignalInventory } from './ops-signal-inventory.helper';
import { readJourneySignals } from './ops-signals-read.helper';
import type { CohortProfilesApproveSignalInventoryDto } from './dto/cohort-profiles-signals.dto';

const INVENTORY_SELECT = {
  id: true,
  inventory_type: true,
  journey: true,
  signal_name: true,
  status: true,
  request_digest: true,
  created_at: true,
} as const;

/**
 * Signal inventories and the redacted per-journey read (FR-004). Approval is a
 * control-plane act, idempotent by intent_id, audited atomically.
 */
@Injectable()
export class OpsSignalsService {
  constructor(private readonly prisma: PrismaService) {}

  approveInventory(
    actorId: string,
    dto: CohortProfilesApproveSignalInventoryDto,
  ) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      async () => {
        const digest = requestDigest('ops.signal_inventory.approve', {
          ...dto,
        });
        const replay = replayOrConflict(
          await this.prisma.signal_inventories.findUnique({
            where: { intent_id: dto.intent_id },
            select: INVENTORY_SELECT,
          }),
          digest,
        );
        if (replay) return replay;
        const refusal = validateSignalInventory(dto);
        if (refusal) {
          throw new DomainException(
            refusal.code === 'FIELD_UNAPPROVED'
              ? ErrorCode.OPS_SIGNAL_FIELD_UNAPPROVED
              : ErrorCode.OPS_SIGNAL_CARDINALITY_UNBOUNDED,
            'The signal inventory is not approvable as submitted.',
            { name: refusal.name },
          );
        }
        try {
          return await this.prisma.$transaction(async (tx) => {
            const row = await tx.signal_inventories.create({
              data: {
                inventory_type: dto.inventory_type,
                journey: dto.journey,
                signal_name: dto.signal_name,
                unit: dto.unit,
                outcome_values: dto.outcome_values,
                fields: dto.fields.map((f) => ({
                  ...f,
                })) as Prisma.InputJsonArray,
                labels: dto.labels.map((l) => ({
                  ...l,
                })) as Prisma.InputJsonArray,
                retention_class: dto.retention_class,
                retention_days: dto.retention_days,
                alert_owner: dto.alert_owner,
                runbook_ref: dto.runbook_ref,
                missing_signal_after_seconds: dto.missing_signal_after_seconds,
                status: 'APPROVED',
                intent_id: dto.intent_id,
                request_digest: digest,
                approved_by: actorId,
              },
              select: INVENTORY_SELECT,
            });
            await writeControlAudit(tx, {
              action: 'ops.signal_inventory.approved',
              resource_type: 'signal_inventory',
              resource_id: row.id,
              outcome_code: 'APPROVED',
              actor_id: actorId,
              details: { inventory_type: dto.inventory_type },
            });
            return row;
          });
        } catch (error) {
          if (!isUniqueViolation(error)) throw error;
          const replayed = replayOrConflict(
            await this.prisma.signal_inventories.findUnique({
              where: { intent_id: dto.intent_id },
              select: INVENTORY_SELECT,
            }),
            digest,
          );
          if (replayed) return replayed;
          throw new DomainException(
            ErrorCode.OPS_SIGNAL_INVENTORY_EXISTS,
            'An inventory for this journey and signal already exists.',
          );
        }
      },
    );
  }

  readJourney(journey: string, now: Date = new Date()) {
    return requireAppliedSchema(
      COHORT_PROFILES_FEATURE,
      COHORT_PROFILES_MIGRATION,
      () => readJourneySignals(this.prisma, journey, now),
    );
  }
}
