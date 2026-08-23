import { PrismaService } from '../prisma/prisma.service';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

/** Database-serialized create/reset for one guardian/student verification. */
export function createOrResetGuardianVerification(
  prisma: PrismaService,
  tenantId: string,
  parentProfileId: string,
  studentId: string,
) {
  return withNaturalKeyLock(
    prisma,
    'parent-verification',
    [tenantId, parentProfileId, studentId],
    async (tx) => {
      const existing = await tx.parent_verifications.findFirst({
        where: {
          tenant_id: tenantId,
          parent_id: parentProfileId,
          student_id: studentId,
        },
        select: { id: true },
      });
      if (existing) {
        return tx.parent_verifications.update({
          where: { id: existing.id },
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
