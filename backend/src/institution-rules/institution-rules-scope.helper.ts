import { createHash } from 'node:crypto';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { PrismaService } from '../prisma/prisma.service';
import {
  requireLiveRuleDuty,
  type RuleDuty,
} from './institution-rule-duty.helper';

/**
 * Feature 62 FR-006/007/008 service primitives shared by the vocabulary,
 * regulator, certification and curriculum rule services: the guard-derived
 * leaf scope, the idempotency digest, ordered version append with conflict
 * detection, keyset pages and the in-transaction audit. Prisma runs as
 * service_role and bypasses RLS, so every query carries tenant_id AND the
 * leaf organization_id explicitly (FR-020).
 */

export const INSTITUTION_RULES_MIGRATION =
  '20261110124526_62_institution_model_records.sql';

export type Db = PrismaService | Prisma.TransactionClient;

export interface InstitutionRulesScope {
  tenantId: string;
  organizationIds: string[];
}

export interface InstitutionRulesRequest {
  user?: {
    sub?: string | null;
    tenant_id?: string | null;
    actorSub?: string;
    impersonationSessionId?: string;
  };
  headers?: Record<string, string | string[] | undefined>;
  body?: { organization_id?: unknown };
  organizationScope?: { tenantWide: false; organizationIds: string[] };
  institutionRulesScope?: InstitutionRulesScope;
}

export interface InstitutionRulesContext {
  tenantId: string;
  userId: string;
  organizationId: string;
}

/**
 * Tenant and actor come from the verified session; the leaf named by the
 * caller must be one the capability guard granted. Anything else is a
 * foreign id and answers 404 without saying whether it exists.
 */
export function rulesContextOf(
  req: InstitutionRulesRequest,
  organizationId: unknown,
): InstitutionRulesContext {
  const tenantId = requireTenantId(req.user?.tenant_id);
  const userId = requireActorId(req.user?.sub);
  const scope = req.institutionRulesScope;
  if (
    typeof organizationId !== 'string' ||
    !scope ||
    scope.tenantId !== tenantId ||
    !scope.organizationIds.includes(organizationId)
  ) {
    throw new NotFoundException('Not found');
  }
  return { tenantId, userId, organizationId };
}

/** Effectful mutations carry Idempotency-Key as well as the body intent_id. */
export function requireIdempotencyKey(req: InstitutionRulesRequest): string {
  const raw =
    req.headers?.['idempotency-key'] ?? req.headers?.['x-idempotency-key'];
  const key = Array.isArray(raw) ? raw[0] : raw;
  if (typeof key !== 'string' || key.trim() === '') {
    throw new BadRequestException('Idempotency-Key header is required');
  }
  return key;
}

/** Canonical JSON: object keys sorted at every depth, arrays kept in order. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) {
    return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  }
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, item]) => item !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries
      .map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`)
      .join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}

/** Stable digest of the semantic request an intent first carried. */
export function rulesIntentDigest(
  operation: string,
  payload: Record<string, unknown>,
): string {
  return createHash('sha256')
    .update(`${operation}\n${canonicalJson(payload)}`)
    .digest('hex');
}

export interface VersionRow {
  id: string;
  version_no: number;
  intent_digest: string;
}

export interface AppendVersionInput<T extends VersionRow> {
  ruleDuty?: RuleDuty;
  baseVersionNo: number;
  digest: string;
  findIntent: (db: Db) => Promise<T | null>;
  findLatest: (db: Db) => Promise<{ id: string; version_no: number } | null>;
  create: (
    tx: Prisma.TransactionClient,
    versionNo: number,
    supersedesId: string | null,
  ) => Promise<T>;
  audit: { action: string; resourceType: string };
}

export interface AppendVersionResult<T> {
  row: T;
  replayed: boolean;
}

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError &&
  error.code === 'P2002';

export function versionConflict(currentVersionNo: number | null): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_VERSION_CONFLICT,
    'The base version is no longer the latest version',
    { current_version_no: currentVersionNo },
  );
}

