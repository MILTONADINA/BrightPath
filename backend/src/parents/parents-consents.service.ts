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
    const rows = await this.prisma.parental_consents.findMany({
      where: { parent_id: parentId, tenant_id: tenantId },
      include: { students: { select: { first_name: true, last_name: true } } },
      take: 100,
    });
    // The Consent History page reads `student` (singular); Prisma embeds the
    // relation as `students`. Re-key so child names render instead of blank.
    return rows.map(({ students, ...r }) => ({ ...r, student: students }));
  }

  async grantConsent(
    tenantId: string,
    parentId: string,
    studentId: string,
    consentType: string,
    granted: boolean,
  ) {
    // Cross-family + cross-tenant FK guard: the controller proves the caller IS
    // this parent, but not that the body studentId is THEIR child. Prisma
    // bypasses RLS, so without this a parent could grant consent against another
    // family's student (and getConsentRecords would then leak that student's
    // name back). Require an in-tenant guardian link before the write (404).
    // parentId is a user_id; mirror validateParentChildAccess's guardian join.
    const link = await this.prisma.guardians.findFirst({
      where: {
        user_id: parentId,
        tenant_id: tenantId,
        student_guardians: {
          some: { student_id: studentId, tenant_id: tenantId },
        },
      },
      select: { id: true },
    });
    if (!link) throw new NotFoundException('Student not linked to this parent');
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
