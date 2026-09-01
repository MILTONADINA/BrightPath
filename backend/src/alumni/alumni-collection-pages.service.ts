import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { ALUMNI_DONOR_INCLUDE } from './alumni-events-tenant-guard';
import {
  contributionAlumniScopeWhere,
  eventOrganizerScopeWhere,
  eventRegistrationScopeWhere,
} from './alumni-organization-scope.helper';
import type {
  AlumniDonationPageQueryDto,
  AlumniEventPageQueryDto,
} from './dto/alumni-collection-page-query.dto';

interface DateCursor {
  date: string;
  id: string;
}

function decodeDateCursor(value?: string): DateCursor | null {
  if (!value) return null;
  try {
    const cursor = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<DateCursor>;
    if (
      typeof cursor.date !== 'string' ||
      Number.isNaN(Date.parse(cursor.date)) ||
      typeof cursor.id !== 'string'
    ) {
      throw new Error('invalid');
    }
    return { date: cursor.date, id: cursor.id };
  } catch {
    throw new BadRequestException('Invalid alumni collection cursor');
  }
}

function encodeDateCursor(date: Date, id: string): string {
  return Buffer.from(JSON.stringify({ date: date.toISOString(), id })).toString(
    'base64url',
  );
}

@Injectable()
export class AlumniCollectionPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async donations(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    query: AlumniDonationPageQueryDto,
  ) {
    const base: Prisma.alumni_contributionsWhereInput = {
      tenant_id: tenantId,
      ...contributionAlumniScopeWhere(scope),
      ...(query.alumniId ? { alumni_id: query.alumniId } : {}),
      ...(query.year
        ? {
            contribution_date: {
              gte: new Date(`${query.year}-01-01T00:00:00.000Z`),
              // Half-open range includes the whole final calendar day. This
              // column is @db.Date today, and stays correct if its precision
              // is widened later.
              lt: new Date(`${query.year + 1}-01-01T00:00:00.000Z`),
            },
          }
        : {}),
    };
    const cursor = decodeDateCursor(query.after);
    const where: Prisma.alumni_contributionsWhereInput = cursor
      ? {
          AND: [
            base,
            {
              OR: [
                { contribution_date: { lt: new Date(cursor.date) } },
                {
                  contribution_date: new Date(cursor.date),
                  id: { lt: cursor.id },
                },
              ],
            },
          ],
        }
      : base;
    const limit = query.limit ?? 100;
    const [rows, total] = await Promise.all([
      this.prisma.alumni_contributions.findMany({
        where,
        include: ALUMNI_DONOR_INCLUDE,
        orderBy: [{ contribution_date: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.prisma.alumni_contributions.count({ where: base }),
    ]);
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit);
    const last = data.at(-1);
    return {
      data,
      meta: {
        total,
        limit,
        hasMore,
        nextCursor:
          hasMore && last
            ? encodeDateCursor(last.contribution_date, last.id)
            : null,
      },
    };
  }

  async events(
    tenantId: string,
    scope: ActorOrganizationScope | undefined,
    query: AlumniEventPageQueryDto,
  ) {
    const base: Prisma.alumni_eventsWhereInput = {
      tenant_id: tenantId,
      ...eventOrganizerScopeWhere(scope),
      ...(query.upcoming
        ? {
            event_date: {
              gte: await startOfTenantLocalDay(this.prisma, tenantId),
            },
          }
        : {}),
    };
    const cursor = decodeDateCursor(query.after);
    const where: Prisma.alumni_eventsWhereInput = cursor
      ? {
          AND: [
            base,
            {
              OR: [
                { event_date: { gt: new Date(cursor.date) } },
                { event_date: new Date(cursor.date), id: { gt: cursor.id } },
              ],
            },
          ],
        }
      : base;
    const limit = query.limit ?? 100;
    const [rows, total] = await Promise.all([
      this.prisma.alumni_events.findMany({
        where,
        include: {
          _count: {
            select: {
              alumni_event_registrations: {
                where: eventRegistrationScopeWhere(tenantId, scope),
              },
            },
          },
        },
        orderBy: [{ event_date: 'asc' }, { id: 'asc' }],
        take: limit + 1,
      }),
      this.prisma.alumni_events.count({ where: base }),
    ]);
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit);
    const last = data.at(-1);
    return {
      data,
      meta: {
        total,
        limit,
        hasMore,
        nextCursor:
          hasMore && last ? encodeDateCursor(last.event_date, last.id) : null,
      },
    };
  }
}
