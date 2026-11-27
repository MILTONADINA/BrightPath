import {
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type {
  FinanceQuarantinePageDto,
  FinanceQuarantinePageQueryDto,
  FinanceQuarantineRowDto,
} from './dto/finance-quarantine-page.dto';
import { requireAppliedSchema } from '../common/pending-schema.helper';

const FINANCE_QUARANTINE_MIGRATION =
  '20260826090000_finance_relation_coherence_materializations.sql';

type Cursor = { afterId: string; cutoffId: string; generation: string };
type RecordValue = Record<string, unknown>;

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const STORED_MONEY = /^-?(?:0|[1-9]\d{0,12})\.\d{2}$/;
const RFC3339 =
  /^\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/;
const INVALID_CURSOR = 'Invalid finance quarantine pagination cursor';
const PAGE_KEYS = [
  'cutoff_id',
  'generation',
  'has_more',
  'next_after_id',
  'rows',
  'total',
];
const ROW_KEYS = [
  'amount',
  'currency',
  'id',
  'needs_review',
  'organization_id',
  'original_invoice_id',
  'payment_method',
  'payment_reference',
  'quarantined_at',
  'review_reason',
  'status',
  'student_id',
  'tenant_id',
];

function hasExactKeys(value: RecordValue, expected: string[]): boolean {
  return JSON.stringify(Object.keys(value).sort()) === JSON.stringify(expected);
}

function object(value: unknown): RecordValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an invalid object',
    );
  }
  return value as RecordValue;
}

function uuid(value: unknown, nullable = false): string | null {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || !UUID.test(value)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an invalid identity',
    );
  }
  return value;
}

function boundedString(
  value: unknown,
  max: number,
  nullable = false,
): string | null {
  if (nullable && value === null) return null;
  if (typeof value !== 'string' || value.length === 0 || value.length > max) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned invalid text',
    );
  }
  return value;
}

function decodeCursor(value?: string): Cursor | null {
  if (value === undefined) return null;
  if (value.length > 4096) throw new BadRequestException(INVALID_CURSOR);
  try {
    const decoded = Buffer.from(value, 'base64url');
    if (decoded.toString('base64url') !== value) {
      throw new Error(INVALID_CURSOR);
    }
    const parsed = JSON.parse(decoded.toString('utf8')) as RecordValue;
    const keys = Object.keys(parsed).sort();
    if (
      JSON.stringify(keys) !==
        JSON.stringify([
          'after_id',
          'cutoff_id',
          'generation',
          'kind',
          'version',
        ]) ||
      parsed.version !== 1 ||
      parsed.kind !== 'finance-quarantine' ||
      typeof parsed.after_id !== 'string' ||
      !UUID.test(parsed.after_id) ||
      typeof parsed.cutoff_id !== 'string' ||
      !UUID.test(parsed.cutoff_id) ||
      typeof parsed.generation !== 'string' ||
      !/^(?:0|[1-9]\d*)$/.test(parsed.generation)
    ) {
      throw new Error(INVALID_CURSOR);
    }
    const cursor = {
      afterId: parsed.after_id,
      cutoffId: parsed.cutoff_id,
      generation: parsed.generation,
    };
    if (encodeCursor(cursor) !== value) throw new Error(INVALID_CURSOR);
    return cursor;
  } catch {
    throw new BadRequestException(INVALID_CURSOR);
  }
}

function encodeCursor(cursor: Cursor): string {
  return Buffer.from(
    JSON.stringify({
      version: 1,
      kind: 'finance-quarantine',
      after_id: cursor.afterId,
      cutoff_id: cursor.cutoffId,
      generation: cursor.generation,
    }),
  ).toString('base64url');
}

