import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import type { CommunicationPageQueryDto } from './dto/communication-page-query.dto';
import {
  fetchRecipientCounts,
  fetchSenderProfiles,
  toCommunicationDetails,
} from './communications.helpers';

@Injectable()
export class CommunicationsPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(tenantId: string, query: CommunicationPageQueryDto) {
    const limit = query.limit ?? 50;
    const search = query.search?.trim();
    const where: Prisma.communicationsWhereInput = {
      tenant_id: tenantId,
      NOT: { status: 'deleted' },
      ...(query.status ? { status: query.status } : {}),
      ...(search
        ? {
            OR: [
              { subject: { contains: search, mode: 'insensitive' } },
              { body: { contains: search, mode: 'insensitive' } },
              { type: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.communications.findMany({
        where,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.prisma.communications.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    const [senders, counts] = await Promise.all([
      fetchSenderProfiles(
        this.prisma,
        tenantId,
        page.data
          .map((row) => row.sender_id)
          .filter((id): id is string => !!id),
      ),
      fetchRecipientCounts(
        this.prisma,
        tenantId,
        page.data.map((row) => row.id),
      ),
    ]);
    return {
      data: page.data.map((row) =>
        toCommunicationDetails(
          row,
          row.sender_id ? (senders.get(row.sender_id) ?? null) : null,
          counts.get(row.id) ?? { recipients: 0, sent: 0, failed: 0 },
        ),
      ),
      meta: page.meta,
    };
  }
}
