import { Injectable } from '@nestjs/common';
import { ParentsChildrenService } from './parents-children.service';
import { ParentsConsentsService } from './parents-consents.service';
import { ParentsProfileService } from './parents-profile.service';

@Injectable()
export class ParentsService {
  constructor(
    private readonly children: ParentsChildrenService,
    private readonly consents: ParentsConsentsService,
    private readonly profile: ParentsProfileService,
  ) {}

  // Children
  getParentChildren(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.children.getParentChildren(tenantId, parentId, organizationIds);
  }
  getParentLinkedStudents(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.children.getParentLinkedStudents(
      tenantId,
      parentId,
      organizationIds,
    );
  }
  getParentChildrenActive(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.children.getParentChildrenActive(
      tenantId,
      parentId,
      organizationIds,
    );
  }

  // Consents
  getParentalConsents(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.consents.getParentalConsents(
      tenantId,
      parentId,
      organizationIds,
    );
  }
  respondToConsent(
    tenantId: string,
    consentId: string,
    response: 'approved' | 'denied',
    organizationIds?: string[],
  ) {
    return this.consents.respondToConsent(
      tenantId,
      consentId,
      response,
      organizationIds,
    );
  }
  getConsentRecords(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.consents.getConsentRecords(tenantId, parentId, organizationIds);
  }
  grantConsent(
    tenantId: string,
    parentId: string,
    studentId: string,
    consentType: string,
    granted: boolean,
    organizationIds?: string[],
  ) {
    return this.consents.grantConsent(
      tenantId,
      parentId,
      studentId,
      consentType,
      granted,
      organizationIds,
    );
  }

  // Profile / class info / notifications
  getStudentClassInfo(tenantId: string, studentId: string) {
    return this.profile.getStudentClassInfo(tenantId, studentId);
  }
  getUserProfile(tenantId: string, userId: string) {
    return this.profile.getUserProfile(tenantId, userId);
  }
  getNotificationPreferences(tenantId: string, userId: string) {
    return this.profile.getNotificationPreferences(tenantId, userId);
  }
  updateNotificationPreferences(
    tenantId: string,
    userId: string,
    prefs: {
      email_enabled?: boolean;
      sms_enabled?: boolean;
      push_enabled?: boolean;
      whatsapp_enabled?: boolean;
    },
  ) {
    return this.profile.updateNotificationPreferences(tenantId, userId, prefs);
  }
  getSchoolPrincipal(tenantId: string, organizationId: string) {
    return this.profile.getSchoolPrincipal(tenantId, organizationId);
  }
}
