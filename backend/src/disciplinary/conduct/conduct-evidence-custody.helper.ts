import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ConductGateError } from './conduct-errors';
import {
  CustodyEvent,
  verifyCustodyChain,
} from './conduct-evidence-custody.policy';

export const EVIDENCE_REUSED_MESSAGE =
  'intent_id was already used for another request';
export const EVIDENCE_NOT_FOUND_MESSAGE = 'Evidence not found';
export const MAX_CUSTODY_PAGE = 100;

export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

export interface CustodyEventRow {
  seq: number;
  kind: string;
  object_digest: string;
  custodian_id: string;
  chain_digest: string;
  intent_id: string;
  request_digest: string;
  created_at: Date;
}

export interface CustodyEventView {
  seq: number;
  kind: string;
  object_digest: string;
  custodian_id: string;
  created_at: string;
}

export function toCustodyView(row: CustodyEventRow): CustodyEventView {
  return {
    seq: row.seq,
    kind: row.kind,
    object_digest: row.object_digest,
    custodian_id: row.custodian_id,
    created_at: row.created_at.toISOString(),
  };
}

/** Full chain of one evidence item, oldest first. Verification needs every link. */
export async function loadChain(
  prisma: PrismaService,
  tenantId: string,
  evidenceId: string,
): Promise<CustodyEventRow[]> {
  return prisma.conduct_custody_events.findMany({
    where: { tenant_id: tenantId, evidence_item_id: evidenceId },
    orderBy: { seq: 'asc' },
  });
}

/** Policy view of stored rows; the chain digest is what verification recomputes. */
export function toPolicyChain(
  rows: readonly CustodyEventRow[],
): CustodyEvent[] {
  return rows.map((r) => ({
    seq: r.seq,
    kind: r.kind as CustodyEvent['kind'],
    objectDigest: r.object_digest,
    custodianId: r.custodian_id,
    chainDigest: r.chain_digest,
  }));
}

export function chainStatus(rows: readonly CustodyEventRow[]): {
  ok: boolean;
  brokenAt: number | null;
} {
  return verifyCustodyChain(toPolicyChain(rows));
}

/** Refuse a change to a chain that no longer verifies, before any write. */
export function assertChainIntact(rows: readonly CustodyEventRow[]): void {
  if (!chainStatus(rows).ok) {
    throw new ConductGateError('CUSTODY_BROKEN', 'The custody chain is broken');
  }
}

/** Tenant-predicated evidence item; a foreign or unknown id is not found. */
export async function loadEvidenceItem(
  prisma: PrismaService,
  tenantId: string,
  evidenceId: string,
) {
  const item = await prisma.conduct_evidence_items.findFirst({
    where: { id: evidenceId, tenant_id: tenantId },
    select: { id: true, organization_id: true },
  });
  if (!item) throw new NotFoundException(EVIDENCE_NOT_FOUND_MESSAGE);
  return item;
}
