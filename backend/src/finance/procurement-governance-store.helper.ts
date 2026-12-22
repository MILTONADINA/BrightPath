import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { CreatedAtCursor } from '../common/keyset-pagination.helper';
import { organizationIdScopeSql } from './finance-organization-scope.helper';
import type {
  ProcurementDraft,
  ProcurementKind,
  ProcurementVersion,
} from './procurement-governance-contract.helper';

/** Every statement predicates tenant and the school or the caller's scope. */
export type ProcurementDb = Pick<Prisma.TransactionClient, '$queryRaw'>;

const DRAFT_COLUMNS = Prisma.sql`id, organization_id, kind, record_id,
  event_kind, content, currency, total_amount::text AS total_amount,
  created_by, created_at`;
const VERSION_COLUMNS = Prisma.sql`${DRAFT_COLUMNS}, version, draft_id,
  supersedes_id, effective_from, drafted_by`;

/** Serializes numbering, replay and approval on the live school row. */
export async function lockProcurementSchool(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.organizations
    WHERE tenant_id = ${tenantId}::uuid AND id = ${organizationId}::uuid
      AND type = 'school' AND is_active AND archived_at IS NULL FOR UPDATE`;
  if (!rows.length) throw new NotFoundException('School not found');
}

export async function findDraft(
  db: ProcurementDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  draftId: string,
): Promise<ProcurementDraft> {
  const rows = await db.$queryRaw<ProcurementDraft[]>(Prisma.sql`
    SELECT ${DRAFT_COLUMNS} FROM public.finance_procurement_drafts
    WHERE tenant_id = ${tenantId}::uuid AND id = ${draftId}::uuid
      ${organizationIdScopeSql(Prisma.sql`organization_id`, scope)}`);
  if (!rows[0]) throw new NotFoundException('Draft not found');
  return rows[0];
}

export async function findDraftIntent(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
  userId: string,
  intentId: string,
) {
  const rows = await db.$queryRaw<
    (ProcurementDraft & { request_digest: string })[]
  >(Prisma.sql`
    SELECT ${DRAFT_COLUMNS}, request_digest
    FROM public.finance_procurement_drafts
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND created_by = ${userId}::uuid AND intent_id = ${intentId}::uuid`);
  return rows[0];
}

export async function findVersionIntent(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
  userId: string,
  intentId: string,
) {
  const rows = await db.$queryRaw<
    (ProcurementVersion & { request_digest: string })[]
  >(Prisma.sql`
    SELECT ${VERSION_COLUMNS}, request_digest
    FROM public.finance_procurement_versions
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND created_by = ${userId}::uuid AND intent_id = ${intentId}::uuid`);
  return rows[0];
}

/** Latest version of one record; `at` limits it to the version in force. */
export async function latestVersion(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
  kind: ProcurementKind,
  recordId: string,
  at?: Date,
): Promise<ProcurementVersion | null> {
  const rows = await db.$queryRaw<ProcurementVersion[]>(Prisma.sql`
    SELECT ${VERSION_COLUMNS} FROM public.finance_procurement_versions
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND kind = ${kind} AND record_id = ${recordId}::uuid
      ${at ? Prisma.sql`AND effective_from <= ${at}` : Prisma.empty}
    ORDER BY version DESC LIMIT 1`);
  return rows[0] ?? null;
}

/** A supplier this school may order from at `at`: governed, or held before. */
export async function supplierInForce(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
  supplierId: string,
  at: Date,
): Promise<boolean> {
  const governed = await latestVersion(
    db,
    tenantId,
    organizationId,
    'SUPPLIER',
    supplierId,
    at,
  );
  if (governed) return governed.event_kind === 'PUBLISH';
  const held = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.suppliers
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND id = ${supplierId}::uuid AND is_active IS NOT FALSE`;
  return held.length > 0;
}

/** The legacy unique key is per tenant, so both stores are checked per tenant. */
export async function orderNumberTaken(
  db: ProcurementDb,
  tenantId: string,
  poNumber: string,
  recordId: string,
): Promise<boolean> {
  const rows = await db.$queryRaw<{ taken: number }[]>`
    SELECT 1 AS taken FROM public.purchase_orders
    WHERE tenant_id = ${tenantId}::uuid AND po_number = ${poNumber}
    UNION ALL
    SELECT 1 AS taken FROM public.finance_procurement_versions
    WHERE tenant_id = ${tenantId}::uuid AND kind = 'PURCHASE_ORDER'
      AND po_number = ${poNumber} AND record_id <> ${recordId}::uuid
    LIMIT 1`;
  return rows.length > 0;
}

