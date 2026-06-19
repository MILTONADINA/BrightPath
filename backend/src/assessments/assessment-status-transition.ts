import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertCallerCanMutateAssessment,
  type AssessmentCaller,
} from './assessment-ownership';

/**
 * Atomic, object-level-authorized assessment status transition.
 *
 * Two controls in one place:
 *  - Object-level auth: a plain teacher may only transition an assessment for a
 *    (class_section, subject) pair they teach; privileged roles bypass (mirrors
 *    the update()/delete() ownership precedent).
 *  - TOCTOU: the state-machine validity check is read from a snapshot for a
 *    friendly 400, but the real write is a compare-and-set keyed on the expected
 *    SOURCE status — a concurrent flip makes count===0 -> 409 (no double-flip).
 */
export async function transitionAssessmentStatus(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  status: string,
  caller?: AssessmentCaller,
) {
  const assessment = await prisma.assessments.findFirst({
    where: { id, tenant_id: tenantId },
  });
  if (!assessment)
    throw new NotFoundException(`Assessment with ID ${id} not found`);

  // Object-level auth: bind a plain teacher to the assessments they teach.
  await assertCallerCanMutateAssessment(prisma, assessment, tenantId, caller);

  // Snapshot-based state-machine guard (friendly 400 message only).
  const current = assessment.status ?? 'draft';
  if (current !== status) {
    const terminal = current === 'released';
    const skipsPublish =
      current === 'draft' && (status === 'verified' || status === 'released');
    if (terminal || skipsPublish) {
      throw new BadRequestException(
        `Invalid assessment status transition: ${current} → ${status}`,
      );
    }
  }

  const data: Prisma.assessmentsUpdateInput = {
    status,
    updated_at: new Date(),
  };
  if (status === 'verified' || status === 'released') {
    data.workflow_status = status;
  }

  // Atomic compare-and-set on the expected SOURCE status. A concurrent request
  // that already flipped the row between our read and write makes count===0.
  const claimed = await prisma.assessments.updateMany({
    where: { id, tenant_id: tenantId, status: current },
    data,
  });
  if (claimed.count === 0) {
    throw new ConflictException(
      'Assessment status changed concurrently; please retry',
    );
  }
  return prisma.assessments.findFirst({ where: { id, tenant_id: tenantId } });
}
