import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { conversionPlanOrRefusal } from './recruitment-conversion.helper';
import { RecruitmentGrantSource } from './recruitment-capability.guard';
import {
  CONVERSION_STATE,
  projectConversion,
  type ConversionRow,
} from './recruitment-offer-model.helper';
import {
  runOfferIntent,
  type OfferDb,
} from './recruitment-offer-intent.helper';
import {
  assertApplicationNotWithdrawn,
  auditOfferRow,
  findConversion,
  reloadOffer,
} from './recruitment-offer-state.helper';
import type { OfferIntentDto } from './recruitment-offer.dto';

/**
 * BPA-RECRUITMENT hiring-to-employment conversion (FR-002;
 * BP-EMPLOYMENT-CONVERSION-AC-001). Completing a conversion creates exactly one
 * employment relationship for an accepted offer. It creates no role, grant,
 * account or system access. An abandoned conversion is explicit and can be
 * completed later. Retries and races reconcile to the same employment.
 */
@Injectable()
export class RecruitmentConversionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly grants: RecruitmentGrantSource,
  ) {}

  async complete(
    actor: RequisitionActor,
    offerId: string,
    dto: OfferIntentDto,
  ): Promise<ReturnType<typeof projectConversion>> {
    const authorized = await this.approverAuthorized(actor);
    const row = await runOfferIntent<ConversionRow>(
      this.prisma,
      actor,
      {
        intentId: dto.intent_id,
        operation: 'conversion.complete',
        offerId,
        payload: {},
      },
      async (tx) => {
        const offer = await reloadOffer(tx, actor, offerId);
        const existing = await findConversion(tx, actor, offer);
        conversionPlanOrRefusal(offer, existing, authorized);
        await assertApplicationNotWithdrawn(tx, actor, offer.application_id);
        const employment = await tx.recruitment_employment_relationships.create(
          {
            data: {
              tenant_id: actor.tenantId,
              organization_id: offer.organization_id,
              offer_id: offer.id,
              application_id: offer.application_id,
              candidate_ref: offer.candidate_ref,
              start_date: offer.start_date,
            },
          },
        );
        await auditOfferRow(
          this.audit,
          tx,
          actor,
          'recruitment_employment_conversion',
          'CREATE',
          employment.id,
        );
        const conversion = existing
          ? await tx.recruitment_employment_conversions.update({
              where: {
                id: existing.id,
                tenant_id: actor.tenantId,
                organization_id: offer.organization_id,
              },
              data: {
                state: CONVERSION_STATE.COMPLETED,
                employment_id: employment.id,
                updated_at: new Date(),
              },
            })
          : await tx.recruitment_employment_conversions.create({
              data: {
                tenant_id: actor.tenantId,
                organization_id: offer.organization_id,
                offer_id: offer.id,
                state: CONVERSION_STATE.COMPLETED,
                employment_id: employment.id,
              },
            });
        return {
          offerId: offer.id,
          organizationId: offer.organization_id,
          result: conversion,
        };
      },
      (db, id) => this.replayConversion(db, actor, id, authorized),
    );
    return projectConversion(row);
  }

  /** Explicit, recoverable abandonment of an accepted offer's conversion; creates no employment. */
  async abandon(
    actor: RequisitionActor,
    offerId: string,
    dto: OfferIntentDto,
  ): Promise<ReturnType<typeof projectConversion>> {
    const authorized = await this.approverAuthorized(actor);
    const row = await runOfferIntent<ConversionRow>(
      this.prisma,
      actor,
      {
        intentId: dto.intent_id,
        operation: 'conversion.abandon',
        offerId,
        payload: {},
      },
      async (tx) => {
        const offer = await reloadOffer(tx, actor, offerId);
        const existing = await findConversion(tx, actor, offer);
        conversionPlanOrRefusal(offer, existing, authorized);
        const conversion =
          existing ??
          (await tx.recruitment_employment_conversions.create({
            data: {
              tenant_id: actor.tenantId,
              organization_id: offer.organization_id,
              offer_id: offer.id,
              state: CONVERSION_STATE.ABANDONED,
            },
          }));
        return {
          offerId: offer.id,
          organizationId: offer.organization_id,
          result: conversion,
        };
      },
      (db, id) => this.replayConversion(db, actor, id, authorized),
    );
    return projectConversion(row);
  }

  /** Authority is re-validated against the grant source on every attempt, never cached from an earlier one. */
  private async approverAuthorized(actor: RequisitionActor): Promise<boolean> {
    const granted = await this.grants.capabilitiesOf(actor);
    return granted.includes('recruitment.conversion.complete');
  }

  /**
   * BP-EMPLOYMENT-CONVERSION-AC-001: a retry by the same intent is re-validated
   * against the approver's CURRENT authority before the recorded conversion is
   * returned; an approver who lost authority is refused, not replayed.
   */
  private async replayConversion(
    db: OfferDb,
    actor: RequisitionActor,
    offerId: string,
    authorized: boolean,
  ): Promise<ConversionRow> {
    if (!authorized) {
      throw new DomainException(
        ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED,
        'Only an accepted offer can be converted, by an authorized approver',
      );
    }
    return this.readConversion(db, actor, offerId);
  }

  /** Conversion of one offer, read under the actor's scope (non-disclosing when out of scope). */
  private async readConversion(
    db: OfferDb,
    actor: RequisitionActor,
    offerId: string,
  ): Promise<ConversionRow> {
    const offer = await reloadOffer(db, actor, offerId);
    const row = await findConversion(db, actor, offer);
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Conversion not found',
      );
    }
    return row;
  }
}
