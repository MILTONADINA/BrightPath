import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import { Prisma } from '@prisma/client';
import { NotFoundException } from '@nestjs/common';

/** Database-serialized create/reset for one guardian/student verification. */
export function createOrResetGuardianVerification(
  prisma: PrismaService,
  tenantId: string,
  parentProfileId: string,
  studentId: string,
  organizationId: string,
) {
  return withNaturalKeyLock(
    prisma,
    'parent-verification',
    [tenantId, parentProfileId, studentId],
    async (tx) => {
      const [student] = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT s.id FROM public.students AS s
        WHERE s.id = ${studentId}::uuid
          AND s.tenant_id = ${tenantId}::uuid
          AND s.organization_id = ${organizationId}::uuid
          AND s.deleted_at IS NULL
        FOR SHARE
      `);
      if (!student) throw new NotFoundException('Student not found');
      const existing = await tx.parent_verifications.findFirst({
        where: {
          tenant_id: tenantId,
          parent_id: parentProfileId,
          student_id: studentId,
        },
        select: { id: true, status: true },
      });
      if (existing) {
        if (existing.status === 'verified') return existing;
        return tx.parent_verifications.update({
          where: { id: existing.id, tenant_id: tenantId },
          data: {
            status: 'pending',
            verified_at: null,
            verification_code: null,
            expires_at: null,
            updated_at: new Date(),
          },
        });
      }
      return tx.parent_verifications.create({
        data: {
          tenant_id: tenantId,
          parent_id: parentProfileId,
          student_id: studentId,
          status: 'pending',
        },
      });
    },
  );
}
