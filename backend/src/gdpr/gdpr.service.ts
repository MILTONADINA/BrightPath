import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GdprConsentsService } from './gdpr-consents.service';
import { GdprDataService } from './gdpr-data.service';

@Injectable()
export class GdprService {
  constructor(
    private readonly consentsService: GdprConsentsService,
    private readonly dataService: GdprDataService,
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

  requestDataExport(userId: string, format: string, tenantId: string) {
    return this.dataService.requestDataExport(userId, format, tenantId);
  }

  requestDataErasure(userId: string, reason: string | null, tenantId: string) {
    return this.dataService.requestDataErasure(userId, reason, tenantId);
  }
}
