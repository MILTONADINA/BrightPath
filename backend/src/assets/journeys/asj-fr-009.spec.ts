import 'reflect-metadata';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Prisma } from '@prisma/client';

jest.mock('./asj-admission.guard', () => {
  const actual = jest.requireActual('./asj-admission.guard');
  return {
    ...actual,
    isAssetJourneyOperationAdmitted: jest.fn((op: string) =>
      actual.isAssetJourneyOperationAdmitted(op),
    ),
  };
});
import {
  ASSET_JOURNEY_OPERATION_KEY,
  AssetJourneyAdmissionGuard,
  isAssetJourneyOperationAdmitted,
} from './asj-admission.guard';
import { CronSecretGuard } from '../../common/guards/cron-secret.guard';
import {
  ADVISORY_JOB_BUDGET_MS,
  ADVISORY_JOB_MAX_PASSES_PER_SCOPE,
  ADVISORY_JOB_SCOPE_PAGE,
  ASSET_ADVISORY_EVALUATE_OPERATION,
  AssetJourneyAdvisoriesCronController,
  AssetJourneyAdvisoriesJob,
} from './asj-advisories.job';
import { advisoryFor } from './asj-acquisition.helper';
import { AssetJourneyAdvisoriesService } from './asj-advisories.service';
import {
  SCHOOL,
  TENANT,
  makeFakePrisma,
  writesTo,
} from './asj-test-fixtures.spec-helper';
import type { PrismaService } from '../../prisma/prisma.service';

const item = (qty: string, min: string | null) => ({
  id: 'item-1',
  organization_id: SCHOOL,
  current_quantity: new Prisma.Decimal(qty),
  min_stock_level: min === null ? null : new Prisma.Decimal(min),
  unit: 'box',
  updated_at: new Date('2026-11-01T00:00:00Z'),
});

describe('FR-009 a threshold crossing creates only an advisory', () => {
  it('creates an advisory at or below the threshold', () => {
    expect(advisoryFor(item('3', '5'))).toMatchObject({
      itemId: 'item-1',
      unit: 'box',
    });
    expect(advisoryFor(item('6', '5'))).toBeNull();
    expect(advisoryFor(item('0', null))).toBeNull();
  });

  it('keys the advisory by the source projection version so re-runs reconcile', () => {
    expect(advisoryFor(item('3', '5'))?.sourceVersion).toBe(
      advisoryFor(item('3', '5'))?.sourceVersion,
    );
    expect(advisoryFor(item('2', '5'))?.sourceVersion).not.toBe(
      advisoryFor(item('3', '5'))?.sourceVersion,
    );
  });

  it('the job writes advisories only, skipping duplicates, and never orders or pays', async () => {
    const prisma = makeFakePrisma();
    prisma.$queryRaw.mockResolvedValue([item('1', '5')]);
    prisma.stock_advisories.createMany.mockResolvedValue({ count: 1 });
    const service = new AssetJourneyAdvisoriesService(
      prisma as unknown as PrismaService,
    );
    const out = await service.evaluateThresholds(TENANT, SCHOOL);
    expect(out).toEqual({ created: 1, nextCursor: null });
    expect(prisma.stock_advisories.createMany).toHaveBeenCalledWith(
      expect.objectContaining({ skipDuplicates: true }),
    );
    expect(writesTo(prisma, 'purchase_orders')).toBe(0);
    expect(writesTo(prisma, 'purchase_commitments')).toBe(0);
    expect(writesTo(prisma, 'purchase_requisitions')).toBe(0);
  });

  it('exposes no ordering method', () => {
    const methods = Object.getOwnPropertyNames(
      AssetJourneyAdvisoriesService.prototype,
    );
    expect(methods.filter((m) => /order|purchase|pay/i.test(m))).toEqual([]);
  });
});

const TENANT_B = '99999999-9999-4999-8999-999999999999';
const SCHOOL_B = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const admitted = isAssetJourneyOperationAdmitted as jest.Mock;

function jobWith(evaluate: jest.Mock) {
  const prisma = makeFakePrisma();
  const advisories = {
    evaluateThresholds: evaluate,
  } as unknown as AssetJourneyAdvisoriesService;
  return {
    prisma,
    job: new AssetJourneyAdvisoriesJob(
      prisma as unknown as PrismaService,
      advisories,
    ),
  };
}

