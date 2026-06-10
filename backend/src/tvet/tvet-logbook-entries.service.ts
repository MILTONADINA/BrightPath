import {
  Injectable,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * TvetLogbookEntriesService — tenant-scoped create for the flat
 * /tvet/logbook-entries route (attachment id arrives in the body). Verifies the
 * attachment belongs to the caller's tenant before inserting, then stamps
 * tenant_id from the JWT (never the body).
 */
@Injectable()
export class TvetLogbookEntriesService {
  constructor(private readonly prisma: PrismaService) {}

  async createLogbookEntry(
    tenantId: string,
    input: {
      attachment_id: string;
      entry_date: string;
      activities_description: string;
      skills_learned?: string;
      week_number?: number;
      supervisor_comments?: string;
    },
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const attachment = await this.prisma.industry_attachments.findFirst({
      where: { id: input.attachment_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!attachment) throw new NotFoundException('Attachment not found');
    return this.prisma.attachment_logbooks.create({
      data: {
        tenant_id: tenantId,
        attachment_id: input.attachment_id,
        entry_date: new Date(input.entry_date),
        activities_description: input.activities_description,
        skills_learned: input.skills_learned,
        week_number: input.week_number,
        supervisor_comments: input.supervisor_comments,
      },
    });
  }
}
