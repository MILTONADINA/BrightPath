import { Prisma } from '@prisma/client';
import { DomainException, ErrorCode } from '../common/errors';
import { PrismaService } from '../prisma/prisma.service';
import {
  type AssetLeafContext,
  decimalString,
  isoDate,
  keysetAfterTime,
  keysetPage,
  pageSize,
} from './asset-stock-model.helper';
import { AssetEvidencePageQueryDto } from './dto/asset-evidence.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient | PrismaService;

/**
 * FR-004/FR-005 (BP-BLUEPRINT-0751-001): acquisition records.
 *
 * An asset is read only inside the caller's tenant AND one of the school leaves
 * where the caller holds the capability (Prisma is service_role, RLS bypassed).
 * Unknown, other-tenant and other-school assets all answer
 * ASSET.REGISTER.NOT_FOUND (404, never 403, so existence never leaks).
 */
export async function findLeafAsset(db: Db, ctx: AssetLeafContext, id: string) {
  const asset = await db.assets.findFirst({
    where: {
      id,
      tenant_id: ctx.tenantId,
      organization_id: { in: ctx.leafIds },
    },
    select: {
      id: true,
      organization_id: true,
      asset_category_id: true,
      condition: true,
      location: true,
    },
  });
  if (!asset) {
    throw new DomainException(
      ErrorCode.ASSET_REGISTER_NOT_FOUND,
      'Asset not found.',
    );
  }
  return asset;
}

interface AcquisitionRow {
  id: string;
  asset_id: string;
  organization_id: string;
  acquisition_ref: string | null;
  acquired_on: Date | null;
  supplier: string | null;
  purchase_amount: Prisma.Decimal | null;
  currency: string | null;
  warranty_expiry: Date | null;
  evidence_file_id: string | null;
  source: string;
  created_by: string | null;
  created_at: Date;
}

/**
 * The client view. Evidence is only ever `{ file_id }` (a private file under
 * the file lifecycle); no URL, signed or public, is built or returned here.
 * Money is the exact decimal string with its own currency; a null currency is
 * "unknown" and is never defaulted.
 */
export function toAcquisitionView(row: AcquisitionRow) {
  return {
    id: row.id,
    asset_id: row.asset_id,
    organization_id: row.organization_id,
    acquisition_ref: row.acquisition_ref,
    acquired_on: isoDate(row.acquired_on),
    supplier: row.supplier,
    purchase: {
      amount: decimalString(row.purchase_amount),
      currency: row.currency,
    },
    warranty_expiry: isoDate(row.warranty_expiry),
    evidence: row.evidence_file_id ? { file_id: row.evidence_file_id } : null,
    source: row.source,
    created_by: row.created_by,
    created_at: row.created_at.toISOString(),
  };
}

/** GET /assets/:id/acquisitions: keyset page (default 25, at most 100). */
export async function readAcquisitions(
  db: Db,
  ctx: AssetLeafContext,
  assetId: string,
  query: AssetEvidencePageQueryDto,
) {
  const asset = await findLeafAsset(db, ctx, assetId);
  const size = pageSize(query.limit);
  const rows = await db.asset_acquisitions.findMany({
    where: {
      tenant_id: ctx.tenantId,
      asset_id: asset.id,
      ...keysetAfterTime('created_at', query.cursor),
    },
    orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
    take: size + 1,
  });
  const page = keysetPage(rows, size, (r) => r.created_at);
  return {
    asset_id: asset.id,
    items: page.items.map(toAcquisitionView),
    next_cursor: page.next_cursor,
  };
}

export interface RegistrationAcquisitionInput {
  tenantId: string;
  organizationId: string;
  assetId: string;
  actorId: string;
  purchaseDate?: Date | string | null;
  purchasePrice?: Prisma.Decimal | string | number | null;
  purchaseCurrency?: string | null;
  supplier?: string | null;
  warrantyExpiry?: Date | string | null;
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * FR-004: registering an asset writes its acquisition record in the same
 * transaction, from the registered purchase money (exact, never converted).
 * The CreateAssetDto already refuses a price without its ISO-4217 currency.
 * Evidence stays null until the private file lifecycle ships (OWNER-FILE-001).
 */
export async function recordRegistrationAcquisition(
  tx: Prisma.TransactionClient,
  input: RegistrationAcquisitionInput,
) {
  const amount =
    input.purchasePrice === null || input.purchasePrice === undefined
      ? null
      : new Prisma.Decimal(input.purchasePrice.toString());
  const acquisition = await tx.asset_acquisitions.create({
    data: {
      tenant_id: input.tenantId,
      organization_id: input.organizationId,
      asset_id: input.assetId,
      acquired_on: asDate(input.purchaseDate),
      supplier: input.supplier ?? null,
      purchase_amount: amount,
      currency: amount === null ? null : (input.purchaseCurrency ?? null),
      warranty_expiry: asDate(input.warrantyExpiry),
      evidence_file_id: null,
      source: 'REGISTRATION',
      created_by: input.actorId,
    },
  });
  await writeAuditWithFact(tx, {
    data: {
      tenant_id: input.tenantId,
      school_id: input.organizationId,
      user_id: input.actorId,
      action: 'CREATE',
      resource_type: 'Asset',
      resource_id: input.assetId,
      changes: {
        event: 'asset.acquisition.recorded',
        acquisition_id: acquisition.id,
        amount: decimalString(amount),
        currency: acquisition.currency,
      },
      status: 'success',
    },
  });
  return acquisition;
}
