import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  GRADE_PUBLISH_CAPABILITIES,
  gradeReviewSchools,
} from '../hod/hod-grade-verify-capability.helper';
import { gradeAtSchools } from '../hod/grade-row-school.helper';

/**
 * The source-status predicate for a compare-and-set. `assessments.status` is
 * nullable and SQL `IN (...)` never matches NULL, so a NULL source is matched
 * with an explicit `status IS NULL` branch (the assessments-side CAS does the
 * same), never folded into 'draft'.
 */
function sourceStatusWhere(from: (string | null)[]) {
  const live = from.filter((s): s is string => s !== null);
  if (!from.includes(null)) return { status: { in: live } };
  if (live.length === 0) return { status: null };
  return { OR: [{ status: null }, { status: { in: live } }] };
}

/**
 * The schools a releaser holds approve AND publish in now; undefined for a
 * release with no person behind it, which nothing narrows.
 */
export async function releaseSchools(
  prisma: PrismaService,
  tenantId: string,
  releasedBy: string | undefined,
): Promise<string[] | undefined> {
  if (!releasedBy) return undefined;
  return gradeReviewSchools(
    prisma,
    tenantId,
    releasedBy,
    GRADE_PUBLISH_CAPABILITIES,
  );
}

/**
 * Release evidence on the official grade rows (INV-AUTHZ-023): every live,
 * not-yet-verified grade of the assessment is stamped with the release instant
 * and releaser. Shared by the named release path and the generic status PATCH
 * so both write the same evidence in the same transaction as the CAS.
 */
export async function stampReleasedGradeEvidence(
  tx: Pick<Prisma.TransactionClient, 'grades'>,
  args: {
    assessmentId: string;
    tenantId: string;
    releasedBy?: string;
    now: Date;
    /** releaseSchools of the releaser: only these schools' grades. */
    schools?: readonly string[];
  },
): Promise<void> {
  await tx.grades.updateMany({
    where: {
      assessment_id: args.assessmentId,
      tenant_id: args.tenantId,
      deleted_at: null,
      verified_at: null,
      ...(args.schools ? { AND: [gradeAtSchools(args.schools)] } : {}),
    },
    data: {
      verified_at: args.now,
      ...(args.releasedBy ? { verified_by: args.releasedBy } : {}),
      updated_at: args.now,
    },
  });
}

/** CAS the parent and stamp grade locks in the same transaction on release. */
export async function transitionAssessmentWithGradeLock(
  prisma: PrismaService,
  args: {
    id: string;
    tenantId: string;
    from: (string | null)[];
    to: string;
    releasedBy?: string;
  },
) {
  const schools =
    args.to === 'released'
      ? await releaseSchools(prisma, args.tenantId, args.releasedBy)
      : undefined;
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const claimed = await tx.assessments.updateMany({
      where: {
        id: args.id,
        tenant_id: args.tenantId,
        ...sourceStatusWhere(args.from),
      },
      data: {
        status: args.to,
        workflow_status: args.to,
        is_published:
          args.to === 'published' ||
          args.to === 'verified' ||
          args.to === 'released',
        updated_at: now,
      },
    });
    if (claimed.count === 0) {
      throw new ConflictException(
        'Assessment status changed concurrently; please retry',
      );
    }
    if (args.to === 'released') {
      await stampReleasedGradeEvidence(tx, {
        assessmentId: args.id,
        tenantId: args.tenantId,
        releasedBy: args.releasedBy,
        now,
        schools,
      });
    }
    return tx.assessments.findFirst({
      where: { id: args.id, tenant_id: args.tenantId },
    });
  });
}
