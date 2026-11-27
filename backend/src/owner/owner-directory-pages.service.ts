import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { OwnerDirectoryPageQueryDto } from './dto/owner-directory-page-query.dto';
import { ownerSchoolScopeWhere } from './owner-school-scope.helper';

interface NameCursor {
  name: string;
  id: string;
}

function decodeNameCursor(value?: string): NameCursor | null {
  if (!value) return null;
  try {
    const parsed = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<NameCursor>;
    if (
      typeof parsed.name !== 'string' ||
      typeof parsed.id !== 'string' ||
      !parsed.id
    )
      throw new Error('invalid');
    return { name: parsed.name, id: parsed.id };
  } catch {
    throw new BadRequestException('Invalid owner directory cursor');
  }
}

function encodeNameCursor(row: NameCursor): string {
  return Buffer.from(JSON.stringify(row)).toString('base64url');
}

@Injectable()
export class OwnerDirectoryPagesService {
  constructor(private readonly prisma: PrismaService) {}

  async organizations(tenantId: string, query: OwnerDirectoryPageQueryDto) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const base: Prisma.organizationsWhereInput = {
      tenant_id: tenantId,
      parent_organization_id: null,
    };
    const cursor = decodeNameCursor(query.after);
    const where: Prisma.organizationsWhereInput = cursor
      ? {
          AND: [
            base,
            {
              OR: [
                { name: { gt: cursor.name } },
                { name: cursor.name, id: { gt: cursor.id } },
              ],
            },
          ],
        }
      : base;
    return this.page(
      (take) =>
        this.prisma.organizations.findMany({
          where,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          take,
        }),
      () => this.prisma.organizations.count({ where: base }),
      query.limit,
    );
  }

  async schools(
    organizationId: string,
    tenantId: string,
    query: OwnerDirectoryPageQueryDto,
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const base = await ownerSchoolScopeWhere(
      this.prisma,
      organizationId,
      tenantId,
    );
    const cursor = decodeNameCursor(query.after);
    const where: Prisma.schoolsWhereInput = cursor
      ? {
          AND: [
            base,
            {
              OR: [
                { name: { gt: cursor.name } },
                { name: cursor.name, id: { gt: cursor.id } },
              ],
            },
          ],
        }
      : base;
    return this.page(
      (take) =>
        this.prisma.schools.findMany({
          where,
          orderBy: [{ name: 'asc' }, { id: 'asc' }],
          take,
        }),
      () => this.prisma.schools.count({ where: base }),
      query.limit,
    );
  }

  private async page<T extends NameCursor>(
    find: (take: number) => Promise<T[]>,
    count: () => Promise<number>,
    requested?: number,
  ) {
    const limit = Math.min(Math.max(requested ?? 100, 1), 100);
    const [rows, total] = await Promise.all([find(limit + 1), count()]);
    const hasMore = rows.length > limit;
    const data = rows.slice(0, limit);
    const last = data.at(-1);
    return {
      data,
      meta: {
        total,
        limit,
        hasMore,
        nextCursor: hasMore && last ? encodeNameCursor(last) : null,
      },
    };
  }
}
