import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { readCompleteSet } from '../common/complete-read.helper';
import { boardingStudentWhere } from './boarding-organization-scope.helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';

export interface LeaveCustodySnapshot {
  custody_snapshot_ref: string;
  guardian_count: number;
  guardian_links: {
    relationship: string;
    can_pickup: boolean;
    custody_rights_recorded: boolean;
  }[];
}

/**
 * The current custody snapshot a leave approver reviews before deciding
 * (BP-BOARDING-LEAVE-APPROVE-001, US-06.5). The digest is the same fingerprint
 * the decision compares against, so a submitted ref that no longer matches
 * custody is refused with CUSTODY_CHANGED. The summary carries custody facts
 * only: no guardian ids, names, contact numbers or welfare detail.
 */
export async function readLeaveCustodySnapshot(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
): Promise<LeaveCustodySnapshot> {
  const students = boardingStudentWhere(tenantId, scope);
  return prisma.$transaction(async (tx) => {
    const request = await tx.exeat_requests.findFirst({
      where: { id, tenant_id: tenantId, students },
      select: { student_id: true },
    });
    if (!request) throw new NotFoundException('Exeat request not found');
    const custody_snapshot_ref = await computeLeaveCustodyFingerprint(
      tx,
      tenantId,
      request.student_id,
      scope,
    );
    const links = await readCompleteSet(
      'learner custody links',
      (take, cursorId) =>
        tx.student_guardians.findMany({
          where: {
            tenant_id: tenantId,
            student_id: request.student_id,
            students,
          },
          select: {
            id: true,
            relationship: true,
            can_pickup: true,
            custody_rights: true,
          },
          orderBy: [{ relationship: 'asc' }, { id: 'asc' }],
          take,
          ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
        }),
      { pageSize: 500, ceiling: 5000 },
    );
    return {
      custody_snapshot_ref,
      guardian_count: links.length,
      guardian_links: links.map((link) => ({
        relationship: link.relationship,
        can_pickup: link.can_pickup,
        custody_rights_recorded: link.custody_rights !== null,
      })),
    };
  });
}
