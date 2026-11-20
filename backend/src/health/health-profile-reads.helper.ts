import type { PrismaService } from '../prisma/prisma.service';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from '../medical-records/student-medical-record-applied.select';

const TAKE_CAP = 1000;

/**
 * The tables below carry no organization_id column, so the learner's leaf
 * school is predicated through the mandatory student relation on the query.
 */
function learnerScope(tenantId: string, organizationId: string) {
  return { tenant_id: tenantId, organization_id: organizationId };
}

export function readImmunizations(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  studentId: string,
): Promise<unknown[]> {
  return prisma.immunization_records.findMany({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      students: learnerScope(tenantId, organizationId),
    },
    orderBy: { administration_date: 'desc' },
    take: TAKE_CAP,
  });
}

export function readMedicalRecordRow(
  prisma: PrismaService,
  tenantId: string,
  organizationId: string,
  studentId: string,
) {
  return prisma.student_medical_records.findFirst({
    where: {
      tenant_id: tenantId,
      student_id: studentId,
      students: learnerScope(tenantId, organizationId),
    },
    select: STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
  });
}
