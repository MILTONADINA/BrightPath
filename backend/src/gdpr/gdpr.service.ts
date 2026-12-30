import { Injectable } from '@nestjs/common';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import { PrismaService } from '../prisma/prisma.service';
import { openSelfErasureCase } from './gdpr-self-erasure-case.helper';

@Injectable()
export class GdprService {
  constructor(
    private readonly consentsService: GdprConsentsService,
    private readonly dataService: GdprDataService,
    private readonly erasureService: GdprErasureService,
    private readonly prisma: PrismaService,
  ) {}

  findConsentsByUser(
    userId: string,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.consentsService.findConsentsByUser(userId, tenantId, actor);
  }

  upsertConsent(
    userId: string,
    consentType: string,
    granted: boolean,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.consentsService.upsertConsent(
      userId,
      consentType,
      granted,
      tenantId,
      actor,
    );
  }

  updateConsent(
    consentId: string,
    granted: boolean,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.consentsService.updateConsent(
      consentId,
      granted,
      tenantId,
      actor,
    );
  }

  requestDataExport(
    userId: string,
    format: string,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.dataService.requestDataExport(userId, format, tenantId, actor);
  }

  /** Executes only from an approved ERASURE case (gdpr-erasure-case.guard). */
  requestDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
    actor: GdprActorContext | undefined,
    approvedCaseId: string,
  ) {
    return this.erasureService.requestDataErasure(
      userId,
      reason,
      tenantId,
      actor,
      approvedCaseId,
    );
  }

  /**
   * SEC-F14 / DEC-ERASURE: every subject-initiated erasure (student, parent,
   * staff) opens a review case for the school and erases nothing; see
   * gdpr-self-erasure-case.helper.
   */
  requestSelfDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
  ) {
    return openSelfErasureCase(this.prisma, userId, tenantId, reason);
  }
}
