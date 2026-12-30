/** The shapes every governed record store reads and writes (feature 55). */
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../../prisma/prisma.service';

export type GovernedDb = PrismaService | Prisma.TransactionClient;

export interface DraftRow {
  id: string;
  family: string;
  record_key: string;
  version: number;
  /** Assembled from the family's typed columns. */
  content: Prisma.JsonValue;
  drafted_by: string;
  drafted_at: Date;
  request_digest: string;
  publication: { published_by: string; published_at: Date } | null;
  /** The tenant a callback route belongs to, from its own column. */
  tenant_id?: string;
}

export interface NewDraft {
  family: string;
  record_key: string;
  version: number;
  content: Prisma.InputJsonValue;
  drafted_by: string;
  intent_id: string;
  request_digest: string;
}

export interface NewPublication {
  draft_id: string;
  drafted_by: string;
  published_by: string;
  published_at: Date;
  intent_id: string;
  request_digest: string;
}

export const PAGE = 500;

/** Publication filter: only what was published at or before `now`. */
export const inForceAt = (now: Date) => ({
  publication: { is: { published_at: { lte: now } } },
});
