import { createHash } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsAssignmentAnchor } from './lms-assignment-anchor.helper';

/**
 * The creator's staff-assignment version (US-65.1, FR-003): a digest of the current
 * teaching-assignment rows that give the creator authority over the anchor. It is
 * stored on the assignment at creation and recomputed at publication, so a creator
 * whose assignment was revoked or reassigned in between is stale and cannot publish.
 * A creator with no teaching row (tenant-wide office holders) binds to the sorted
 * role set that authorized the call instead, so a role change also makes it stale.
 */
export async function resolveCreatorAssignmentVersion(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  anchor: LmsAssignmentAnchor,
  effectiveRoles: readonly string[],
): Promise<string> {
  const parts: string[] = [];
  if (anchor.kind === 'class_subject') {
    const today = new Date(new Date().toISOString().slice(0, 10));
    const rows = await prisma.class_subjects.findMany({
      where: {
        tenant_id: tenantId,
        subject_id: anchor.subject_id,
        teacher_id: userId,
        class_sections: { class_id: anchor.class_id },
        OR: [{ effective_to: null }, { effective_to: { gte: today } }],
      },
      select: { id: true, updated_at: true, effective_to: true },
      orderBy: { id: 'asc' },
      take: 100,
    });
    for (const row of rows) {
      parts.push(
        `${row.id}:${row.updated_at?.toISOString() ?? ''}:${
          row.effective_to?.toISOString() ?? ''
        }`,
      );
    }
  }
  if (parts.length === 0) {
    return `roles:${[...effectiveRoles].sort().join(',')}`;
  }
  const digest = createHash('sha256').update(parts.join('|')).digest('hex');
  return `staff:${digest.slice(0, 32)}`;
}
