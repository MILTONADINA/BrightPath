import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { ParentConsentDecisionDto } from './dto/parent-consent-batch.dto';
import { ParentConsentPageQueryDto } from './dto/parent-consent-page-query.dto';
import { applyParentConsentBatch } from './parents-consent-batch.helper';
import { loadParentConsentPage } from './parents-consent-page.helper';

@Injectable()
export class ParentsConsentsService {
  constructor(private prisma: PrismaService) {}

  async getParentalConsents(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    return this.prisma.parental_consents.findMany({
      where: {
        parent_id: parentId,
        tenant_id: tenantId,
        ...(organizationIds
          ? { students: { organization_id: { in: organizationIds } } }
          : {}),
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async respondToConsent(
    tenantId: string,
    consentId: string,
    response: 'approved' | 'denied',
    organizationIds?: string[],
  ) {
    const where = {
      id: consentId,
      tenant_id: tenantId,
      ...(organizationIds
        ? { students: { organization_id: { in: organizationIds } } }
        : {}),
    };
    const { count } = await this.prisma.parental_consents.updateMany({
      where,
      data: {
        granted: response === 'approved',
        granted_at: response === 'approved' ? new Date() : null,
      },
    });
    if (count !== 1) {
      throw new NotFoundException('Consent record not found');
    }
    const consent = await this.prisma.parental_consents.findFirst({ where });
    if (!consent) throw new NotFoundException('Consent record not found');
    return consent;
  }

  async getConsentRecords(
    tenantId: string,
    parentId: string,
    organizationIds?: string[],
  ) {
    const rows = await this.prisma.parental_consents.findMany({
      where: {
        parent_id: parentId,
        tenant_id: tenantId,
        ...(organizationIds
          ? { students: { organization_id: { in: organizationIds } } }
          : {}),
      },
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
    organizationIds?: string[],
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
          some: {
            student_id: studentId,
            tenant_id: tenantId,
            ...(organizationIds
              ? { students: { organization_id: { in: organizationIds } } }
              : {}),
          },
        },
      },
      select: { id: true },
    });
    if (!link) throw new NotFoundException('Student not linked to this parent');
    // INV-CONC-001: the advisory lock is acquired before the update-or-create
    // decision. The companion partial unique index makes the same natural key
    // a database invariant once its owner-gated migration is live.
    const scope = {
      parent_id: parentId,
      student_id: studentId,
      consent_type: consentType,
      tenant_id: tenantId,
      ...(organizationIds
        ? { students: { organization_id: { in: organizationIds } } }
        : {}),
    };
    const grantedAt = granted ? new Date() : null;
    const decide = async (tx: Prisma.TransactionClient) => {
      const { count } = await tx.parental_consents.updateMany({
        where: scope,
        data: { granted, granted_at: grantedAt, updated_at: new Date() },
      });
      if (count === 0) {
        await tx.parental_consents.create({
          data: {
            tenant_id: tenantId,
            parent_id: parentId,
            student_id: studentId,
            consent_type: consentType,
            granted,
            granted_at: grantedAt,
          },
        });
      }
      return tx.parental_consents.findFirst({
        where: scope,
        orderBy: { created_at: 'desc' },
      });
    };
    return withNaturalKeyLock(
      this.prisma,
      'parental-consent',
      [tenantId, parentId, studentId, consentType],
      decide,
    );
  }

  grantConsentBatch(
    tenantId: string,
    parentId: string,
    decisions: ParentConsentDecisionDto[],
    organizationIds?: string[],
  ) {
    return applyParentConsentBatch(
      this.prisma,
      tenantId,
      parentId,
      decisions,
      organizationIds,
    );
  }

  getConsentRecordPage(
    tenantId: string,
    parentId: string,
    query: ParentConsentPageQueryDto,
    organizationIds?: string[],
  ) {
    return loadParentConsentPage(
      this.prisma,
      tenantId,
      parentId,
      query,
      organizationIds,
    );
  }
}