function decodeRow(value: unknown, tenantId: string): FinanceQuarantineRowDto {
  const row = object(value);
  if (!hasExactKeys(row, ROW_KEYS)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an inexact row',
    );
  }
  const id = uuid(row.id)!;
  const rowTenant = uuid(row.tenant_id)!;
  if (rowTenant !== tenantId || row.status !== 'completed') {
    throw new InternalServerErrorException(
      'Finance quarantine materialization crossed its tenant or state cohort',
    );
  }
  if (row.needs_review !== true) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization omitted its review marker',
    );
  }
  const amount = boundedString(row.amount, 32)!;
  if (!STORED_MONEY.test(amount)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned invalid money',
    );
  }
  const currency = boundedString(row.currency, 16, true);
  const reviewReason = boundedString(row.review_reason, 500)!;
  const quarantinedAt = boundedString(row.quarantined_at, 64)!;
  if (
    !RFC3339.test(quarantinedAt) ||
    Number.isNaN(new Date(quarantinedAt).getTime())
  ) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an invalid timestamp',
    );
  }
  return {
    id,
    tenant_id: rowTenant,
    student_id: uuid(row.student_id, true),
    organization_id: uuid(row.organization_id, true),
    amount,
    currency,
    payment_method: boundedString(row.payment_method, 100)!,
    payment_reference: boundedString(row.payment_reference, 255, true),
    status: 'completed',
    needs_review: true,
    review_reason: reviewReason,
    original_invoice_id: uuid(row.original_invoice_id, true),
    quarantined_at: quarantinedAt,
  };
}

function generationConflict(error: unknown): boolean {
  const candidate = error as {
    code?: unknown;
    meta?: { code?: unknown; message?: unknown };
    message?: unknown;
  };
  const message =
    typeof candidate.meta?.message === 'string'
      ? candidate.meta.message
      : typeof candidate.message === 'string'
        ? candidate.message
        : '';
  return (
    candidate.code === '40001' ||
    candidate.meta?.code === '40001' ||
    message.includes('finance quarantine generation changed')
  );
}

export async function loadFinanceQuarantinePage(
  prisma: PrismaService,
  tenantId: string,
  query: FinanceQuarantinePageQueryDto,
): Promise<FinanceQuarantinePageDto> {
  const limit = query.limit ?? 25;
  const cursor = decodeCursor(query.after);
  let result: Array<{ page: unknown }>;
  try {
    result = await requireAppliedSchema(
      'Captured-cash quarantine operations page',
      FINANCE_QUARANTINE_MIGRATION,
      () =>
        prisma.$queryRaw<Array<{ page: unknown }>>(Prisma.sql`
          SELECT public.materialize_finance_quarantine_page(
            ${tenantId}::uuid,
            ${cursor?.afterId ?? null}::uuid,
            ${cursor?.cutoffId ?? null}::uuid,
            ${cursor?.generation ?? null}::text,
            ${limit}::integer
          ) AS page
        `),
    );
  } catch (error) {
    if (generationConflict(error)) {
      throw new ConflictException(
        'The finance quarantine changed while its pages were being read; restart from the first page',
      );
    }
    throw error;
  }
  const page = object(result[0]?.page);
  if (!hasExactKeys(page, PAGE_KEYS) || !Array.isArray(page.rows)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned invalid rows',
    );
  }
  const generation = boundedString(page.generation, 64)!;
  if (!/^(?:0|[1-9]\d*)$/.test(generation)) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an invalid generation',
    );
  }
  const total = page.total;
  const hasMore = page.has_more;
  if (
    typeof total !== 'number' ||
    !Number.isSafeInteger(total) ||
    total < page.rows.length ||
    typeof hasMore !== 'boolean' ||
    page.rows.length > limit
  ) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned invalid pagination',
    );
  }
  const cutoffId = uuid(page.cutoff_id, true);
  const nextAfterId = uuid(page.next_after_id, true);
  const rows = page.rows.map((row) => decodeRow(row, tenantId));
  const ids = rows.map((row) => row.id);
  const ordered = ids.every(
    (id, index) => index === 0 || ids[index - 1].localeCompare(id) < 0,
  );
  if (
    (rows.length > 0 && (!cutoffId || !nextAfterId)) ||
    (rows.length === 0 && (nextAfterId !== null || hasMore)) ||
    (nextAfterId !== null && nextAfterId !== ids.at(-1)) ||
    (cutoffId !== null && ids.some((id) => id.localeCompare(cutoffId) > 0)) ||
    !ordered ||
    (cursor !== null &&
      (cutoffId !== cursor.cutoffId || generation !== cursor.generation)) ||
    (cursor !== null &&
      ids.some((id) => id.localeCompare(cursor.afterId) <= 0)) ||
    (total > 0 && cutoffId === null)
  ) {
    throw new InternalServerErrorException(
      'Finance quarantine materialization returned an inconsistent continuation tuple',
    );
  }
  return {
    data: rows,
    meta: {
      total,
      limit,
      hasMore,
      nextCursor:
        hasMore && cutoffId && nextAfterId
          ? encodeCursor({ afterId: nextAfterId, cutoffId, generation })
          : null,
      generation,
    },
  };
}
