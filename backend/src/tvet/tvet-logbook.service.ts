import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAttachmentInTenant,
  assertAttachmentOwnedBySelf,
  assertLogbookEntryOwnedBySelf,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';

/**
 * TvetLogbookService — attachment_logbooks reads/writes, extracted from
 * TvetAttachmentsService to keep that service under the line limit.
 *
 * The logbook write/edit routes grant STUDENT, so each write takes an
 * AttachmentOwnershipContext (caller sub + roles). assertAttachment*OwnedBySelf
 * restricts a student-only caller to the logbook of their OWN attachment
 * (within-tenant write IDOR — R62); staff callers bypass.
 */
@Injectable()
export class TvetLogbookService {
  constructor(private readonly prisma: PrismaService) {}

  async addLogbookEntry(
    data: Prisma.attachment_logbooksUncheckedCreateInput,
    owner: AttachmentOwnershipContext,
  ) {
    // R8-21 (sibling): the URL-supplied attachment_id is a client FK — confirm
    // the parent attachment is in the caller's tenant before the create.
    await assertAttachmentInTenant(
      this.prisma,
      String(data.tenant_id),
      String(data.attachment_id),
    );
    // R62: a student caller may only write to their OWN attachment's logbook.
    await assertAttachmentOwnedBySelf(
      this.prisma,
      owner,
      String(data.attachment_id),
    );
    return this.prisma.attachment_logbooks.create({ data });
  }

  async findLogbookEntries(attachmentId: string, tenantId = '') {
    // Fail-closed tenant scope (R4-04): always filter by tenant_id so a caller
    // in tenant A cannot read tenant B's logbook by passing a foreign
    // attachmentId. An empty tenant context matches no rows (no leak) rather
    // than returning every tenant's entries.
    return this.prisma.attachment_logbooks.findMany({
      where: { attachment_id: attachmentId, tenant_id: tenantId },
      orderBy: { entry_date: 'desc' },
      take: 100,
    });
  }

  async updateLogbookEntry(
    id: string,
    data: Prisma.attachment_logbooksUncheckedUpdateInput,
    owner: AttachmentOwnershipContext,
  ) {
    const tenantId = owner.tenantId;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    // R62: a student caller may only edit their OWN attachment's logbook.
    await assertLogbookEntryOwnedBySelf(this.prisma, owner, id);
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
  }

  async approveLogbookEntry(id: string, approverId: string, tenantId: string) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const existing = await this.prisma.attachment_logbooks.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!existing) throw new NotFoundException('Logbook entry not found');
    return this.prisma.attachment_logbooks.update({
      where: { id },
      data: { supervisor_comments: `Approved by ${approverId}` },
    });
  }
}
