import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { latestLeadDisposition } from './admissions-lead-latest.helper';
import { AdmissionsSchoolScope } from './admissions-school-scope.helper';
import { AdmissionsLeadListQueryDto } from './dto/admissions-lead-staff.dto';

const DEFAULT_LIMIT = 25;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AdmissionsLeadInboxItem {
  id: string;
  purpose: string;
  channel: string;
  contact_name: string;
  contact_value: string;
  lead_state: string;
  received_at: Date;
  retention_expires_at: Date;
  latest_disposition: string | null;
}

export interface AdmissionsLeadInboxPage {
  data: AdmissionsLeadInboxItem[];
  meta: { limit: number; hasMore: boolean; nextCursor: string | null };
}

/**
 * Lead inbox (FR-013, FR-015): the school's own leads, oldest first, retention-live
 * only, with the last recorded disposition shown separately from the retained state
 * so a failed contact is never hidden. Keyset by id, at most 100 per page.
 */
@Injectable()
export class AdmissionsLeadQueryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async list(
    tenantId: string,
    actorId: string,
    query: AdmissionsLeadListQueryDto,
  ): Promise<AdmissionsLeadInboxPage> {
    await this.scope.assert(
      tenantId,
      actorId,
      query.organization_id,
      'admissions.lead_review',
      'Leads not found.',
    );
    const limit = Math.min(query.limit ?? DEFAULT_LIMIT, 100);
    const cursor = query.cursor
      ? await this.cursorRow(tenantId, query.organization_id, query.cursor)
      : null;
    const rows = await this.prisma.admission_leads.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: query.organization_id,
        retention_expires_at: { gt: new Date() },
        ...(query.state ? { lead_state: query.state } : {}),
      },
      orderBy: [{ received_at: 'asc' }, { id: 'asc' }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    const hasMore = rows.length > limit;
    const page = rows.slice(0, limit);
    const data: AdmissionsLeadInboxItem[] = [];
    for (const row of page) {
      const last = await latestLeadDisposition(
        this.prisma,
        tenantId,
        query.organization_id,
        row.id,
      );
      data.push({
        id: row.id,
        purpose: row.purpose,
        channel: row.channel,
        contact_name: row.contact_name,
        contact_value: row.contact_value,
        lead_state: row.lead_state,
        received_at: row.received_at,
        retention_expires_at: row.retention_expires_at,
        latest_disposition: last,
      });
    }
    return {
      data,
      meta: {
        limit,
        hasMore,
        nextCursor: hasMore ? (page.at(-1)?.id ?? null) : null,
      },
    };
  }

  /** A cursor is a lead id of this school; anything else is a bad cursor (400). */
  private async cursorRow(
    tenantId: string,
    organizationId: string,
    cursor: string,
  ): Promise<string> {
    const row = UUID.test(cursor)
      ? await this.prisma.admission_leads.findFirst({
          where: {
            id: cursor,
            tenant_id: tenantId,
            organization_id: organizationId,
          },
          select: { id: true },
        })
      : null;
    if (!row) throw new BadRequestException('Invalid pagination cursor');
    return row.id;
  }
}
