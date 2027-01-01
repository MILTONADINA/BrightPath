import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { assertMaterializationWithinLimit } from '../../common/materialization-limit.helper';
import {
  ActorOrganizationScope,
  requiredOrganizationRecordScopeWhere,
  resolveActorCapabilityOrganizationScope,
} from '../../common/organization-scope.helper';
import { ConductGateError } from './conduct-errors';
import {
  CustodyEvent,
  verifyCustodyChain,
} from './conduct-evidence-custody.policy';

export const EVIDENCE_REUSED_MESSAGE =
  'intent_id was already used for another request';
const EVIDENCE_NOT_FOUND_MESSAGE = 'Evidence not found';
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

const CHAIN_PAGE_SIZE = 100;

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
  const chain: CustodyEventRow[] = [];
  for (;;) {
    const page = await prisma.conduct_custody_events.findMany({
      where: { tenant_id: tenantId, evidence_item_id: evidenceId },
      orderBy: { seq: 'asc' },
      skip: chain.length,
      take: CHAIN_PAGE_SIZE,
    });
    assertMaterializationWithinLimit(
      chain.length,
      page.length,
      'conduct custody chain read',
    );
    chain.push(...page);
    if (page.length < CHAIN_PAGE_SIZE) return chain;
  }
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

/**
 * ADR-006 scope for one evidence operation. The caller's current authority is
 * read from the school-scoped role rows that authorize `roles`; a caller with
 * no such row is refused (403) before any evidence is looked up.
 */
export async function resolveEvidenceScope(
  prisma: PrismaService,
  tenantId: string,
  actorId: string,
  roles: readonly string[],
): Promise<ActorOrganizationScope> {
  return resolveActorCapabilityOrganizationScope(
    prisma,
    tenantId,
    actorId,
    roles,
  );
}

/**
 * Evidence item predicated on the tenant AND the caller's schools. An item in a
 * school the caller holds no authority for, a foreign-tenant item and an
 * unknown id all answer the identical 404.
 */
export async function loadScopedEvidenceItem(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  evidenceId: string,
) {
  const item = await prisma.conduct_evidence_items.findFirst({
    where: {
      id: evidenceId,
      tenant_id: tenantId,
      ...requiredOrganizationRecordScopeWhere(scope),
    },
    select: { id: true, organization_id: true, behavior_incident_id: true },
  });
  if (!item) throw new NotFoundException(EVIDENCE_NOT_FOUND_MESSAGE);
  return item;
}