function intentConflict(): never {
  throw new DomainException(
    ErrorCode.INSTITUTION_RULE_INTENT_CONFLICT,
    'This intent was already used for a different request',
  );
}

/**
 * Append the next ordered, immutable version. The same intent with the same
 * digest replays the stored row; a different digest is a conflict. A stale
 * base version, or losing a concurrent race on the version unique key, is a
 * version conflict: one writer wins, the other never overwrites (409).
 */
export async function appendVersion<T extends VersionRow>(
  prisma: PrismaService,
  ctx: InstitutionRulesContext,
  input: AppendVersionInput<T>,
): Promise<AppendVersionResult<T>> {
  const duty = input.ruleDuty;
  const replay = async (row: T) => {
    if (duty)
      await prisma.$transaction((tx) => requireLiveRuleDuty(tx, ctx, duty));
    if (row.intent_digest !== input.digest) intentConflict();
    return { row, replayed: true };
  };
  const prior = await input.findIntent(prisma);
  if (prior) return replay(prior);
  try {
    const row = await prisma.$transaction(async (tx) => {
      if (duty) await requireLiveRuleDuty(tx, ctx, duty);
      const latest = await input.findLatest(tx);
      const current = latest?.version_no ?? 0;
      if (current !== input.baseVersionNo) versionConflict(current);
      const created = await input.create(
        tx,
        input.baseVersionNo + 1,
        latest?.id ?? null,
      );
      await auditInstitutionRule(
        tx,
        ctx,
        input.audit.action,
        input.audit.resourceType,
        created.id,
        { version_no: created.version_no, supersedes_id: latest?.id ?? null },
      );
      return created;
    });
    return { row, replayed: false };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    const raced = await input.findIntent(prisma);
    if (raced) return replay(raced);
    const latest = await input.findLatest(prisma);
    return versionConflict(latest?.version_no ?? null);
  }
}

/** Audit row written in the SAME transaction as the version it records. */
export async function auditInstitutionRule(
  tx: Prisma.TransactionClient,
  ctx: InstitutionRulesContext,
  action: string,
  resourceType: string,
  resourceId: string,
  changes: Record<string, unknown>,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: ctx.tenantId,
      user_id: ctx.userId,
      school_id: ctx.organizationId,
      action,
      resource_type: resourceType,
      resource_id: resourceId,
      changes: changes as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}

export const RULES_PAGE_DEFAULT = 25;
export const RULES_PAGE_MAX = 100;

export interface KeysetPage<T> {
  items: T[];
  next_cursor: string | null;
}

/** Bounded page size: default 25, never above 100. */
export function boundedLimit(limit: number | undefined): number {
  if (!limit || !Number.isInteger(limit) || limit < 1)
    return RULES_PAGE_DEFAULT;
  return Math.min(limit, RULES_PAGE_MAX);
}

/** Rows were read with take = limit + 1; the extra row only signals more. */
export function keysetPage<T>(
  rows: T[],
  limit: number,
  cursorOf: (row: T) => string,
): KeysetPage<T> {
  const items = rows.slice(0, limit);
  const more = rows.length > limit && items.length > 0;
  return {
    items,
    next_cursor: more ? cursorOf(items[items.length - 1]) : null,
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** An id cursor for leaf-wide selector lists: a UUID or nothing. */
export function idCursor(cursor: string | undefined): string | undefined {
  if (cursor === undefined) return undefined;
  if (!UUID.test(cursor)) {
    throw new BadRequestException('cursor must be an id from next_cursor');
  }
  return cursor;
}

/** A version-number cursor: positive integer or nothing. */
export function versionCursor(cursor: string | undefined): number | undefined {
  if (cursor === undefined) return undefined;
  const value = Number(cursor);
  if (!Number.isInteger(value) || value < 1) {
    throw new BadRequestException('cursor must be a positive version number');
  }
  return value;
}
