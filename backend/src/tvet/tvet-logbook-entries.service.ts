import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertAttachmentOwnedBySelf,
  isStudentOnlyCaller,
  AttachmentOwnershipContext,
} from './tvet-attachments.helpers';
import {
  assertLogbookActivityOpen,
  LOG_ENTRY_ACTIVITY,
} from './tvet-logbook-activity-guard.helper';
import { attachmentOrganizationWhere } from './tvet-organization-scope.helper';

/**
 * TvetLogbookEntriesService — tenant-scoped create for the flat
 * /tvet/logbook-entries route (attachment id arrives in the body). Verifies the
 * attachment belongs to the caller's tenant before inserting, then stamps
 * tenant_id from the JWT (never the body). The route grants STUDENT, so a
 * student-only caller is additionally restricted to their OWN attachment (R62
 * within-tenant write IDOR); staff callers bypass.
 */
@Injectable()
export class TvetLogbookEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  async createLogbookEntry(
    owner: AttachmentOwnershipContext,
    input: {
      attachment_id: string;
      entry_date: string;
      activities_description: string;
      skills_learned?: string;
      hours_worked?: number;
      week_number?: number;
      supervisor_comments?: string;
    },
  ) {
    const tenantId = owner.tenantId;
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: {
        id: input.attachment_id,
        tenant_id: tenantId,
        ...(owner.organizationScope
          ? attachmentOrganizationWhere(owner.organizationScope)
          : {}),
      },
      select: { id: true },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    // R62: a student caller may only add entries to their OWN attachment.
    await assertAttachmentOwnedBySelf(this.prisma, owner, input.attachment_id);
    // FR-017: no new entry on a suspended/terminated placement.
    await assertLogbookActivityOpen(this.prisma, {
      tenantId,
      placementId: attachment.id,
      operation: LOG_ENTRY_ACTIVITY.create,
    });
    // R101: a student-only caller cannot self-forge the supervisor attestation —
    // strip supervisor_comments for students, mirroring the nested sibling
    // addLogbookEntry (tvet-logbook.service). Staff (level<80) retain it.
    const studentCaller = isStudentOnlyCaller(owner.userRoles);
    return this.prisma.attachment_logbooks.create({
      data: {
        tenant_id: tenantId,
        attachment_id: input.attachment_id,
        entry_date: new Date(input.entry_date),
        activities_description: input.activities_description,
        skills_learned: input.skills_learned,
        hours_worked: input.hours_worked,
        week_number: input.week_number,
        supervisor_comments: studentCaller
          ? undefined
          : input.supervisor_comments,
      },
    });
  }
}
