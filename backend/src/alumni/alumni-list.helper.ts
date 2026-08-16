import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';
import { ALUMNI_EMPLOYMENT_ORDER } from './alumni-employment-order';

export interface AlumniListQuery {
  graduationYear?: number;
  search?: string;
  limit?: number;
  after?: string;
}

interface AlumniCursor {
  graduationYear: number;
  id: string;
}

function encodeCursor(cursor: AlumniCursor): string {
  return Buffer.from(JSON.stringify(cursor)).toString('base64url');
}

function decodeCursor(value: string): AlumniCursor {
  try {
    const parsed = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<AlumniCursor>;
    if (
      !Number.isInteger(parsed.graduationYear) ||
      typeof parsed.id !== 'string'
    ) {
      throw new Error('invalid cursor shape');
    }
    return { graduationYear: parsed.graduationYear as number, id: parsed.id };
  } catch {
    throw new BadRequestException('Invalid alumni cursor');
  }
}

export async function listAlumniPage(
  prisma: PrismaService,
  tenantId: string,
  query: AlumniListQuery = {},
) {
  const limit = query.limit ?? 50;
  const where: Prisma.alumniWhereInput = { tenant_id: tenantId };
  if (query.graduationYear) where.graduation_year = query.graduationYear;
  if (query.search) {
    where.OR = [
      { current_email: { contains: query.search, mode: 'insensitive' } },
    ];
  }
  if (query.after) {
    const cursor = decodeCursor(query.after);
    where.AND = [
      {
        OR: [
          { graduation_year: { lt: cursor.graduationYear } },
          { graduation_year: cursor.graduationYear, id: { lt: cursor.id } },
        ],
      },
    ];
  }

  const rows = await prisma.alumni.findMany({
    where,
    include: {
      students: { select: STUDENT_IDENTITY_SELECT },
      alumni_employment: { orderBy: ALUMNI_EMPLOYMENT_ORDER, take: 1 },
    },
    orderBy: [{ graduation_year: 'desc' }, { id: 'desc' }],
    take: limit + 1,
  });
  const hasMore = rows.length > limit;
  const data = rows.slice(0, limit);
  const last = data[data.length - 1];
  return {
    data,
    meta: {
      limit,
      hasMore,
      nextCursor:
        hasMore && last
          ? encodeCursor({ graduationYear: last.graduation_year, id: last.id })
          : null,
    },
  };
}
