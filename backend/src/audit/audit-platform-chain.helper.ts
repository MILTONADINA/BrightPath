import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AUDIT_GENESIS_HASH,
  AUDIT_PLATFORM_CHAIN_SCOPE,
  checkpointSigningPayload,
  redactAuditFactForExport,
  verifyAuditChain,
  type AuditCheckpointRef,
  type AuditVerification,
  type ChainedAuditFact,
  type RawAuditFactRow,
} from '../common/graph-security-audit-policy-helper';
import {
  AUDIT_SEAL_BATCH,
  chainFields,
  toCheckpointRef,
} from './audit-chain.helper';
import type {
  AuditCheckpointMirror,
  AuditCheckpointSigner,
} from './audit-checkpoint.port';

/**
 * FR-004 / FR-007 platform chain. Platform-operator actions are sealed in
 * `platform_audit_log` (no tenant_id). `audit_logs.tenant_id` stays NOT NULL
 * and tenant actions never land here. The chain head stays on
 * `audit_chain_heads` under `chain_scope = 'platform' AND tenant_id IS NULL`.
 * Hash inputs still carry tenant_id null so the tenant seal algorithm applies.
 */
/**
 * Principal allowed to append. Anything else, including a tenant user, is refused
 * before a write.
 */
export const PLATFORM_OPERATOR_PRINCIPAL = 'PLATFORM_OPERATOR';

export class PlatformAuditAppendOnlyError extends Error {
  constructor() {
    super('platform_audit_log: platform audit facts are append-only');
  }
}

export class PlatformAuditPrincipalError extends Error {
  constructor() {
    super('platform_audit_log: tenant principals cannot write');
  }
}
type Tx = Prisma.TransactionClient;
type Db = PrismaService | Tx;

const PLATFORM = AUDIT_PLATFORM_CHAIN_SCOPE;

export const AUDIT_PLATFORM_PAGE = 500;
/** Same NFR bound as the tenant verifier: 100,000 facts per call. */
export const AUDIT_PLATFORM_VERIFY_MAX_RANGE = 100_000;

interface PlatformFactRow extends RawAuditFactRow {
  chain_scope: string | null;
  sequence: number | null;
  prev_hash: string | null;
  event_hash: string | null;
}

const FACT_COLUMNS = Prisma.sql`
  id, school_id, user_id, action, resource_type, resource_id, status,
  fact_class, catalogue_operation_id, intent_id, outcome_version, correction_of,
  changes, ip_address::text AS ip_address, user_agent, ip_pseudonym, ua_class,
  created_at, chain_scope, sequence, prev_hash, event_hash`;

async function lockPlatformChainHead(tx: Tx) {
  await tx.$executeRaw`
    INSERT INTO public.audit_chain_heads (chain_scope, tenant_id, last_sequence, last_hash)
    VALUES (${PLATFORM}, NULL, 0, ${AUDIT_GENESIS_HASH})
    ON CONFLICT (chain_scope) DO NOTHING`;
  const rows = await tx.$queryRaw<
    { last_sequence: bigint | number; last_hash: string }[]
  >`
    SELECT last_sequence, last_hash FROM public.audit_chain_heads
     WHERE chain_scope = ${PLATFORM} AND tenant_id IS NULL
     FOR UPDATE`;
  if (rows.length !== 1) throw new Error('audit platform chain head missing');
  return rows[0];
}

/**
 * Seals unsealed authoritative platform facts in (created_at, id) order under
 * the platform head lock. Client telemetry is never selected (FR-011).
 */
