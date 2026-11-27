import { ValidationPipe } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  readAcquisitions,
  toAcquisitionView,
} from './asset-acquisition.helper';
import { withoutDerivedAssetFields } from './assets-write.helper';
import { type AssetLeafContext } from './asset-stock-model.helper';
import {
  AssetEvidenceConditionEventDto,
  AssetEvidencePageQueryDto,
} from './dto/asset-evidence.dto';
import { CreateAssetDto, UpdateAssetDto } from './dto/assets.dto';

/**
 * FR-005 (BP-BLUEPRINT-0751-001): carrying value is never client-writable and
 * no public photo URL exists; evidence is a private file referenced by id under
 * the file lifecycle (OWNER-FILE-001), so every read exposes `{ file_id }` only.
 */

const TENANT = '10000000-0000-4000-8000-000000000001';
const SCHOOL_A = '70000000-0000-4000-8000-000000000001';
const SCHOOL_B = '70000000-0000-4000-8000-000000000002';
const ASSET = '80000000-0000-4000-8000-000000000001';
const FILE = '20000000-0000-4000-8000-000000000001';
const ctxA: AssetLeafContext = { tenantId: TENANT, leafIds: [SCHOOL_A] };

const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

function acquisitionRow(over: Record<string, unknown> = {}) {
  return {
    id: 'acq-1',
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    asset_id: ASSET,
    acquisition_ref: 'PO-2025-17',
    acquired_on: new Date('2025-01-15T00:00:00Z'),
    supplier: 'Acme',
    purchase_amount: new Prisma.Decimal('25000.5000'),
    currency: 'KES',
    warranty_expiry: new Date('2027-01-15T00:00:00Z'),
    evidence_file_id: FILE,
    source: 'REGISTRATION',
    created_by: '40000000-0000-4000-8000-000000000001',
    created_at: new Date('2026-11-12T08:00:00Z'),
    ...over,
  };
}

function db(rows: Record<string, unknown>[]) {
  const prisma: any = {
    assets: {
      findFirst: jest.fn(({ where }: any) =>
        Promise.resolve(
          where.id === ASSET &&
            where.tenant_id === TENANT &&
            where.organization_id.in.includes(SCHOOL_A)
            ? { id: ASSET, organization_id: SCHOOL_A }
            : null,
        ),
      ),
    },
    asset_acquisitions: { findMany: jest.fn().mockResolvedValue(rows) },
  };
  return prisma as PrismaService;
}

const URLISH = /https?:|url|signed|token/i;

describe('FR-005 BP-BLUEPRINT-0751-001: evidence is a private file id, never a URL', () => {
  it('exposes evidence only as { file_id } and no URL anywhere in the view', () => {
    const view = toAcquisitionView(acquisitionRow());
    expect(view.evidence).toEqual({ file_id: FILE });
    const keys =
      JSON.stringify(Object.keys(view)) +
      JSON.stringify(Object.keys(view.evidence!));
    expect(keys).not.toMatch(URLISH);
    expect(JSON.stringify(view)).not.toMatch(/https?:/);
  });

  it('shows absent evidence as null rather than a placeholder link', () => {
    expect(
      toAcquisitionView(acquisitionRow({ evidence_file_id: null })).evidence,
    ).toBeNull();
  });

  it('returns money as the exact decimal string with its own currency; unknown currency stays null', () => {
    expect(toAcquisitionView(acquisitionRow()).purchase).toEqual({
      amount: '25000.5',
      currency: 'KES',
    });
    expect(
      toAcquisitionView(acquisitionRow({ currency: null, source: 'BACKFILL' }))
        .purchase,
    ).toEqual({ amount: '25000.5', currency: null });
  });

  it('reads acquisitions only for an asset in the caller tenant and school leaf (404 otherwise)', async () => {
    const prisma = db([acquisitionRow()]);
    const page = await readAcquisitions(
      prisma,
      ctxA,
      ASSET,
      {} as AssetEvidencePageQueryDto,
    );
    expect(page.items).toHaveLength(1);
    expect(page.items[0].evidence).toEqual({ file_id: FILE });
    await expect(
      readAcquisitions(
        prisma,
        { tenantId: TENANT, leafIds: [SCHOOL_B] },
        ASSET,
        {},
      ),
    ).rejects.toMatchObject({ response: { code: 'ASSET.REGISTER.NOT_FOUND' } });
  });
});

describe('FR-005 BP-BLUEPRINT-0751-001: carrying value and public photo are not writable', () => {
  it.each([
    ['CreateAssetDto', CreateAssetDto, { asset_name: 'Projector' }],
    ['UpdateAssetDto', UpdateAssetDto, {}],
  ])(
    '%s refuses current_value, photo_url and evidence_url',
    async (_n, metatype, base) => {
      for (const key of ['current_value', 'photo_url', 'evidence_url']) {
        await expect(
          pipe.transform(
            { ...base, [key]: 'https://example.com/x.jpg' },
            { type: 'body', metatype },
          ),
        ).rejects.toBeDefined();
      }
    },
  );

  it('a condition event cannot smuggle a URL or a value field', async () => {
    for (const key of [
      'photo_url',
      'evidence_url',
      'current_value',
      'evidence_file_id',
    ]) {
      await expect(
        pipe.transform(
          {
            intent_id: '50000000-0000-4000-8000-000000000001',
            baseVersion: 1,
            condition: 'fair',
            [key]: 'https://example.com/x.jpg',
          },
          { type: 'body', metatype: AssetEvidenceConditionEventDto },
        ),
      ).rejects.toBeDefined();
    }
  });

  it('the persistence boundary strips current_value and photo_url from any update', () => {
    const out = withoutDerivedAssetFields({
      asset_name: 'Projector',
      current_value: '1.00',
      photo_url: 'https://example.com/p.jpg',
    } as Prisma.assetsUpdateInput);
    expect(out).toEqual({ asset_name: 'Projector' });
  });
});
