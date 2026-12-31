import type { Prisma } from '@prisma/client';
import {
  resolveTenantTimezone,
  tenantCalendarDate,
} from '../../common/tenant-timezone.util';
import type { PrismaService } from '../../prisma/prisma.service';
import type { StudentRecordPageQueryDto } from '../dto/student-record-page-query.dto';
import { getStudentCertificates } from '../students-profile-records.helper';
import { versionsInForce } from './learner-record-in-force.helper';
import { recordLearner } from './learner-record-learner.helper';
import { mergedRecordPage, type DatedRow } from './learner-record-merge.helper';

const owner = {
  students: {
    select: { first_name: true, last_name: true, admission_number: true },
  },
} satisfies Prisma.student_certificatesInclude;

/**
 * The certificates of one learner: the statements in force plus any legacy
 * rows. Issue date and issuer are the publication's (FR-015); with nothing in
 * force it is exactly the legacy read.
 */
export async function learnerCertificatesPage(
  prisma: PrismaService,
  studentId: string,
  tenantId: string,
  page: StudentRecordPageQueryDto = {},
) {
  const learner = await recordLearner(prisma, studentId, tenantId);
  const inForce = learner
    ? await versionsInForce(
        prisma,
        { tenantId, organizationId: learner.organization_id },
        'student-certificate',
        { student_id: studentId },
      )
    : [];
  if (!learner || inForce.length === 0) {
    return getStudentCertificates(prisma, studentId, tenantId, page);
  }
  const { organization_id: _school, ...students } = learner;
  const timezone = await resolveTenantTimezone(prisma, tenantId);
  const governed = inForce.flatMap((row) => {
    const { certificate: statement, publication } = row;
    if (!statement || !publication) return [];
    const day = tenantCalendarDate(timezone, publication.published_at);
    const issued = new Date(`${day}T00:00:00.000Z`);
    return [
      {
        id: row.record_id,
        date: issued,
        tenant_id: row.tenant_id,
        student_id: row.student_id,
        certificate_type: statement.certificate_type,
        title: statement.title,
        description: statement.description,
        issued_date: issued,
        issued_by: publication.published_by,
        valid_until: statement.valid_until,
        certificate_number: statement.certificate_number,
        certificate_url: null,
        verification_code: null,
        is_verified: null,
        metadata: null,
        created_at: row.drafted_at,
        updated_at: publication.published_at,
        source_version_id: row.id,
        source_version: row.record_version,
        students,
      },
    ];
  });

  const where: Prisma.student_certificatesWhereInput = {
    student_id: studentId,
    tenant_id: tenantId,
    students: { is: { tenant_id: tenantId, deleted_at: null } },
  };
  const { data, meta } = await mergedRecordPage<DatedRow>(
    governed,
    {
      count: () => prisma.student_certificates.count({ where }),
      dateOf: async (id) =>
        (
          await prisma.student_certificates.findFirst({
            where: { ...where, id },
            select: { issued_date: true },
          })
        )?.issued_date ?? null,
      after: async (cursor, take) =>
        (
          await prisma.student_certificates.findMany({
            where: cursor
              ? {
                  ...where,
                  OR: [
                    { issued_date: { lt: cursor.date } },
                    { issued_date: cursor.date, id: { lt: cursor.id } },
                  ],
                }
              : where,
            include: owner,
            orderBy: [{ issued_date: 'desc' }, { id: 'desc' }],
            take,
          })
        ).map((row) => ({ ...row, date: row.issued_date })),
    },
    page,
  );
  return { data: data.map(({ date: _date, ...row }) => row), meta };
}