export async function sealPendingPlatformAuditFacts(
  prisma: PrismaService,
  origin: 'SEALED' | 'PRE_CHAIN' = 'SEALED',
): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const probe = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM public.platform_audit_log
       WHERE sequence IS NULL AND fact_class = 'AUTHORITATIVE'
       LIMIT 1`;
    if (probe.length === 0) return 0;
    const head = await lockPlatformChainHead(tx);
    const pending = await tx.$queryRaw<PlatformFactRow[]>`
      SELECT ${FACT_COLUMNS} FROM public.platform_audit_log
       WHERE sequence IS NULL AND fact_class = 'AUTHORITATIVE'
       ORDER BY created_at ASC, id ASC
       LIMIT ${AUDIT_SEAL_BATCH}`;
    let sequence = Number(head.last_sequence);
    let prevHash = head.last_hash;
    for (const row of pending) {
      sequence += 1;
      const f = chainFields({ ...row, tenant_id: null }, sequence, prevHash);
      if (f.chain_scope !== PLATFORM)
        throw new Error('audit platform chain scope mismatch');
      await tx.$executeRaw`
        UPDATE public.platform_audit_log
           SET chain_scope = ${PLATFORM}, sequence = ${sequence}, prev_hash = ${f.prev_hash},
               event_hash = ${f.event_hash}, ip_pseudonym = ${f.ip_pseudonym},
               ua_class = ${f.ua_class}, sealed_at = ${f.sealed_at}, chain_origin = ${origin}
         WHERE id = ${row.id}::uuid AND sequence IS NULL`;
      prevHash = f.event_hash;
    }
    if (pending.length) {
      await tx.audit_chain_heads.updateMany({
        where: { chain_scope: PLATFORM, tenant_id: null },
        data: {
          last_sequence: BigInt(sequence),
          last_hash: prevHash,
          updated_at: new Date(),
        },
      });
    }
    return pending.length;
  });
}

export async function readPlatformChainHead(prisma: Db) {
  const head = await prisma.audit_chain_heads.findFirst({
    where: { chain_scope: PLATFORM, tenant_id: null },
  });
  return head
    ? { lastSequence: Number(head.last_sequence), lastHash: head.last_hash }
    : { lastSequence: 0, lastHash: AUDIT_GENESIS_HASH };
}

/** One bounded keyset page of the platform chain in sequence order. */
export function readPlatformChainPage(
  prisma: Db,
  fromSequence: number,
  throughSequence: number,
  take: number,
) {
  const limit = Math.max(1, Math.min(take, AUDIT_PLATFORM_PAGE));
  return prisma.$queryRaw<PlatformFactRow[]>`
    SELECT ${FACT_COLUMNS} FROM public.platform_audit_log
     WHERE chain_scope = ${PLATFORM}
       AND sequence >= ${fromSequence} AND sequence <= ${throughSequence}
     ORDER BY sequence ASC
     LIMIT ${limit}`;
}

export async function latestPlatformAuditCheckpoint(prisma: Db) {
  const row = await prisma.audit_chain_checkpoints.findFirst({
    where: { chain_scope: PLATFORM, tenant_id: null },
    orderBy: { through_sequence: 'desc' },
  });
  return row ? toCheckpointRef(row) : null;
}

/** Signs and mirrors the platform head before the local row (custody first). */
export async function writePlatformAuditCheckpoint(
  prisma: PrismaService,
  signer: AuditCheckpointSigner,
  mirror: AuditCheckpointMirror,
): Promise<AuditCheckpointRef | null> {
  const head = await readPlatformChainHead(prisma);
  if (head.lastSequence === 0 || !signer.keyRef) return null;
  const body = {
    chain_scope: PLATFORM,
    through_sequence: head.lastSequence,
    head_hash: head.lastHash,
    created_at: new Date().toISOString(),
  };
  const signature = signer.sign(checkpointSigningPayload(body));
  const mirrorRef = await mirror.put(
    PLATFORM,
    body.through_sequence,
    JSON.stringify({ ...body, signature, key_ref: signer.keyRef }),
  );
  const where = {
    chain_scope: PLATFORM,
    tenant_id: null,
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
    if ((err as { code?: string }).code !== 'P2002') throw err;
    const row = await prisma.audit_chain_checkpoints.findFirst({ where });
    if (!row) throw err;
    return toCheckpointRef(row);
  }
}

function toChained(row: PlatformFactRow): ChainedAuditFact {
  return redactAuditFactForExport({
    ...row,
    tenant_id: null,
    sequence: Number(row.sequence),
    prev_hash: row.prev_hash as string,
    event_hash: row.event_hash as string,
  });
}

export interface PlatformAuditAppendInput {
  principalType: string;
  userId: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  status: string;
  changes?: unknown;
  catalogueOperationId?: string | null;
  intentId?: string | null;
  outcomeVersion?: number | null;
  correctionOf?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
}

/** Append one sealed platform-operator fact. Tenant principals never write. */
export async function appendPlatformOperatorAuditFact(
  prisma: PrismaService,
  input: PlatformAuditAppendInput,
): Promise<{ id: string; sequence: number; event_hash: string }> {
  if (input.principalType !== PLATFORM_OPERATOR_PRINCIPAL) {
    throw new PlatformAuditPrincipalError();
  }
  return prisma.$transaction(async (tx) => {
    const head = await lockPlatformChainHead(tx);
    const sequence = Number(head.last_sequence) + 1;
    const created = await tx.platform_audit_log.create({
      data: {
        user_id: input.userId,
        principal_type: PLATFORM_OPERATOR_PRINCIPAL,
        action: input.action,
        resource_type: input.resourceType,
        resource_id: input.resourceId ?? null,
        // Platform scope has no school: never caller-supplied (op-rls; DB CHECK platform_audit_log_no_school).
        school_id: null,
        status: input.status,
        changes: (input.changes ?? {}) as Prisma.InputJsonValue,
        fact_class: 'AUTHORITATIVE',
        catalogue_operation_id: input.catalogueOperationId ?? null,
        intent_id: input.intentId ?? null,
        outcome_version: input.outcomeVersion ?? null,
        correction_of: input.correctionOf ?? null,
        ip_address: input.ipAddress ?? null,
        user_agent: input.userAgent ?? null,
      },
      select: {
        id: true,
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
      },
    });
    const fields = chainFields(
      { ...created, tenant_id: null } as RawAuditFactRow,
      sequence,
      head.last_hash,
    );
    await tx.$executeRaw`
      UPDATE public.platform_audit_log
         SET chain_scope = ${PLATFORM}, sequence = ${sequence}, prev_hash = ${fields.prev_hash},
             event_hash = ${fields.event_hash}, ip_pseudonym = ${fields.ip_pseudonym},
             ua_class = ${fields.ua_class}, sealed_at = ${fields.sealed_at}, chain_origin = 'APPEND'
       WHERE id = ${created.id}::uuid AND sequence IS NULL`;
    await tx.audit_chain_heads.updateMany({
      where: { chain_scope: PLATFORM, tenant_id: null },
      data: {
        last_sequence: BigInt(sequence),
        last_hash: fields.event_hash,
        updated_at: new Date(),
      },
    });
    return { id: created.id, sequence, event_hash: fields.event_hash };
  });
}

/** Service-layer refusal. The migration trigger is the database line. */
export function updatePlatformAuditFact(): never {
  throw new PlatformAuditAppendOnlyError();
}

/** Service-layer refusal. The migration trigger is the database line. */
export function deletePlatformAuditFact(): never {
  throw new PlatformAuditAppendOnlyError();
}

const BROKEN = (
  break_class: Extract<AuditVerification, { status: 'BROKEN' }>['break_class'],
  sequence: number | null,
): AuditVerification => ({
  status: 'BROKEN',
  break_class,
  sequence,
  index: null,
});

/**
 * FR-008 live verification of a bounded platform range against the
 * independently held (mirrored) checkpoint. Reports the first break and
 * never repairs. Memory is bounded to one page.
 */
export async function verifyPlatformLiveRange(
  prisma: PrismaService,
  signer: AuditCheckpointSigner,
  mirror: AuditCheckpointMirror,
  from: number,
  through: number,
): Promise<{
  result: AuditVerification;
  range: { from: number; through: number };
}> {
  const head = await readPlatformChainHead(prisma);
  const last = Math.min(
    through,
    head.lastSequence,
    from + AUDIT_PLATFORM_VERIFY_MAX_RANGE - 1,
  );
  const range = { from, through: Math.max(last, 0) };
  const verifySignature = (p: string, s: string) => signer.verify(p, s);
  const local = await latestPlatformAuditCheckpoint(prisma);
  if (local) {
    // A mirror outage throws (an operational failure, not a tamper finding),
    // exactly as the tenant verifier does; a missing or different copy breaks.
    const held = await mirror.get(PLATFORM, local.through_sequence);
    const parsed = held
      ? (JSON.parse(held) as Omit<AuditCheckpointRef, 'id'>)
      : null;
    if (
      !parsed ||
      parsed.head_hash !== local.head_hash ||
      parsed.signature !== local.signature ||
      !verifySignature(checkpointSigningPayload(local), local.signature)
    ) {
      return { result: BROKEN('CHECKPOINT_INVALID', null), range };
    }
    if (local.through_sequence > head.lastSequence) {
      return { result: BROKEN('ROLLBACK', head.lastSequence + 1), range };
    }
  }
  if (last < from) {
    return {
      result: { status: 'VERIFIED', fact_count: 0, head_hash: head.lastHash },
      range,
    };
  }
  let next = from;
  let expectedPrev: string | undefined =
    from === 1 ? AUDIT_GENESIS_HASH : undefined;
  let running = expectedPrev ?? '';
  let total = 0;
  while (next <= last) {
    const rows = await readPlatformChainPage(
      prisma,
      next,
      last,
      AUDIT_PLATFORM_PAGE,
    );
    if (rows.length === 0) break;
    const page = rows.map(toChained);
    const result = verifyAuditChain(page, {
      chainScope: PLATFORM,
      mode: 'LIVE',
      expectedFirstSequence: next,
      expectedFirstPrevHash: expectedPrev,
      verifySignature,
    });
    if (result.status === 'BROKEN') return { result, range };
    const atCheckpoint = local
      ? page.find((f) => f.sequence === local.through_sequence)
      : undefined;
    if (local && atCheckpoint && atCheckpoint.event_hash !== local.head_hash) {
      return { result: BROKEN('MUTATION', local.through_sequence), range };
    }
    total += page.length;
    running = result.head_hash;
    expectedPrev = result.head_hash;
    next = page[page.length - 1].sequence + 1;
  }
  if (next <= last) return { result: BROKEN('DELETION', next), range };
  if (last === head.lastSequence && running !== head.lastHash) {
    return { result: BROKEN('MANIFEST_MISMATCH', last), range };
  }
  return {
    result: { status: 'VERIFIED', fact_count: total, head_hash: running },
    range,
  };
}
