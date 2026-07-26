import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Insert a student_course_enrollments row, resolving the concurrent-insert race.
 *
 * The enrol paths do a NON-atomic findFirst→create, so two concurrent enrols for
 * the same natural key both read no row and both insert — roster inflation /
 * ghost enrollment (grades path: double-counted GPA credit hours). The partial
 * unique index student_course_enrollments_active_unique (migration
 * 20260719000000: NULLS NOT DISTINCT on tenant/student/course/semester WHERE
 * status='enrolled') enforces the natural key at the DB. On its P2002 the losing
 * request returns the winner's committed row (found by the natural-key where,
 * with the same select) idempotently — never a 500 or a duplicate.
 */
export async function insertEnrollmentIdempotent<
  A extends Prisma.student_course_enrollmentsCreateArgs,
>(
  prisma: PrismaService,
  createArgs: A,
  naturalKey: Prisma.student_course_enrollmentsWhereInput,
): Promise<Prisma.student_course_enrollmentsGetPayload<A>> {
  try {
    return (await prisma.student_course_enrollments.create(
      createArgs,
    )) as Prisma.student_course_enrollmentsGetPayload<A>;
  } catch (e) {
    if (
      e instanceof Prisma.PrismaClientKnownRequestError &&
      e.code === 'P2002'
    ) {
      const winner = await prisma.student_course_enrollments.findFirst({
        where: naturalKey,
        select: createArgs.select ?? undefined,
      });
      if (winner)
        return winner as Prisma.student_course_enrollmentsGetPayload<A>;
    }
    throw e;
  }
}
