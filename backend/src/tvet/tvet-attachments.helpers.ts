import { NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R8-21 (sibling): assert the parent industry attachment belongs to the
 * caller's tenant before writing a child row (logbook entry) that references
 * it. The DB role bypasses RLS and the attachment_id FK only requires the row
 * to exist in SOME tenant, so without this a tenant-A student/teacher could
 * append a logbook entry onto tenant-B's attachment. Yields a uniform 404 for
 * missing/foreign ids (no cross-tenant existence oracle). Extracted as a free
 * function so the service stays under the backend service line limit.
 */
export async function assertAttachmentInTenant(
  prisma: PrismaService,
  tenantId: string,
  attachmentId: string,
): Promise<void> {
  const found = await prisma.industry_attachments.findFirst({
    where: { id: attachmentId, tenant_id: tenantId },
    select: { id: true },
  });
  if (!found) throw new NotFoundException('Attachment not found');
}
