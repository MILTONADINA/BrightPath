import { PrismaService } from '../prisma/prisma.service';

export async function getStudentCertificates(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
) {
  return prisma.student_certificates.findMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      students: { is: { tenant_id: tenantId, deleted_at: null } },
    },
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
    },
    orderBy: { issued_date: 'desc' },
    take: 100,
  });
}

export async function getStudentAchievements(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
) {
  return prisma.student_achievements.findMany({
    where: {
      student_id: studentId,
      tenant_id: tenantId,
      students: { is: { tenant_id: tenantId, deleted_at: null } },
    },
    include: {
      students: {
        select: { first_name: true, last_name: true, admission_number: true },
      },
    },
    orderBy: { achievement_date: 'desc' },
    take: 100,
  });
}
