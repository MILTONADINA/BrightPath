import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ParentConsentDecisionDto } from './dto/parent-consent-batch.dto';

export function applyParentConsentBatch(
  prisma: PrismaService,
  tenantId: string,
  parentId: string,
  decisions: ParentConsentDecisionDto[],
  organizationIds?: string[],
) {
  return prisma.$transaction(async (tx) => {
    for (const studentId of new Set(
      decisions.map((decision) => decision.studentId),
    )) {
      const link = await tx.guardians.findFirst({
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
      if (!link)
        throw new NotFoundException('Student not linked to this parent');
    }

    const ordered = [...decisions].sort((a, b) =>
      `${a.studentId}:${a.consentType}`.localeCompare(
        `${b.studentId}:${b.consentType}`,
      ),
    );
    const results = [];
    for (const decision of ordered) {
      const lockKey = `parental-consent:${tenantId}:${parentId}:${decision.studentId}:${decision.consentType}`;
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`,
      );
      const where = {
        tenant_id: tenantId,
        parent_id: parentId,
        student_id: decision.studentId,
        consent_type: decision.consentType,
      };
      const grantedAt = decision.granted ? new Date() : null;
      const updated = await tx.parental_consents.updateMany({
        where,
        data: {
          granted: decision.granted,
          granted_at: grantedAt,
          updated_at: new Date(),
        },
      });
      if (!updated.count) {
        await tx.parental_consents.create({
          data: { ...where, granted: decision.granted, granted_at: grantedAt },
        });
      }
      results.push(
        await tx.parental_consents.findFirst({
          where,
          orderBy: { created_at: 'desc' },
        }),
      );
    }
    return results;
  });
}
