/** Commands, views and the request digest of governed records (feature 55). */
import { createHash } from 'crypto';
import { Prisma } from '@prisma/client';
import type { DraftRow, GovernedScope } from './governed.stores';

export interface GovernedView {
  id: string;
  recordKey: string;
  version: number;
  content: Prisma.JsonValue;
  draftedBy: string;
  draftedAt: string;
  publishedBy: string | null;
  publishedAt: string | null;
}

export interface GovernedPage {
  items: GovernedView[];
  nextCursor: string | null;
  pagination: 'LIVE_KEYSET';
}

export interface DraftCommand {
  scope: GovernedScope;
  family: string;
  recordKey: string;
  content: Prisma.InputJsonValue;
  actorId: string;
  intentId: string;
}

export interface PublishCommand {
  scope: GovernedScope;
  family: string;
  draftId: string;
  actorId: string;
  intentId: string;
}

/** Writes the table an existing reader uses, inside the publishing transaction. */
export type Projection = (
  tx: Prisma.TransactionClient,
  draft: DraftRow,
) => Promise<void>;

/** Key-sorted JSON, so the same request always has the same digest. */
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}

export const requestDigest = (value: unknown) =>
  createHash('sha256').update(canonical(value)).digest('hex');

export function governedView(row: DraftRow): GovernedView {
  return {
    id: row.id,
    recordKey: row.record_key,
    version: row.version,
    content: row.content,
    draftedBy: row.drafted_by,
    draftedAt: row.drafted_at.toISOString(),
    publishedBy: row.publication?.published_by ?? null,
    publishedAt: row.publication?.published_at.toISOString() ?? null,
  };
}
