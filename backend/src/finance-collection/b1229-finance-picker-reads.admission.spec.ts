/**
 * B1229-AC4 (features/feature-19, Screen Requirements): the three reads the
 * finance record lists use admit a caller who holds only a finance_preparer
 * role grant, through the real guard chain, scoped to the grant's school, and
 * refuse a caller with no grant. Only the sign-in guard is doubled; the domain
 * services are doubles so the test reads what the guards let through.
 */
import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  OUTSIDER,
  SCHOOL_A,
  seedGrant,
  STAFF,
  TENANT_A,
} from '../auth/role-grants/role-grants.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { FinanceExportsService } from '../finance-adjustments/finance-exports.service';
import { FinanceLedgerReportsController } from '../finance-adjustments/finance-ledger-reports.controller';
import { FinanceReportsService } from '../finance-adjustments/finance-reports.service';
import { FeePolicyPublishService } from '../finance/fee-policy-publish.service';
import { FeePolicyService } from '../finance/fee-policy.service';
import { FinanceFeePolicyController } from '../finance/finance-fee-policy.controller';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { EMPTY_RELEASE_ADMISSION } from '../release-authority/staging-boot-policy.loader';
import { buildFinanceReleaseAdmission } from './applicability/finance-collection-release-admission.helper';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';
import { FinanceLedgerAllocationController } from './ledger/ledger-allocation.controller';
import { FinanceLedgerAllocationService } from './ledger/ledger-allocation.service';

const SETTLEMENT = '77777777-7777-4777-8777-777777777777';
const REQUIREMENTS = [
  'BP-FIN-VIEW-001',
  'BP-PAYMENT-ALLOCATE-001',
  'BP-FEE-POLICY-DRAFT-001',
];
/** A staging manifest signing the cells the registers hold PENDING. */
const SIGNED_CELLS = Object.fromEntries(
  REQUIREMENTS.map((id) => [
    id,
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [
        String(i + 1).padStart(3, '0'),
        'APPLIES',
      ]),
    ),
  ]),
);

describe('B1229-AC4 finance record lists admit a grant-only preparer', () => {
  let app: INestApplication;
  const view = jest.fn(async () => ({ rows: [] }));
  const allocations = jest.fn(async () => ({ data: [] }));
  const versions = jest.fn(async () => ({ data: [], meta: {} }));

  beforeAll(async () => {
    const grants = grantStoreFake();
    seedGrant(grants, { principal_id: STAFF, role: 'finance_preparer' });
    const moduleRef = await Test.createTestingModule({
      controllers: [
        FinanceLedgerReportsController,
        FinanceLedgerAllocationController,
        FinanceFeePolicyController,
      ],
      providers: [
        FinanceCollectionCapabilityService,
        { provide: PrismaService, useValue: grants },
        { provide: FinanceReportsService, useValue: { view } },
        { provide: FinanceExportsService, useValue: {} },
        {
          provide: FinanceLedgerAllocationService,
          useValue: { list: allocations },
        },
        { provide: FeePolicyService, useValue: { list: versions } },
        { provide: FeePolicyPublishService, useValue: {} },
        {
          provide: RELEASE_ADMISSION_SET,
          useValue: {
            ...EMPTY_RELEASE_ADMISSION,
            finance: buildFinanceReleaseAdmission(REQUIREMENTS, SIGNED_CELLS),
          },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(context: ExecutionContext) {
          const req = context.switchToHttp().getRequest<{
            headers: { 'x-actor'?: string };
            user?: { sub?: string; tenant_id: string };
          }>();
          req.user = { sub: req.headers['x-actor'], tenant_id: TENANT_A };
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (path: string, actor: string) =>
    request(app.getHttpServer()).get(path).set('x-actor', actor);

  it.each([
    ['/finance/ledger-reports/settlements', view],
    [`/finance/settlements/${SETTLEMENT}/allocations`, allocations],
    ['/finance/fee-policy-drafts?status=published', versions],
  ])('%s admits the grant holder in its school only', async (path, read) => {
    read.mockClear();
    const refused = await get(path, OUTSIDER);
    expect(refused.status).toBe(403);
    expect(read).not.toHaveBeenCalled();
    const admitted = await get(path, STAFF);
    expect(admitted.status).toBe(200);
    expect(read).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(read.mock.calls[0])).toContain(SCHOOL_A);
  });
});
