import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  grantStoreFake,
  seedGrant,
  SCHOOL_A,
  SCHOOL_A2,
  TENANT_A,
  TENANT_B,
  STAFF,
  STAFF_2,
  ADMIN,
  OUTSIDER,
} from '../auth/role-grants/role-grants.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { PrismaService } from '../prisma/prisma.service';
import { PurchasesController } from './purchases.controller';
import { PurchasesService } from './purchases.service';

const url = '/finance/purchases';
const intent_id = '11111111-1111-4111-8111-111111111111';
const supplier_id = '22222222-2222-4222-8222-222222222222';
const request_id = '33333333-3333-4333-8333-333333333333';
const line = {
  supplier_id,
  description: 'Paper',
  amount: '12.35',
  quantity: 3,
};
const draft = { intent_id, currency: 'KES', lines: [line] };
const decision = {
  intent_id,
  request_id,
  action: 'APPROVE',
  reason: 'Quote checked',
};
const scope = { tenant_id: TENANT_A, organization_id: SCHOOL_A };
const stored = {
  ...scope,
  id: request_id,
  requester_id: STAFF,
  currency: 'KES',
  lines: [
    { ...line, amount: new Prisma.Decimal(line.amount), supplier_name: 'Shop' },
  ],
  decisions: [],
};

describe('J109/J110', () => {
  let app: INestApplication;
  const find = jest.fn();
  const create = jest.fn();
  const record = jest.fn();
  const named = jest.spyOn(
    NamedApproverService.prototype,
    'requireNamedApproverForWork',
  );
  const list = jest.fn().mockResolvedValue([stored]);
  const suppliers = jest
    .fn()
    .mockResolvedValue([{ id: supplier_id, name: 'Shop' }]);
  const policies = jest
    .fn()
    .mockResolvedValue([{ id: request_id, currency: 'KES' }]);
  const grants = grantStoreFake();
  const db = {
    ...grants,
    $transaction: (work: (tx: object) => Promise<object>) => work(db),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest
      .fn()
      .mockResolvedValue([
        { epoch_ms: Date.now(), isolation: 'read committed' },
      ]),
    user_roles: { findFirst: jest.fn().mockResolvedValue(null) },
    suppliers: { findMany: suppliers },
    finance_approval_policies: { findMany: policies },
    procurement_requests: { findMany: list, findFirst: find, create },
    procurement_lines: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ ...stored.lines[0], request_id }]),
    },
    procurement_decisions: {
      create: record,
      findFirst: jest.fn().mockResolvedValue(null),
    },
  };
  let user = { sub: STAFF, tenant_id: TENANT_A, actorSub: '' };
  beforeAll(async () => {
    for (const principal_id of [STAFF, ADMIN])
      seedGrant(grants, { principal_id, role: 'finance_preparer' });
    seedGrant(grants, { principal_id: STAFF_2, role: 'finance_approver' });
    const moduleRef = await Test.createTestingModule({
      controllers: [PurchasesController],
      providers: [
        PurchasesService,
        { provide: PrismaService, useValue: db },
        NamedApproverService,
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          ctx.switchToHttp().getRequest<{ user: typeof user }>().user = user;
          return true;
        },
      })
      .compile();
    app = moduleRef.createNestApplication({ logger: false });
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  beforeEach(() => {
    jest.clearAllMocks();
    user = { sub: STAFF, tenant_id: TENANT_A, actorSub: '' };
    find.mockResolvedValue(stored);
    create.mockResolvedValue(stored);
    record.mockResolvedValue({ request_id });
  });
  afterAll(async () => {
    named.mockRestore();
    await app.close();
  });
  function send(path: string, body?: object) {
    const http = request(app.getHttpServer());
    return body
      ? http
          .post(url + path)
          .set('Idempotency-Key', intent_id)
          .send(body)
      : http.get(url + path);
  }
  it.each([
    ['', undefined],
    ['', draft],
    ['/decisions', decision],
  ] as const)('AC2 %s %j', async (path, body) => {
    user.sub = OUTSIDER;
    await send(path, body).expect(403);
    user.sub = STAFF;
    user.tenant_id = TENANT_B;
    await send(path, body).expect(403);
    user.tenant_id = TENANT_A;
    user.actorSub = ADMIN;
    const reads = jest.spyOn(grants.access_grants, 'findMany');
    reads.mockClear();
    await send(path, body).expect(403);
    expect(reads).not.toHaveBeenCalled();
    user.actorSub = '';
    const foreign = await send(path, body).query({
      organization_id: SCHOOL_A2,
    });
    expect([403, 404]).toContain(foreign.status);
    expect(list).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
    expect(record).not.toHaveBeenCalled();
  });
  it('AC1 shows scoped suppliers and exact totals and creates typed lines', async () => {
    const page = await send('').expect(200);
    expect(page.body).toMatchObject({
      requests: [{ total: '37.05', lines: [{ amount: '12.35' }] }],
    });
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining(scope) }),
    );
    find.mockResolvedValue(null);
    await send('', draft).expect(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ...scope,
          requester_id: STAFF,
          currency: 'KES',
        }),
      }),
    );
    expect(suppliers).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ ...scope, is_active: true }),
      }),
    );
  });
  it('AC1 rejects client totals, numeric money and missing currency policy', async () => {
    for (const bad of [
      { ...draft, total: '1' },
      { ...draft, lines: [{ ...line, amount: 1 }] },
    ]) {
      expect((await send('', bad)).status).toBeGreaterThanOrEqual(400);
    }
    find.mockResolvedValue(null);
    policies.mockResolvedValueOnce([]);
    await send('', draft).expect(409);
    expect(create).not.toHaveBeenCalled();
  });
  it('AC1 retries the same request only; another school supplier cannot be used', async () => {
    await send('', draft).expect(201, { request_id });
    await send('', { ...draft, lines: [{ ...line, amount: '12.36' }] }).expect(
      409,
    );
    find.mockResolvedValue(null);
    suppliers.mockResolvedValueOnce([]);
    await send('', draft).expect(404);
    expect(create).not.toHaveBeenCalled();
  });
  it('AC3 requires nomination, then permits a separate receiver only', async () => {
    user.sub = STAFF_2;
    await send('/decisions', decision).expect(403);
    expect(record).not.toHaveBeenCalled();
    seedGrant(grants, {
      role: null,
      principal_id: STAFF_2,
      delegable: false,
      mfa_condition: 'NONE',
      operations: ['school.named_approver.FINANCE_PURCHASE_ORDER'],
    });
    await send('/decisions', decision).expect(201);
    expect(named).toHaveBeenCalledWith(
      SCHOOL_A,
      'FINANCE_PURCHASE_ORDER',
      STAFF_2,
      [STAFF],
      db,
    );
    expect(record).toHaveBeenCalledTimes(1);
    find.mockResolvedValue({ ...stored, requester_id: STAFF_2 });
    await send('/decisions', decision).expect(403);
    const receipt = { ...decision, action: 'RECEIVE' };
    user.sub = ADMIN;
    find.mockResolvedValue(stored);
    await send('/decisions', receipt).expect(409);
    find.mockResolvedValue({
      ...stored,
      decisions: [{ action: 'APPROVE', actor_id: STAFF_2 }],
    });
    await send('/decisions', receipt).expect(201);
    user.sub = STAFF;
    await send('/decisions', receipt).expect(403);
    find.mockResolvedValue({
      ...stored,
      requester_id: ADMIN,
      decisions: [{ action: 'APPROVE', actor_id: STAFF }],
    });
    await send('/decisions', receipt).expect(403);
    expect(record).toHaveBeenCalledTimes(2);
  });
});