describe('FR-009 threshold-evaluation job', () => {
  afterEach(() => {
    admitted.mockReset();
    admitted.mockImplementation(() => false);
    jest.restoreAllMocks();
  });

  it('is denied in FIRST_SCHOOL_PORTAL_V1: no domain read, no advisory', async () => {
    admitted.mockReturnValue(false);
    const evaluate = jest.fn();
    const { prisma, job } = jobWith(evaluate);
    await expect(job.run()).resolves.toEqual({
      admitted: false,
      scopes: 0,
      created: 0,
      truncated: false,
    });
    expect(admitted).toHaveBeenCalledWith(ASSET_ADVISORY_EVALUATE_OPERATION);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
    expect(evaluate).not.toHaveBeenCalled();
  });

  it('the cron route is behind CRON_SECRET and the asset-journey admission guard', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      AssetJourneyAdvisoriesCronController,
    );
    expect(guards).toEqual([CronSecretGuard, AssetJourneyAdmissionGuard]);
    expect(
      Reflect.getMetadata(
        ASSET_JOURNEY_OPERATION_KEY,
        AssetJourneyAdvisoriesCronController.prototype.run,
      ),
    ).toBe(ASSET_ADVISORY_EVALUATE_OPERATION);
  });

  it('evaluates each tenant+school leaf with both explicit ids', async () => {
    admitted.mockReturnValue(true);
    const evaluate = jest
      .fn()
      .mockResolvedValue({ created: 1, nextCursor: null });
    const { prisma, job } = jobWith(evaluate);
    prisma.$queryRaw.mockResolvedValueOnce([
      { tenant_id: TENANT, organization_id: SCHOOL },
      { tenant_id: TENANT_B, organization_id: SCHOOL_B },
    ]);
    await expect(job.run()).resolves.toEqual({
      admitted: true,
      scopes: 2,
      created: 2,
      truncated: false,
    });
    expect(evaluate.mock.calls).toEqual([
      [TENANT, SCHOOL, null],
      [TENANT_B, SCHOOL_B, null],
    ]);
    const sql = (prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).sql;
    // The leaf must belong to the same tenant; a NULL school is never a wildcard.
    expect(sql).toContain('o.tenant_id = s.tenant_id');
    expect(sql).toContain('s.organization_id IS NOT NULL');
    // Prisma.Sql#sql renders `?` placeholders; #text is the Postgres `$n` form.
    expect((prisma.$queryRaw.mock.calls[0][0] as Prisma.Sql).text).toMatch(
      /LIMIT \$\d+/,
    );
  });

  it('pages scopes by keyset (tenant_id, organization_id)', async () => {
    admitted.mockReturnValue(true);
    const evaluate = jest
      .fn()
      .mockResolvedValue({ created: 0, nextCursor: null });
    const { prisma, job } = jobWith(evaluate);
    const full = Array.from({ length: ADVISORY_JOB_SCOPE_PAGE }, (_, i) => ({
      tenant_id: TENANT,
      organization_id: `org-${String(i).padStart(3, '0')}`,
    }));
    prisma.$queryRaw.mockResolvedValueOnce(full).mockResolvedValueOnce([]);
    const out = await job.run();
    expect(out.scopes).toBe(ADVISORY_JOB_SCOPE_PAGE);
    const second = prisma.$queryRaw.mock.calls[1][0] as Prisma.Sql;
    expect(second.values).toEqual(
      expect.arrayContaining([TENANT, full.at(-1)?.organization_id]),
    );
  });

  it('resumes a leaf from the item cursor and bounds passes per leaf', async () => {
    admitted.mockReturnValue(true);
    const evaluate = jest
      .fn()
      .mockResolvedValue({ created: 0, nextCursor: 'item-x' });
    const { job } = jobWith(evaluate);
    await job.evaluateScope({ tenant_id: TENANT, organization_id: SCHOOL });
    expect(evaluate).toHaveBeenCalledTimes(ADVISORY_JOB_MAX_PASSES_PER_SCOPE);
    expect(evaluate.mock.calls[1]).toEqual([TENANT, SCHOOL, 'item-x']);
  });

  it('stops at the time budget and reports truncation', async () => {
    admitted.mockReturnValue(true);
    let t = 0;
    jest.spyOn(Date, 'now').mockImplementation(() => t);
    const evaluate = jest.fn(async () => {
      t += ADVISORY_JOB_BUDGET_MS + 1;
      return { created: 1, nextCursor: null };
    });
    const { prisma, job } = jobWith(evaluate);
    prisma.$queryRaw.mockResolvedValueOnce([
      { tenant_id: TENANT, organization_id: SCHOOL },
      { tenant_id: TENANT_B, organization_id: SCHOOL_B },
    ]);
    await expect(job.run()).resolves.toEqual({
      admitted: true,
      scopes: 1,
      created: 1,
      truncated: true,
    });
  });

  it('a rerun over the same source version creates nothing and never orders or pays', async () => {
    admitted.mockReturnValue(true);
    const prisma = makeFakePrisma();
    const service = new AssetJourneyAdvisoriesService(
      prisma as unknown as PrismaService,
    );
    const job = new AssetJourneyAdvisoriesJob(
      prisma as unknown as PrismaService,
      service,
    );
    const scopes = [{ tenant_id: TENANT, organization_id: SCHOOL }];
    prisma.$queryRaw
      .mockResolvedValueOnce(scopes)
      .mockResolvedValueOnce([item('1', '5')])
      .mockResolvedValueOnce(scopes)
      .mockResolvedValueOnce([item('1', '5')]);
    prisma.stock_advisories.createMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });
    expect((await job.run()).created).toBe(1);
    expect((await job.run()).created).toBe(0);
    const [first, second] = prisma.stock_advisories.createMany.mock.calls.map(
      (
        c: [
          {
            data: Array<{
              source_version: string;
              tenant_id: string;
              organization_id: string;
            }>;
          },
        ],
      ) => c[0].data[0],
    );
    expect(second.source_version).toBe(first.source_version);
    expect(first).toMatchObject({ tenant_id: TENANT, organization_id: SCHOOL });
    for (const model of [
      'purchase_orders',
      'purchase_commitments',
      'purchase_requisitions',
      'assets',
    ] as const) {
      expect(writesTo(prisma, model)).toBe(0);
    }
  });

  it('the job exposes no ordering, purchasing or payment method', () => {
    const methods = Object.getOwnPropertyNames(
      AssetJourneyAdvisoriesJob.prototype,
    );
    expect(methods.filter((m) => /order|purchase|pay/i.test(m))).toEqual([]);
  });
});
