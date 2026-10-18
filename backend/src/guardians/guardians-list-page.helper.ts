import { PaginationQueryDto } from '../common/dto/pagination.dto';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { GuardianListScope } from './guardians-org-scope.helper';

export async function listGuardianPage(
  prisma: PrismaService,
  scope: GuardianListScope,
  query: PaginationQueryDto,
) {
  const limit = Math.min(Math.max(query.limit ?? 100, 1), 100);
  const [rows, total] = await Promise.all([
    prisma.guardians.findMany({
      ...scope,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
    }),
    prisma.guardians.count({ where: scope.where }),
  ]);
  return toCursorPage(rows, limit, total);
}