export async function draftPublished(
  db: ProcurementDb,
  tenantId: string,
  organizationId: string,
  draftId: string,
): Promise<boolean> {
  const rows = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM public.finance_procurement_versions
    WHERE tenant_id = ${tenantId}::uuid
      AND organization_id = ${organizationId}::uuid
      AND draft_id = ${draftId}::uuid`;
  return rows.length > 0;
}

export async function insertDraft(
  db: ProcurementDb,
  row: {
    tenantId: string;
    organizationId: string;
    kind: ProcurementKind;
    recordId: string;
    eventKind: string;
    content: Prisma.JsonObject;
    currency: string | null;
    userId: string;
    intentId: string;
    digest: string;
  },
): Promise<ProcurementDraft> {
  // total_amount is deliberately absent: the insert trigger computes it.
  const rows = await db.$queryRaw<ProcurementDraft[]>(Prisma.sql`
    INSERT INTO public.finance_procurement_drafts
      (tenant_id,organization_id,kind,record_id,event_kind,content,currency,
       created_by,intent_id,request_digest)
    VALUES (${row.tenantId}::uuid,${row.organizationId}::uuid,${row.kind},
      ${row.recordId}::uuid,${row.eventKind},
      ${JSON.stringify(row.content)}::jsonb,${row.currency},
      ${row.userId}::uuid,${row.intentId}::uuid,${row.digest})
    RETURNING ${DRAFT_COLUMNS}`);
  return rows[0];
}

export async function insertVersion(
  db: ProcurementDb,
  row: {
    tenantId: string;
    organizationId: string;
    draftId: string;
    version: number;
    supersedesId: string | null;
    effectiveFrom: Date;
    userId: string;
    reason: string;
    intentId: string;
    digest: string;
  },
): Promise<ProcurementVersion> {
  // Drafted columns are copied from the draft by the insert trigger.
  const rows = await db.$queryRaw<ProcurementVersion[]>(Prisma.sql`
    INSERT INTO public.finance_procurement_versions
      (tenant_id,organization_id,draft_id,version,supersedes_id,
       effective_from,created_by,reason,intent_id,request_digest)
    VALUES (${row.tenantId}::uuid,${row.organizationId}::uuid,
      ${row.draftId}::uuid,${row.version},${row.supersedesId}::uuid,
      ${row.effectiveFrom},${row.userId}::uuid,${row.reason},
      ${row.intentId}::uuid,${row.digest})
    RETURNING ${VERSION_COLUMNS}`);
  return rows[0];
}

/** The boundary timestamp is resolved in the database, at full precision. */
function afterCursor(tenantId: string, cursor: CreatedAtCursor): Prisma.Sql {
  const row = Prisma.sql`(SELECT c.created_at, c.id
    FROM public.finance_procurement_drafts c
    WHERE c.tenant_id = ${tenantId}::uuid AND c.id = ${cursor.id}::uuid)`;
  return cursor.inclusive
    ? Prisma.sql`AND (d.created_at, d.id) <= ${row}`
    : Prisma.sql`AND (d.created_at, d.id) < ${row}`;
}

/** Drafts awaiting publication, newest first, inside the caller's schools. */
export async function pendingDrafts(
  db: ProcurementDb,
  tenantId: string,
  scope: ActorOrganizationScope,
  take: number,
  cursor: CreatedAtCursor | null,
) {
  const pending = Prisma.sql`FROM public.finance_procurement_drafts d
    WHERE d.tenant_id = ${tenantId}::uuid
      ${organizationIdScopeSql(Prisma.sql`d.organization_id`, scope)}
      AND NOT EXISTS (SELECT 1 FROM public.finance_procurement_versions v
        WHERE v.tenant_id = ${tenantId}::uuid AND v.draft_id = d.id)`;
  const [total, rows] = await Promise.all([
    db.$queryRaw<{ total: number }[]>(
      Prisma.sql`SELECT COUNT(*)::int AS total ${pending}`,
    ),
    db.$queryRaw<ProcurementDraft[]>(Prisma.sql`
      SELECT ${DRAFT_COLUMNS} ${pending}
      ${cursor ? afterCursor(tenantId, cursor) : Prisma.empty}
      ORDER BY d.created_at DESC, d.id DESC
      LIMIT ${take}`),
  ]);
  return { total: total[0]?.total ?? 0, rows };
}
