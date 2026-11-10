import { Injectable, NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import {
  applyHeldSeatDecision,
  decideHeldSeatUnit,
} from '../queues/seat-reconciliation.helper';
import { ReconcileQuotaReservationDto } from './dto/reconcile-quota-reservation.dto';

export interface QuotaReservationDecisionResult {
  reservation_id: string;
  outcome: 'COMMITTED' | 'RELEASED' | 'INDETERMINATE' | 'ALREADY_DECIDED';
  state: string;
  replayed: boolean;
}

/**
 * feature-36 FR-002 (BP-QUOTA-RESERVATION-001): operator decision on one HELD
 * seat unit, e.g. one whose automatic checks were exhausted and now needs
 * review. Scope is the tenant predicate: a foreign or unknown reservation is 404.
 */
@Injectable()
export class PlatformQuotaReservationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  async reconcile(
    tenantId: string,
    reservationId: string,
    dto: ReconcileQuotaReservationDto,
  ): Promise<QuotaReservationDecisionResult> {
    const unit = await this.prisma.quota_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
      select: {
        id: true,
        tenant_id: true,
        intent_id: true,
        counter_key: true,
        reconcile_attempts: true,
        state: true,
      },
    });
    if (!unit) throw new NotFoundException('Quota reservation not found');
    if (unit.state !== 'HELD') {
      return {
        reservation_id: reservationId,
        outcome: 'ALREADY_DECIDED',
        state: unit.state,
        replayed: true,
      };
    }
    const decision = await decideHeldSeatUnit(
      this.prisma,
      this.supabase.getClient(),
      unit,
    );
    if (decision.kind === 'PENDING') {
      throw new DomainException(
        ErrorCode.QUOTA_RESERVATION_OUTCOME_REQUIRED,
        'Seat reservation outcome is not yet provable; the provisioning attempt is still live',
      );
    }
    if (decision.kind === 'INDETERMINATE') {
      return {
        reservation_id: reservationId,
        outcome: 'INDETERMINATE',
        state: 'HELD',
        replayed: false,
      };
    }
    const applied = await applyHeldSeatDecision(
      this.prisma,
      unit,
      decision,
      new Date(),
      { intentId: dto.intent_id, reason: dto.reason },
    );
    if (applied === 'committed' || applied === 'released') {
      return {
        reservation_id: reservationId,
        outcome: applied === 'committed' ? 'COMMITTED' : 'RELEASED',
        state: applied === 'committed' ? 'COMMITTED' : 'RELEASED',
        replayed: false,
      };
    }
    // A concurrent sweep or operator won the compare-and-set: report its state.
    const current = await this.prisma.quota_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
      select: { state: true },
    });
    return {
      reservation_id: reservationId,
      outcome: 'ALREADY_DECIDED',
      state: current?.state ?? 'UNKNOWN',
      replayed: true,
    };
  }
}
