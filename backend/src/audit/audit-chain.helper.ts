import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_GENESIS_HASH,
  auditChainScope,
  checkpointSigningPayload,
  computeAuditEventHash,
  type AuditCheckpointRef,
} from '../common/graph-security-audit-policy-helper';
import {
  auditFactHashInput,
  classifyUserAgent,
  minimizeIpAddress,
  type RawAuditFactRow,
} from '../common/graph-security-audit-redaction.helper';
import type {
  AuditCheckpointMirror,
  AuditCheckpointSigner,
} from './audit-checkpoint.port';

/**
 * FR-004 / FR-007 chain persistence. Sequence allocation is serialized per
 * chain scope by the `audit_chain_heads` row lock, so a gap or duplicate is a
 * detectable fault and unrelated tenants never wait on each other. Every
 * statement predicates the tenant explicitly (service_role bypasses RLS).
 */
type Tx = Prisma.TransactionClient;

export const AUDIT_SEAL_BATCH = 500;

export const AUDIT_FACT_SELECT = {
  id: true,
  tenant_id: true,
  school_id: true,
  user_id: true,
  action: true,
  resource_type: true,
  resource_id: true,
  status: true,
  fact_class: true,
  catalogue_operation_id: true,
  intent_id: true,
  outcome_version: true,
  correction_of: true,
  changes: true,
  ip_address: true,
  user_agent: true,
  ip_pseudonym: true,
  ua_class: true,
  created_at: true,
  chain_scope: true,
  sequence: true,
  prev_hash: true,
  event_hash: true,
} as const;

interface ChainHead {
  last_sequence: bigint | number;
  last_hash: string;
}

async function lockChainHead(tx: Tx, tenantId: string): Promise<ChainHead> {
  const scope = auditChainScope(tenantId);
  await tx.$executeRaw`
    INSERT INTO public.audit_chain_heads (chain_scope, tenant_id, last_sequence, last_hash)
    VALUES (${scope}, ${tenantId}::uuid, 0, ${AUDIT_GENESIS_HASH})
    ON CONFLICT (chain_scope) DO NOTHING`;
  const rows = await tx.$queryRaw<ChainHead[]>`
    SELECT last_sequence, last_hash FROM public.audit_chain_heads
     WHERE chain_scope = ${scope} AND tenant_id = ${tenantId}::uuid
     FOR UPDATE`;
  if (rows.length !== 1) throw new Error('audit chain head missing');
  return rows[0];
}

async function saveChainHead(
  tx: Tx,
  tenantId: string,
  sequence: number,
  hash: string,
) {
  await tx.audit_chain_heads.updateMany({
    where: { chain_scope: auditChainScope(tenantId), tenant_id: tenantId },
    data: {
      last_sequence: BigInt(sequence),
      last_hash: hash,
      updated_at: new Date(),
    },
  });
}

/** Chain columns for one fact; shared with the platform chain helper. */
export function chainFields(
  row: RawAuditFactRow,
  sequence: number,
  prevHash: string,
) {
  const input = auditFactHashInput(row, sequence);
  return {
    chain_scope: input.chain_scope,
    sequence,
    prev_hash: prevHash,
    event_hash: computeAuditEventHash(prevHash, input),
    ip_pseudonym: input.ip_pseudonym,
    ua_class: input.ua_class,
    sealed_at: new Date(),
  };
}

/**
 * Seals unsealed authoritative facts of one tenant in (created_at, id) order
 * (migration steps 2 and 3: backfill and ongoing seal). Client telemetry is
 * never selected (FR-011). Returns the number of facts sealed.
 */
export async function sealPendingAuditFacts(
  prisma: PrismaService,
  tenantId: string,
  origin: 'SEALED' | 'PRE_CHAIN' = 'SEALED',
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const head = await lockChainHead(tx, tenantId);
    const pending = await tx.audit_logs.findMany({
      where: {
        tenant_id: tenantId,
        sequence: null,
        fact_class: 'AUTHORITATIVE',
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: AUDIT_SEAL_BATCH,
      select: AUDIT_FACT_SELECT,
    });
    let sequence = Number(head.last_sequence);
    let prevHash = head.last_hash;
    for (const row of pending) {
      sequence += 1;
      const fields = chainFields(row as RawAuditFactRow, sequence, prevHash);
      await tx.audit_logs.updateMany({
        where: { id: row.id, tenant_id: tenantId, sequence: null },
        data: { ...fields, chain_origin: origin },
      });
      prevHash = fields.event_hash;
    }
    if (pending.length) await saveChainHead(tx, tenantId, sequence, prevHash);
    return pending.length;
  });
}

/**
 * Atomic chained append for writers inside their own mutation transaction
 * (BP-AUDIT-ATOMICITY-001 writers switch to this in rollout step 3).
 */
