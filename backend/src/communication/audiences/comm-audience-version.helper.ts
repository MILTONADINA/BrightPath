import { ConflictException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { commError } from './comm-lifecycle-errors';

export const COMM_AUDIENCE_NOT_IN_FORCE = 'COMM_AUDIENCE_NOT_IN_FORCE';

export type AudienceClient = Pick<
  Prisma.TransactionClient,
  'comm_dispatch_audiences' | 'comm_audience_drafts'
>;

interface Scope {
  tenant_id: string;
  organization_id: string;
}

/**
 * The published version of this school and purpose that no later publication
 * supersedes; refuses anything else.
 */
export async function requireAudienceInForce(
  db: Pick<AudienceClient, 'comm_dispatch_audiences'>,
  scope: Scope,
  audienceId: string,
  purpose: string,
) {
  const audience = await db.comm_dispatch_audiences.findFirst({
    where: {
      id: audienceId,
      ...scope,
      purpose,
      published_by: { not: null },
    },
  });
  const successor = await db.comm_dispatch_audiences.findFirst({
    where: { ...scope, supersedes_audience_id: audienceId },
    select: { id: true },
  });
  if (!audience || !audience.series_id || successor) {
    throw new ConflictException(commError(COMM_AUDIENCE_NOT_IN_FORCE));
  }
  return { series_id: audience.series_id };
}

/** A new series starts at 1; a replacement takes the next number of its series. */
export async function nextAudienceVersion(
  db: AudienceClient,
  scope: Scope,
  draft: {
    intent_id: string;
    purpose: string;
    supersedes_audience_id?: string;
  },
): Promise<{ series_id: string; version: number }> {
  if (!draft.supersedes_audience_id) {
    return { series_id: draft.intent_id, version: 1 };
  }
  const { series_id } = await requireAudienceInForce(
    db,
    scope,
    draft.supersedes_audience_id,
    draft.purpose,
  );
  const latest = await db.comm_audience_drafts.findFirst({
    where: { ...scope, series_id },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  return { series_id, version: (latest?.version ?? 0) + 1 };
}
