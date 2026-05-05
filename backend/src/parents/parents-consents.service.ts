import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ParentsConsentsService {
  constructor(private prisma: PrismaService) {}

  async getParentalConsents(tenantId: string, parentId: string) {
    return this.prisma.parental_consents.findMany({
      where: { parent_id: parentId, tenant_id: tenantId },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async respondToConsent(
    tenantId: string,
    consentId: string,
    response: 'approved' | 'denied',
  ) {
    const consent = await this.prisma.parental_consents.findFirst({
      where: { id: consentId, tenant_id: tenantId },
    });
    if (!consent) {
      throw new NotFoundException('Consent record not found');
    }
    return this.prisma.parental_consents.update({
      where: { id: consentId },
      data: {
        granted: response === 'approved',
        granted_at: response === 'approved' ? new Date() : null,
      },
    });
  }

  async getConsentRecords(tenantId: string, parentId: string) {
    return this.prisma.parental_consents.findMany({
      where: { parent_id: parentId, tenant_id: tenantId },
      include: { students: { select: { first_name: true, last_name: true } } },
      take: 100,
    });
  }

  async grantConsent(
    tenantId: string,
    parentId: string,
    studentId: string,
    consentType: string,
    granted: boolean,
  ) {
    const existing = await this.prisma.parental_consents.findFirst({
      where: {
        parent_id: parentId,
        student_id: studentId,
        consent_type: consentType,
        tenant_id: tenantId,
      },
    });
    if (existing) {
      return this.prisma.parental_consents.update({
        where: { id: existing.id },
        data: { granted, granted_at: granted ? new Date() : null },
      });
    }
    return this.prisma.parental_consents.create({
      data: {
        parent_id: parentId,
        student_id: studentId,
        consent_type: consentType,
        granted,
        granted_at: granted ? new Date() : null,
        tenant_id: tenantId,
      },
    });
  }
}
