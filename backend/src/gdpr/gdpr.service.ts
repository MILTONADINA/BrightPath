import { Injectable } from '@nestjs/common';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';
import { GdprErasureService } from './gdpr-erasure.service';
import type { GdprActorContext } from './gdpr-subject-organization.guard';
import { PrismaService } from '../prisma/prisma.service';
import { openSelfErasureCaseIfLearner } from './gdpr-self-erasure-case.helper';

@Injectable()
export class GdprService {
  constructor(
    private readonly consentsService: GdprConsentsService,
    private readonly dataService: GdprDataService,
    private readonly erasureService: GdprErasureService,
    private readonly prisma: PrismaService,
  ) {}

  findConsentsByUser(userId: string, tenantId: string) {
    return this.consentsService.findConsentsByUser(userId, tenantId);
  }

  upsertConsent(
    userId: string,
    consentType: string,
    granted: boolean,
    tenantId: string,
  ) {
    return this.consentsService.upsertConsent(
      userId,
      consentType,
      granted,
      tenantId,
    );
  }

  updateConsent(consentId: string, granted: boolean, tenantId: string) {
    return this.consentsService.updateConsent(consentId, granted, tenantId);
  }

  requestDataExport(
    userId: string,
    format: string,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.dataService.requestDataExport(userId, format, tenantId, actor);
  }

  requestDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
    actor?: GdprActorContext,
  ) {
    return this.erasureService.requestDataErasure(
      userId,
      reason,
      tenantId,
      actor,
    );
  }

  /**
   * SEC-F14: subject-initiated erasure. A learner's statutory records are
   * never erased on the subject's word alone; that request opens a rights case
   * for the school (see gdpr-self-erasure-case.helper). Other subjects keep the
   * transactional self-erasure, which itself refuses a learner subject.
   */
  async requestSelfDataErasure(
    userId: string,
    reason: string | null,
    tenantId: string,
  ) {
    const pending = await openSelfErasureCaseIfLearner(
      this.prisma,
      userId,
      tenantId,
      reason,
    );
    if (pending) return pending;
    return this.erasureService.requestDataErasure(
      userId,
      reason,
      tenantId,
      undefined,
      true,
    );
  }
}
