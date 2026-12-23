import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';
import type { StudentRecordPageQueryDto } from '../dto/student-record-page-query.dto';
import { getStudentAchievements } from '../students-profile-records.helper';
import { versionsInForce } from './learner-record-in-force.helper';
import { mergedRecordPage, type DatedRow } from './learner-record-merge.helper';
import { recordLearner } from './learner-record-learner.helper';

const owner = {
  students: {
    select: { first_name: true, last_name: true, admission_number: true },
  },
} satisfies Prisma.student_achievementsInclude;

/**
 * The achievements of one learner: the entries in force plus any legacy rows.
 * With nothing in force it is exactly the legacy read (FR-014).
 */
export async function learnerAchievementsPage(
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
        'student-achievement',
        { student_id: studentId },
      )
    : [];
  if (!learner || inForce.length === 0) {
    return getStudentAchievements(prisma, studentId, tenantId, page);
  }
  const { organization_id: _school, ...students } = learner;
  const governed = inForce.flatMap((row) => {
    const { achievement: entry, publication } = row;
    if (!entry || !publication) return [];
    return [
      {
        id: row.record_id,
        date: entry.achievement_date,
        tenant_id: row.tenant_id,
        student_id: row.student_id,
        achievement_type: entry.achievement_type,
        title: entry.title,
        description: entry.description,
        achievement_date: entry.achievement_date,
        academic_year_id: entry.academic_year_id,
        term_id: entry.term_id,
        awarded_by: null,
        award_name: entry.award_name,
        competition_level: entry.competition_level,
        position: entry.finishing_position,
        points_earned: null,
        certificate_url: null,
        is_public: false,
        created_at: row.drafted_at,
        updated_at: publication.published_at,
        source_version_id: row.id,
        source_version: row.record_version,
        students,
      },
    ];
  });

  const where: Prisma.student_achievementsWhereInput = {
    student_id: studentId,
    tenant_id: tenantId,
    students: { is: { tenant_id: tenantId, deleted_at: null } },
  };
  const dated = <R extends { achievement_date: Date }>(row: R) => ({
    ...row,
    date: row.achievement_date,
  });
  const { data, meta } = await mergedRecordPage<DatedRow>(
    governed,
    {
      count: () => prisma.student_achievements.count({ where }),
      dateOf: async (id) =>
        (
          await prisma.student_achievements.findFirst({
            where: { ...where, id },
            select: { achievement_date: true },
          })
        )?.achievement_date ?? null,
      after: async (cursor, take) =>
        (
          await prisma.student_achievements.findMany({
            where: cursor
              ? {
                  ...where,
                  OR: [
                    { achievement_date: { lt: cursor.date } },
                    { achievement_date: cursor.date, id: { lt: cursor.id } },
                  ],
                }
              : where,
            include: owner,
            orderBy: [{ achievement_date: 'desc' }, { id: 'desc' }],
            take,
          })
        ).map(dated),
    },
    page,
  );
  return { data: data.map(({ date: _date, ...row }) => row), meta };
}
