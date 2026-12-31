import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { carryRequest } from '../auth/role-grants/session-second-factor';
import { SupabaseGuard } from '../auth/supabase.guard';
import { FinanceCollectionCapabilityService } from '../finance-collection/finance-collection-capability.service';
import { PrismaService } from '../prisma/prisma.service';
import { RELEASE_ADMISSION_SET } from '../release-authority/release-admission-set.provider';
import { buildFinanceReleaseAdmission } from '../finance-collection/applicability/finance-collection-release-admission.helper';
import {
  ACTOR,
  SCHOOL,
  TENANT,
  principal,
} from './ledger-settled-invoice.SEC-045-046.spec-helper';
import { FinanceFeeAdditionsController } from './finance-fee-additions.controller';
import { FinanceFeeStructuresController } from './finance-fee-structures.controller';
import { FeeStructuresService } from './fee-structures.service';
import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';

const other = '33333333-3333-4333-8333-333333333333';
const route = `/finance/fee-additions/${other}/approve`;
const picker = '/finance/fee-structures';

describe('FR-019.k/l grant-only fee requests', () => {
  let app: INestApplication;
  let role: string;
  let revoked: boolean;
  let revokeOnLock: boolean;
  let factor: boolean;
  let support: boolean;
  let school: string;
  let tenant: string;
  let author: string;
  let approved: Date | null;
  let labels: { role: string; organization_id: string | null }[];
  const read = jest.fn(({ where }) =>
    where.tenant_id === tenant &&
    where.principal_id === ACTOR &&
    where.role.in.includes(role)
      ? [{ id: 'grant', organization_id: school, role }]
      : [],
  );
  const updateMany = jest.fn(() => {
    approved = new Date();
    return { count: 1 };
  });
  const findMany = jest.fn().mockResolvedValue([]);
  const db = {
    access_grants: { findMany: read },
    access_grant_revocations: {
      findMany: () => (revoked ? [{ grant_id: 'grant' }] : []),
    },
    organizations: {
      findMany: () => [
        { id: school, type: 'school', is_active: true, archived_at: null },
      ],
    },
    finance_fee_additions: {
      findFirst: ({
        where,
      }: {
        where: { organization_id: { in: string[] } };
      }) =>
        where.organization_id.in.includes(SCHOOL)
          ? {
              id: other,
              organization_id: SCHOOL,
              drafted_by: author,
              approved_at: approved,
            }
          : null,
      updateMany,
    },
    fee_structures: { findMany, count: () => 0 },
    audit_logs: { create: jest.fn() },
    ...auditFactsTableFake(),
    $executeRaw: () => {
      if (revokeOnLock) revoked = true;
      return 1;
    },
    $queryRaw: () => [],
    $transaction: (work: (client: object) => Promise<unknown>) => work(db),
  };
  beforeAll(async () => {
    const rows = ['BP-FEE-POLICY-PUBLISH-001', 'BP-FEE-POLICY-DRAFT-001'];
    const cells = Object.fromEntries(
      rows.map((id) => [
        id,
        Object.fromEntries(
          Array.from({ length: 12 }, (_, i) => [
            String(i + 1).padStart(3, '0'),
            'APPLIES',
          ]),
        ),
      ]),
    );
    const module = await Test.createTestingModule({
      controllers: [
        FinanceFeeAdditionsController,
        FinanceFeeStructuresController,
      ],
      providers: [
        FinanceCollectionCapabilityService,
        FeeStructuresService,
        { provide: PrismaService, useValue: db },
        {
          provide: RELEASE_ADMISSION_SET,
          useValue: { finance: buildFinanceReleaseAdmission(rows, cells) },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest();
          req.user = {
            sub: ACTOR,
            tenant_id: TENANT,
            roles: ['admin'],
            ...(support ? { actorSub: other } : {}),
          };
          if (role) req.user.roles = [];
          const snapshot = principal();
          const proof = {
            ...snapshot,
            roleRows: labels,
            mfa: { ...snapshot.mfa, sessionProven: factor },
          };
          attachSnapshot(req, proof);
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    app.use(carryRequest);
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    role = 'finance_approver';
    revoked = false;
    revokeOnLock = false;
    factor = true;
    support = false;
    school = SCHOOL;
    tenant = TENANT;
    author = other;
    approved = null;
    labels = [];
  });
  const approve = () =>
    request(app.getHttpServer())
      .post(route)
      .set('Idempotency-Key', 'idem-0001')
      .send({});
  it('AC2 refuses a grant revoked while waiting on the writer', async () => {
    revokeOnLock = true;
    await approve().expect(403);
    expect(updateMany).not.toHaveBeenCalled();
  });
  it('AC-B requires proof, retries once and refuses revoked replay', async () => {
    factor = false;
    await approve().expect(403);
    factor = true;
    await approve().expect(201);
    await approve().expect(201);
    revoked = true;
    await approve().expect(403);
    expect(updateMany).toHaveBeenCalledTimes(1);
  });
  it('refuses self, sibling, foreign, label and support sessions', async () => {
    author = ACTOR;
    await approve().expect(403);
    author = other;
    school = other;
    await approve().expect(404);
    school = SCHOOL;
    tenant = other;
    await approve().expect(403);
    tenant = TENANT;
    role = '';
    await approve().expect(403);
    support = true;
    role = 'finance_approver';
    read.mockClear();
    await approve().expect(403);
    expect(read).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
  });
  it('offers the picker to an issuer without a label or a new proof', async () => {
    const get = () => request(app.getHttpServer()).get(picker);
    role = '';
    await get().expect(403);
    role = 'finance_preparer';
    factor = false;
    await get().expect(200);
    expect(
      findMany.mock.calls[0][0].where.AND[0].OR[0].organization_id.in,
    ).toEqual([SCHOOL]);
    support = true;
    await get().expect(403);
  });
  it('keeps the fee structures screen for the labels that read it today', async () => {
    const get = () => request(app.getHttpServer()).get(picker);
    role = '';
    factor = false;
    labels = [{ role: 'admin', organization_id: SCHOOL }];
    await get().expect(200);
    labels = [{ role: 'teacher', organization_id: SCHOOL }];
    await get().expect(403);
  });
});
