import type { comm_dispatch_audiences, Prisma } from '@prisma/client';
import type { CommAudienceResponseDto } from './dto/comm-audience.dto';

/** A published row as the API shows it; a later publication ends `in_force`. */
export function audienceView(
  row: comm_dispatch_audiences,
  superseded: ReadonlySet<string>,
): CommAudienceResponseDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    series_id: row.series_id as string,
    version: row.version as number,
    draft_id: row.draft_id as string,
    sender_principal_id: row.sender_principal_id,
    published_by: row.published_by as string,
    publish_reason: row.publish_reason as string,
    conversation_id: row.conversation_id,
    purpose: row.purpose,
    locale: row.locale,
    supersedes_audience_id: row.supersedes_audience_id,
    created_at: row.created_at,
    in_force: !superseded.has(row.id),
  };
}

/** The ids among `rows` that a later publication of the same school supersedes. */
export async function supersededAudienceIds(
  db: Pick<Prisma.TransactionClient, 'comm_dispatch_audiences'>,
  scope: { tenant_id: string; organization_id: string },
  rows: { id: string }[],
): Promise<ReadonlySet<string>> {
  const successors = await db.comm_dispatch_audiences.findMany({
    where: {
      ...scope,
      supersedes_audience_id: { in: rows.map((r) => r.id) },
    },
    select: { supersedes_audience_id: true },
    take: rows.length,
  });
  return new Set(successors.map((s) => s.supersedes_audience_id as string));
}

export async function toAudienceResponse(
  db: Pick<Prisma.TransactionClient, 'comm_dispatch_audiences'>,
  row: comm_dispatch_audiences,
): Promise<CommAudienceResponseDto> {
  const superseded = await supersededAudienceIds(
    db,
    { tenant_id: row.tenant_id, organization_id: row.organization_id },
    [row],
  );
  return audienceView(row, superseded);
}
