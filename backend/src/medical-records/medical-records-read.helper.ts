import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { MedicalRecordsEncryptionService } from './medical-records-encryption.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  medicalRecordScopeWhere,
  medicalStudentOrganizationWhere,
  requireMedicalScope,
} from './medical-records-organization-scope.helper';
import { STUDENT_MEDICAL_RECORD_APPLIED_SELECT } from './student-medical-record-applied.select';

export async function listMedicalRecordsPage(
  prisma: PrismaService,
  encryption: MedicalRecordsEncryptionService,
  tenantId: string,
  query: { page?: number; limit?: number; search?: string },
  scopeValue?: ActorOrganizationScope,
) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 50;
  if (!tenantId) throw new ForbiddenException('Missing tenant context');
  const scope = requireMedicalScope(tenantId, scopeValue);
  const search = query.search?.trim();
  const where: Prisma.student_medical_recordsWhereInput = {
    ...medicalRecordScopeWhere(tenantId, scope),
    ...(!scope.tenantWide || search
      ? {
          students: {
            ...medicalStudentOrganizationWhere(scope),
            ...(search
              ? {
                  OR: [
                    { first_name: { contains: search, mode: 'insensitive' } },
                    { last_name: { contains: search, mode: 'insensitive' } },
                    {
                      admission_number: {
                        contains: search,
                        mode: 'insensitive',
                      },
                    },
                  ],
                }
              : {}),
          },
        }
      : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.student_medical_records.findMany({
      where,
      select: {
        ...STUDENT_MEDICAL_RECORD_APPLIED_SELECT,
        students: {
          select: {
            id: true,
            admission_number: true,
            first_name: true,
            last_name: true,
          },
        },
      },
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.student_medical_records.count({ where }),
  ]);
  return {
    items: rows.map((row) => encryption.decryptRecord(row)),
    meta: { page, limit, total, hasMore: page * limit < total },
  };
}

export async function medicalRecordSafetyStats(
  prisma: PrismaService,
  tenantId: string,
  scope?: ActorOrganizationScope,
) {
  if (!tenantId) throw new ForbiddenException('Missing tenant context');
  const where = medicalRecordScopeWhere(tenantId, scope);
  const [totalRecords, conditionsFlagged, allergiesFlagged] = await Promise.all(
    [
      prisma.student_medical_records.count({ where }),
      prisma.student_medical_records.count({
        where: { ...where, medical_conditions: { not: null } },
      }),
      prisma.student_medical_records.count({
        where: { ...where, known_allergies: { not: null } },
      }),
    ],
  );
  return { totalRecords, conditionsFlagged, allergiesFlagged };
}
