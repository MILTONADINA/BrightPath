import type { PrismaService } from '../prisma/prisma.service';
import type { TertiaryPageQueryDto } from './dto/tertiary-base.dto';
import { keysetPage } from './tertiary-page.helper';
import { scopeWhere, type TertiaryCtx } from './tertiary-scope.helper';

/** Drafts of one school; `publishable` only marks what the server would take. */
export async function listDrafts(
  prisma: PrismaService,
  ctx: TertiaryCtx,
  subject: string,
  query: TertiaryPageQueryDto,
) {
  const scope = { ...scopeWhere(ctx), subject };
  const page = await keysetPage(
    (p) =>
      prisma.tertiary_publication_drafts.findMany({
        where: scope,
        ...p,
        take: p.take,
      }),
    query.limit,
    query.after,
  );
  const data = await Promise.all(
    page.data.map(async (row) => {
      const [newest, published] = await Promise.all([
        prisma.tertiary_publication_drafts.findFirst({
          where: { ...scope, subject_key: row.subject_key },
          orderBy: { version_no: 'desc' },
          select: { id: true },
        }),
        prisma.tertiary_publication_acts.findFirst({
          where: { ...scopeWhere(ctx), act: 'publish', draft_id: row.id },
          select: { id: true },
        }),
      ]);
      return {
        id: row.id,
        subject_key: row.subject_key,
        version: row.version_no,
        content: row.content as Record<string, unknown>,
        created_at: row.created_at.toISOString(),
        publishable:
          newest?.id === row.id && !published && row.author_id !== ctx.actorId,
      };
    }),
  );
  return { data, next_cursor: page.next_cursor };
}