export async function appendChainedAuditFact(
  tx: Tx,
  data: Omit<RawAuditFactRow, 'id' | 'created_at'> & { tenant_id: string },
): Promise<{ id: string; sequence: number; event_hash: string }> {
  const head = await lockChainHead(tx, data.tenant_id);
  const sequence = Number(head.last_sequence) + 1;
  const created = await tx.audit_logs.create({
    data: {
      tenant_id: data.tenant_id,
      school_id: data.school_id,
      user_id: data.user_id,
      action: data.action,
      resource_type: data.resource_type,
      resource_id: data.resource_id,
      status: data.status,
      fact_class: 'AUTHORITATIVE',
      catalogue_operation_id: data.catalogue_operation_id,
      intent_id: data.intent_id,
      outcome_version: data.outcome_version,
      correction_of: data.correction_of,
      changes: (data.changes ?? {}) as Prisma.InputJsonValue,
      ip_pseudonym: minimizeIpAddress(data.ip_address),
      ua_class: classifyUserAgent(data.user_agent),
    },
    select: AUDIT_FACT_SELECT,
  });
  const fields = chainFields(
    created as RawAuditFactRow,
    sequence,
    head.last_hash,
  );
  await tx.audit_logs.updateMany({
    where: { id: created.id, tenant_id: data.tenant_id, sequence: null },
    data: { ...fields, chain_origin: 'APPEND' },
  });
  await saveChainHead(tx, data.tenant_id, sequence, fields.event_hash);
  return { id: created.id, sequence, event_hash: fields.event_hash };
}

/** One bounded, keyset page of a tenant chain in sequence order. */
export function readAuditChainPage(
  prisma: PrismaService | Tx,
  tenantId: string,
  fromSequence: number,
  throughSequence: number,
  take: number,
) {
  return prisma.audit_logs.findMany({
    where: {
      tenant_id: tenantId,
      chain_scope: auditChainScope(tenantId),
      sequence: { gte: fromSequence, lte: throughSequence },
    },
    orderBy: { sequence: 'asc' },
    take,
    select: AUDIT_FACT_SELECT,
  });
}

export async function readChainHead(prisma: PrismaService, tenantId: string) {
  const head = await prisma.audit_chain_heads.findFirst({
    where: { chain_scope: auditChainScope(tenantId), tenant_id: tenantId },
  });
  return head
    ? { lastSequence: Number(head.last_sequence), lastHash: head.last_hash }
    : { lastSequence: 0, lastHash: AUDIT_GENESIS_HASH };
}

export function toCheckpointRef(row: {
  id: string;
  chain_scope: string;
  through_sequence: bigint;
  head_hash: string;
  created_at: Date;
  signature: string;
}): AuditCheckpointRef {
  return {
    id: row.id,
    chain_scope: row.chain_scope,
    through_sequence: Number(row.through_sequence),
    head_hash: row.head_hash,
    created_at: row.created_at.toISOString(),
    signature: row.signature,
  };
}

export async function latestAuditCheckpoint(
  prisma: PrismaService,
  tenantId: string,
) {
  const row = await prisma.audit_chain_checkpoints.findFirst({
    where: { chain_scope: auditChainScope(tenantId), tenant_id: tenantId },
    orderBy: { through_sequence: 'desc' },
  });
  return row ? toCheckpointRef(row) : null;
}

/**
 * Signs the current head and mirrors it to the independent store BEFORE the
 * local row is written, so a local checkpoint always has an external twin.
 */
export async function writeAuditCheckpoint(
  prisma: PrismaService,
  signer: AuditCheckpointSigner,
  mirror: AuditCheckpointMirror,
  tenantId: string,
): Promise<AuditCheckpointRef | null> {
  const head = await readChainHead(prisma, tenantId);
  if (head.lastSequence === 0 || !signer.keyRef) return null;
  const body = {
    chain_scope: auditChainScope(tenantId),
    through_sequence: head.lastSequence,
    head_hash: head.lastHash,
    created_at: new Date().toISOString(),
  };
  const signature = signer.sign(checkpointSigningPayload(body));
  const mirrorRef = await mirror.put(
    body.chain_scope,
    body.through_sequence,
    JSON.stringify({ ...body, signature, key_ref: signer.keyRef }),
  );
  const where = {
    chain_scope: body.chain_scope,
    tenant_id: tenantId,
    through_sequence: BigInt(body.through_sequence),
  };
  try {
    const row = await prisma.audit_chain_checkpoints.create({
      data: {
        ...where,
        head_hash: body.head_hash,
        signature,
        key_ref: signer.keyRef,
        mirror_ref: mirrorRef,
        created_at: new Date(body.created_at),
      },
    });
    return toCheckpointRef(row);
  } catch (err) {
    // A concurrent writer already checkpointed this exact head: reuse it.
    if ((err as { code?: string }).code !== 'P2002') throw err;
    const row = await prisma.audit_chain_checkpoints.findFirst({ where });
    if (!row) throw err;
    return toCheckpointRef(row);
  }
}
