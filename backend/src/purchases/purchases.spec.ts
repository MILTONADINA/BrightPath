import {
  type ExecutionContext,
  HttpException,
  type INestApplication,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from '../auth/supabase.guard';
import { attachSnapshot } from '../auth-ceremonies/authorization-snapshot.helper';
import { DomainException } from '../common/errors/domain.exception';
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
import { FinanceProcurementController } from '../finance/finance-procurement.controller';
import { FinanceProcurementService } from '../finance/finance-procurement.service';
import { ErrorCode } from '../common/errors/error-codes';
import { PurchasesController } from './purchases.controller';
import { PurchasesModule } from './purchases.module';

const url = '/finance/purchases';
const intent_id = '11111111-1111-4111-8111-111111111111';
const supplier_id = '22222222-2222-4222-8222-222222222222';
const request_id = '33333333-3333-4333-8333-333333333333';
const order_id = '44444444-4444-4444-8444-444444444444';
const supplier = {
  action: 'CREATE',
  intent_id,
  name: 'Shop',
  tax_id: 'T-1',
  payment_terms: 'Net 30',
  reason: 'Quotation',
};
const currencyDraft = {
  action: 'PROPOSE',
  currency: 'KWD',
  reason: 'Written policy',
  intent_id,
};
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
  reviewed_lines: 1,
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
  order: null,
};
const approved = { action: 'APPROVE', actor_id: STAFF_2 };
const order = {
  id: order_id,
  issuer_id: STAFF,
  number: 1,
  total: new Prisma.Decimal('37.05'),
};
const ordered = {
  ...stored,
  order,
  decisions: [approved, { action: 'ISSUE', actor_id: STAFF }],
};
const active = {
  id: supplier_id,
  name: 'Shop',
  tax_id: 'T-1',
  payment_terms: 'Net 30',
  is_active: true,
  revision: 2,
  approved_revision: 1,
  ended_at: null,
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
  const suppliers = jest.fn().mockResolvedValue([active]);
  const policies = jest
    .fn()
    .mockResolvedValue([{ id: request_id, currency: 'KES' }]);
  const grants = grantStoreFake();
  const db = {
    ...grants,
    $transaction: (work: (tx: object) => Promise<object>) => work(db),
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
      const sql = 'sql' in query ? query.sql : query.join('');
      if (sql.includes('access_duty_')) return [];
      if (sql.includes('auth_mfa_elevations'))
        return elevated
          ? [{ factor_id: 'f', elevated_at: new Date(), principal_epoch: 1 }]
          : [];
      return [{ epoch_ms: Date.now(), isolation: 'read committed' }];
    }),
    user_roles: { findFirst: jest.fn().mockResolvedValue(null) },
    suppliers: {
      findMany: suppliers,
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue(active),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    procurement_supplier_events: { findFirst: jest.fn(), create: jest.fn() },
    procurement_currencies: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn(),
      create: jest.fn().mockResolvedValue({ id: request_id }),
    },
    procurement_orders: {
      findFirst: jest.fn(),
      findFirstOrThrow: jest.fn().mockResolvedValue({
        ...order,
        supplier_id,
        supplier_name: 'Shop',
        currency: 'KES',
      }),
      create: jest.fn().mockResolvedValue(order),
    },
    procurement_order_lines: {
      findMany: jest.fn().mockResolvedValue(stored.lines),
    },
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
  let proven = false;
  // The live elevation row, read again inside the writing transaction.
  let elevated = true;
  let acting: string | null = SCHOOL_A;
  let user = { sub: STAFF, tenant_id: TENANT_A, actorSub: '' };
  beforeAll(async () => {
    for (const principal_id of [STAFF, ADMIN])
      seedGrant(grants, {
        principal_id,
        role: 'finance_preparer',
        mfa_condition: 'NONE',
      });
    seedGrant(grants, {
      principal_id: STAFF_2,
      role: 'finance_approver',
      mfa_condition: 'NONE',
    });
    const moduleRef = await Test.createTestingModule({
      imports: [PurchasesModule],
      controllers: [FinanceProcurementController],
      providers: [{ provide: FinanceProcurementService, useValue: {} }],
    })
      .overrideProvider(PrismaService)
      .useValue(db)
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate(ctx: ExecutionContext) {
          const req = ctx.switchToHttp().getRequest<{ user: typeof user }>();
          req.user = Object.assign(user, { sessionId: 'session-1' });
          attachSnapshot(req, {
            subjectId: user.sub,
            tenantId: user.tenant_id,
            leafSchoolId: acting,
            userActive: true,
            tenantActive: true,
            subscriptionActive: true,
            assurance: proven ? 'aal2' : 'aal1',
            revoked: false,
            capabilities: new Set<string>(),
            takenAt: new Date().toISOString(),
          });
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
    elevated = true;
    acting = SCHOOL_A;
    find.mockResolvedValue(stored);
    create.mockResolvedValue(stored);
    record.mockResolvedValue({ request_id });
  });
  afterAll(async () => {
    named.mockRestore();
    await app.close();
  });
  function send(path: string, body?: object, header = intent_id) {
    const http = request(app.getHttpServer());
    const address = path === '/suppliers' ? '/finance/suppliers' : url + path;
    return body
      ? http.post(address).set('Idempotency-Key', header).send(body)
      : http.get(address);
  }
  it('AC2 disables the legacy label-only path before reading records', async () => {
    const http = request(app.getHttpServer());
    for (const operation of [
      () => http.post('/finance/procurement/requisitions'),
      () => http.patch('/finance/procurement/requisitions/' + request_id),
      () => http.get('/finance/procurement/suppliers'),
    ]) {
      const response = await operation().expect(404);
      expect(response.body.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    }
    expect(db.user_roles.findFirst).not.toHaveBeenCalled();
  });
  it.each([
    ['', undefined],
    ['', draft],
    ['/decisions', decision],
    ['/suppliers', undefined],
    ['/suppliers', supplier],
    ['/currencies', currencyDraft],
  ] as const)('AC2 %s %j', async (path, body) => {
    user.sub = OUTSIDER;
    await send(path, body).expect(403);
    db.user_roles.findFirst.mockResolvedValue({ role: 'finance_approver' });
    try {
      await send(path, body).expect(403);
      expect(db.user_roles.findFirst).not.toHaveBeenCalled();
    } finally {
      db.user_roles.findFirst.mockResolvedValue(null);
    }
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
  it('AC-B refuses conditional grants before writes and rechecks proof on replay', async () => {
    const grant = grants.access_grants.rows.find(
      (g) => g.principal_id === STAFF,
    )!;
    const refusal = jest.spyOn(DomainException.prototype, 'getResponse');
    grant.mfa_condition = 'REQUIRED';
    try {
      find.mockResolvedValue(null);
      await send('', draft).expect(403);
      expect(refusal.mock.contexts).toContainEqual(
        expect.objectContaining({ provenNoEffect: true }),
      );
      expect(find).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
      proven = true;
      await send('', draft).expect(201);
      find.mockResolvedValue(stored);
      await send('', draft).expect(201);
      proven = false;
      await send('', draft).expect(403);
      expect(create).toHaveBeenCalledTimes(1);
    } finally {
      proven = false;
      grant.mfa_condition = 'NONE';
      refusal.mockRestore();
    }
  });
  it('AC-B refuses supplier and currency replay without a current nomination', async () => {
    user.sub = STAFF_2;
    const review = {
      supplier_id,
      revision: 1,
      action: 'APPROVE',
      intent_id,
      reason: 'Checked',
    };
    db.procurement_supplier_events.findFirst.mockResolvedValueOnce({
      ...review,
      revision: 2,
      actor_id: STAFF_2,
      name: null,
      payment_terms: null,
      tax_id: null,
    });
    await send('/suppliers', review).expect(403);
    const publish = {
      action: 'PUBLISH',
      proposal_id: request_id,
      intent_id,
      reason: 'Checked',
    };
    db.procurement_currencies.findFirst.mockResolvedValueOnce({
      ...publish,
      actor_id: STAFF_2,
      id: supplier_id,
    });
    await send('/currencies', publish).expect(403);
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
    const receipt = { ...decision, action: 'RECEIVE', order_id };
    user.sub = ADMIN;
    find.mockResolvedValue(stored);
    await send('/decisions', receipt).expect(409);
    find.mockResolvedValue({
      ...stored,
      decisions: [{ action: 'APPROVE', actor_id: STAFF_2 }],
    });
    await send('/decisions', receipt).expect(409);
    find.mockResolvedValue(ordered);
    await send('/decisions', receipt).expect(201);
    user.sub = STAFF;
    await send('/decisions', receipt).expect(403);
    find.mockResolvedValue({
      ...stored,
      requester_id: ADMIN,
      order,
      decisions: [{ action: 'APPROVE', actor_id: STAFF }],
    });
    await send('/decisions', receipt).expect(403);
    expect(record).toHaveBeenCalledTimes(2);
  });

  it('AC-A rejects lines appended since review under the line insertion lock', async () => {
    user.sub = STAFF_2;
    const page = await send('').expect(200);
    expect(page.body.requests[0].reviewed_lines).toBe(1);
    find.mockResolvedValueOnce({
      ...stored,
      lines: [...stored.lines, ...stored.lines],
    });
    await send('/decisions', decision).expect(409);
    const lock = db.$executeRaw.mock.calls.findIndex(([sql]) =>
      String(sql).includes('procurement:'),
    );
    expect(db.$executeRaw.mock.invocationCallOrder[lock]).toBeLessThan(
      find.mock.invocationCallOrder[0],
    );
    expect(record).not.toHaveBeenCalled();
  });
  it('AC3 replays only the identical decision, never a different actor, reason, action or target', async () => {
    user.sub = STAFF_2;
    const prior = { ...decision, actor_id: STAFF_2, order_id: null };
    db.procurement_decisions.findFirst.mockResolvedValueOnce(prior);
    await send('/decisions', decision).expect(201, { request_id });
    for (const change of [
      { reason: 'Changed' },
      { actor_id: STAFF },
      { action: 'REJECT' },
      { request_id: supplier_id },
    ]) {
      db.procurement_decisions.findFirst.mockResolvedValueOnce({
        ...prior,
        ...change,
      });
      await send('/decisions', decision).expect(409);
    }
    expect(record).not.toHaveBeenCalled();
  });

  it('AC2 refuses missing intent binding, foreign targets, wrong duties and ambiguous schools', async () => {
    await send('', draft, 'idem-0001').expect(400);
    await send('/decisions', decision).expect(403);
    find.mockResolvedValue(null);
    await send('/decisions', { ...decision, action: 'WITHDRAW' }).expect(404);
    user.sub = STAFF_2;
    await send('', draft).expect(403);
    seedGrant(grants, {
      principal_id: OUTSIDER,
      role: 'finance_preparer',
      mfa_condition: 'NONE',
    });
    seedGrant(grants, {
      principal_id: OUTSIDER,
      role: 'finance_approver',
      mfa_condition: 'NONE',
    });
    user.sub = OUTSIDER;
    await send('').expect(200);
    await send('', draft).expect(403);
    seedGrant(grants, {
      principal_id: OUTSIDER,
      role: 'finance_preparer',
      organization_id: SCHOOL_A2,
    });
    // Two schools: the acting school narrows; with none chosen it is refused.
    await send('').expect(200);
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({ where: expect.objectContaining(scope) }),
    );
    acting = null;
    await send('').expect(403);
    expect(record).not.toHaveBeenCalled();
  });

  it('AC2 never uses a grant outside the acting school', async () => {
    acting = SCHOOL_A2;
    find.mockResolvedValue(null);
    await send('').expect(403);
    await send('', draft).expect(403);
    await send('/suppliers', supplier).expect(403);
    await send('/currencies', currencyDraft).expect(403);
    expect(create).not.toHaveBeenCalled();
  });

  it('AC-B reads the session proof again after the lock, not the request snapshot', async () => {
    const grant = grants.access_grants.rows.find(
      (g) => g.principal_id === STAFF,
    )!;
    const refusal = jest.spyOn(HttpException.prototype, 'getResponse');
    grant.mfa_condition = 'REQUIRED';
    proven = true;
    elevated = false;
    try {
      find.mockResolvedValue(null);
      const response = await send('', draft).expect(403);
      expect(response.body).toBeDefined();
      expect(refusal.mock.contexts).toContainEqual(
        expect.objectContaining({ provenNoEffect: true }),
      );
      expect(find).not.toHaveBeenCalled();
      expect(create).not.toHaveBeenCalled();
    } finally {
      proven = false;
      grant.mfa_condition = 'NONE';
      refusal.mockRestore();
    }
  });

  it('AC-B marks every refusal before the first write as without effect', async () => {
    const refusal = jest.spyOn(HttpException.prototype, 'getResponse');
    try {
      for (const [status, path, body, header] of [
        [400, '', draft, 'other-key'],
        [400, '', { ...draft, lines: [{ ...line, amount: '1.234' }] }],
        [409, '/decisions', { ...decision, reviewed_lines: 2 }],
        [403, '/decisions', { ...decision, action: 'WITHDRAW' }],
      ] as const) {
        user.sub = status === 409 ? STAFF_2 : status === 403 ? ADMIN : STAFF;
        refusal.mockClear();
        await send(path, body, header).expect(status);
        expect(refusal.mock.contexts).toContainEqual(
          expect.objectContaining({ provenNoEffect: true }),
        );
      }
    } finally {
      refusal.mockRestore();
    }
    expect(record).not.toHaveBeenCalled();
  });

  it.each([
    ['submit', draft, 'procurement_requests', STAFF],
    ['decide', decision, 'procurement_decisions', STAFF_2],
    ['supplier', supplier, 'procurement_supplier_events', STAFF],
    ['currency', currencyDraft, 'procurement_currencies', STAFF],
  ] as const)(
    'AC-B a stored answer of %s passes the live read again',
    async (handler, body, table, sub) => {
      const view = Reflect.getMetadata(
        'idempotency:replay-view',
        PurchasesController.prototype[handler],
      ) as (...args: unknown[]) => Promise<unknown>;
      expect(view).toBeDefined();
      const grant = grants.access_grants.rows.find(
        (g) => g.principal_id === sub && g.role !== null,
      )!;
      const repeat = () => {
        const req = {
          body,
          user: { sub, tenant_id: TENANT_A, sessionId: 'session-1' },
          schoolCapabilityGrants: [
            {
              organizationId: SCHOOL_A,
              role: grant.role,
              requiresFactor: true,
            },
          ],
        };
        attachSnapshot(req, {
          subjectId: sub,
          tenantId: TENANT_A,
          leafSchoolId: SCHOOL_A,
          userActive: true,
          tenantActive: true,
          subscriptionActive: true,
          assurance: 'aal2',
          revoked: false,
          capabilities: new Set<string>(),
          takenAt: new Date().toISOString(),
        });
        return view(
          db,
          TENANT_A,
          { id: 'cached' },
          {
            switchToHttp: () => ({ getRequest: () => req }),
          },
        );
      };
      const finder = jest.fn().mockResolvedValue({ id: request_id });
      const original = (db[table] as { findFirst?: jest.Mock }).findFirst;
      Object.assign(db[table], { findFirst: finder });
      grant.mfa_condition = 'REQUIRED';
      try {
        await expect(repeat()).resolves.toEqual({ id: 'cached' });
        expect(finder).toHaveBeenLastCalledWith(
          expect.objectContaining({
            where: expect.objectContaining({ ...scope, intent_id }),
          }),
        );
        finder.mockResolvedValueOnce(null);
        await expect(repeat()).rejects.toThrow();
        elevated = false;
        await expect(repeat()).rejects.toThrow();
      } finally {
        grant.mfa_condition = 'NONE';
        Object.assign(db[table], { findFirst: original });
      }
    },
  );

  it('AC3 publishes and offers only the newest proposal of a currency', async () => {
    const older = {
      ...currencyDraft,
      actor_id: STAFF,
      created_at: new Date(0),
    };
    const versions = db.procurement_currencies;
    user.sub = STAFF_2;
    versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...older, id: request_id })
      .mockResolvedValueOnce({ id: order_id });
    await send('/currencies', {
      action: 'PUBLISH',
      proposal_id: request_id,
      reason: 'Reviewed',
      intent_id,
    }).expect(409);
    expect(versions.create).not.toHaveBeenCalled();
    versions.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { ...older, id: supplier_id },
        { ...older, id: order_id },
      ])
      .mockResolvedValueOnce([{ id: order_id }]);
    const board = (await send('').expect(200)).body;
    expect(board.proposals).toMatchObject([
      { id: supplier_id, canPublish: false },
      { id: order_id, canPublish: true },
    ]);
  });

  it('AC1 refuses offset paging and invalid bounds, preserves zeros and fails closed on incomplete projections', async () => {
    for (const query of [{ page: 1 }, { limit: 101 }, { cursor: 'bad' }])
      await send('').query(query).expect(400);
    const lines = db.procurement_lines.findMany;
    lines.mockResolvedValueOnce([
      { ...stored.lines[0], request_id, amount: new Prisma.Decimal('12.50') },
    ]);
    expect((await send('').expect(200)).body).toMatchObject({
      pagination: 'LIVE_KEYSET',
      requests: [{ total: '37.50', lines: [{ amount: '12.50' }] }],
    });
    lines.mockResolvedValueOnce([]);
    await send('').expect(409);
    lines.mockResolvedValueOnce(Array(5001).fill(stored.lines[0]));
    await send('').expect(409);
    policies.mockResolvedValueOnce(Array(101).fill({ currency: 'KES' }));
    await send('').expect(409);
    list.mockResolvedValueOnce([ordered]);
    user.sub = ADMIN;
    expect((await send('').expect(200)).body.requests[0]).toMatchObject({
      status: 'Issued',
      order_id,
      number: 1,
      canReceive: true,
    });
  });

  it('AC1 enforces currency precision, positive text and a single approved supplier', async () => {
    find.mockResolvedValue(null);
    for (const [currency, amount] of [
      ['JPY', '0.55'],
      ['KWD', '1.2345'],
      ['KES', '0'],
      ['ZZZ', '1'],
    ])
      await send('', {
        ...draft,
        currency,
        lines: [{ ...line, amount }],
      }).expect(400);
    await send('', {
      ...draft,
      lines: [line, { ...line, supplier_id: request_id }],
    }).expect(400);
    await send('', {
      ...draft,
      currency: 'KWD',
      lines: [{ ...line, amount: '1.234' }],
    }).expect(201);
    expect(create).toHaveBeenCalledTimes(1);
  });

  it('AC3 only requester withdraws, named approver rejects with evidence; both terminate', async () => {
    const withdrawal = { ...decision, action: 'WITHDRAW' };
    const rejection = { ...decision, action: 'REJECT' };
    await send('/decisions', withdrawal).expect(201);
    user.sub = ADMIN;
    await send('/decisions', withdrawal).expect(403);
    user.sub = STAFF_2;
    await send('/decisions', { ...rejection, reason: ' ' }).expect(400);
    await send('/decisions', rejection).expect(201);
    for (const action of ['REJECT', 'WITHDRAW', 'APPROVE']) {
      find.mockResolvedValue({
        ...stored,
        decisions: [{ action, actor_id: ADMIN }],
      });
      await send('/decisions', decision).expect(409);
      user.sub = STAFF;
      await send('/decisions', withdrawal).expect(409);
      user.sub = STAFF_2;
    }
    expect(record).toHaveBeenCalledTimes(2);
  });

  it('AC3 issues one immutable numbered order only after approval; full receipt and cancellation exclude each other', async () => {
    const issue = { ...decision, action: 'ISSUE' };
    await send('/decisions', issue).expect(409);
    find.mockResolvedValue({
      ...stored,
      decisions: [{ ...approved, actor_id: STAFF }],
    });
    await send('/decisions', issue).expect(403);
    find.mockResolvedValue({ ...stored, decisions: [approved] });
    db.procurement_orders.findFirst.mockResolvedValueOnce({ number: 4 });
    await send('/decisions', issue).expect(201);
    expect(db.procurement_orders.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ...scope,
          number: 5,
          request_id,
          supplier_id,
          currency: 'KES',
          total: '37.05',
          issuer_id: STAFF,
        }),
      }),
    );
    find.mockResolvedValue(ordered);
    await send('/decisions', issue).expect(409);
    const propose = { ...decision, order_id, action: 'CANCEL_REQUEST' };
    const cancel = { ...propose, action: 'CANCEL' };
    const receive = { ...propose, action: 'RECEIVE' };
    await send('/decisions', propose).expect(201);
    user.sub = ADMIN;
    await send('/decisions', { ...receive, quantity: 4 }).expect(400);
    await send('/decisions', { ...receive, order_id: supplier_id }).expect(409);
    find.mockResolvedValue({
      ...ordered,
      order: { ...order, issuer_id: ADMIN },
    });
    await send('/decisions', receive).expect(403);
    find.mockResolvedValue({
      ...ordered,
      decisions: [...ordered.decisions, { action: 'RECEIVE', actor_id: ADMIN }],
    });
    await send('/decisions', propose).expect(409);
    user.sub = STAFF_2;
    await send('/decisions', cancel).expect(409);
    const pending = (actor_id: string) => ({
      ...ordered,
      decisions: [...ordered.decisions, { action: 'CANCEL_REQUEST', actor_id }],
    });
    find.mockResolvedValue(pending(STAFF_2));
    await send('/decisions', cancel).expect(403);
    find.mockResolvedValue(pending(STAFF));
    await send('/decisions', cancel).expect(201);
    user.sub = ADMIN;
    await send('/decisions', receive).expect(409);
    expect(db.procurement_orders.create).toHaveBeenCalledTimes(1);
  });

  it('AC1/3 supplier proposals reserve tax ids, require independent approval, block changed terms and remain auditable after ending', async () => {
    const path = '/suppliers';
    const events = db.procurement_supplier_events;
    await send(path, supplier).expect(201);
    expect(db.suppliers.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ ...scope, is_active: false }),
      }),
    );
    expect(events.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ...scope,
          actor_id: STAFF,
          supplier_id,
          action: 'CREATE',
        }),
      }),
    );
    events.findFirst.mockResolvedValueOnce({
      ...supplier,
      actor_id: STAFF,
      supplier_id,
      revision: 1,
    });
    await send(path, supplier).expect(201);
    events.findFirst.mockResolvedValueOnce({
      ...supplier,
      actor_id: STAFF,
      supplier_id,
      revision: 1,
    });
    await send(path, { ...supplier, name: 'Different' }).expect(409);
    db.suppliers.findFirst.mockResolvedValueOnce(active);
    await send(path, supplier).expect(409);
    const target = { intent_id, supplier_id, revision: 2, reason: 'Reviewed' };
    const correct = {
      ...supplier,
      ...target,
      action: 'CORRECT',
      name: 'New name',
    };
    db.suppliers.findFirst.mockResolvedValueOnce(active);
    await send(path, correct).expect(201);
    expect(db.suppliers.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_active: true, revision: 3 }),
      }),
    );
    db.suppliers.findFirst.mockResolvedValueOnce(active);
    await send(path, { ...correct, payment_terms: 'Net 60' }).expect(201);
    expect(db.suppliers.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ is_active: false }),
      }),
    );
    db.suppliers.findFirst.mockResolvedValueOnce(active);
    await send(path, { ...target, action: 'END' }).expect(201);
    expect(db.suppliers.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          is_active: false,
          ended_at: expect.any(Date),
        }),
      }),
    );
    await send(path, correct).expect(404);
    const approve = { ...target, revision: 1, action: 'APPROVE' };
    const pending = (actor_id: string) => ({
      ...active,
      revision: 1,
      approved_revision: null,
      is_active: false,
      events: [{ ...supplier, actor_id, revision: 1 }],
    });
    user.sub = STAFF_2;
    seedGrant(grants, {
      role: null,
      principal_id: STAFF_2,
      delegable: false,
      mfa_condition: 'NONE',
      operations: ['school.named_approver.FINANCE_SUPPLIER'],
    });
    db.suppliers.findFirst.mockResolvedValueOnce(pending(STAFF_2));
    await send(path, approve).expect(403);
    db.suppliers.findFirst.mockResolvedValueOnce(pending(STAFF));
    await send(path, approve).expect(201);
    expect(db.suppliers.updateMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          approved_revision: 1,
          name: supplier.name,
          is_active: true,
        }),
      }),
    );
    suppliers.mockResolvedValueOnce([pending(STAFF)]);
    expect((await send(path).expect(200)).body.suppliers[0]).toMatchObject({
      canApprove: true,
      name: 'Shop',
      revision: 1,
    });
  });

  it('AC2 refuses a stale review and an earlier editor even after another correction', async () => {
    user.sub = STAFF_2;
    const path = '/suppliers';
    const review = {
      intent_id,
      supplier_id,
      revision: 4,
      reason: 'Checked',
      action: 'APPROVE',
    };
    const pending = {
      ...active,
      revision: 4,
      events: [
        { ...supplier, action: 'CORRECT', actor_id: STAFF, revision: 4 },
      ],
    };
    db.suppliers.findFirst.mockResolvedValueOnce(pending);
    await send(path, { ...review, revision: 3 }).expect(409);
    db.suppliers.findFirst.mockResolvedValueOnce(pending);
    db.procurement_supplier_events.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ actor_id: STAFF_2 });
    await send(path, review).expect(403);
    expect(db.procurement_supplier_events.findFirst).toHaveBeenLastCalledWith({
      where: {
        ...scope,
        supplier_id,
        actor_id: STAFF_2,
        action: { in: ['CREATE', 'CORRECT'] },
        revision: { gt: 1, lt: 4 },
      },
      select: { actor_id: true },
    });
    expect(db.suppliers.updateMany).not.toHaveBeenCalled();
  });

  it('AC1/3 publishes only a different preparer’s purchasing currency; no ledger threshold authority', async () => {
    const path = '/currencies';
    const versions = db.procurement_currencies;
    await send(path, currencyDraft).expect(201);
    user.sub = STAFF_2;
    const publish = {
      action: 'PUBLISH',
      proposal_id: request_id,
      reason: 'Reviewed',
      intent_id,
    };
    versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...currencyDraft, actor_id: STAFF_2 });
    await send(path, publish).expect(403);
    versions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...currencyDraft, actor_id: STAFF });
    await send(path, publish).expect(201);
    expect(versions.create).toHaveBeenLastCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          ...scope,
          actor_id: STAFF_2,
          proposal_id: request_id,
          currency: 'KWD',
        }),
      }),
    );
    user.sub = STAFF;
    find.mockResolvedValue(null);
    policies.mockResolvedValueOnce([]);
    versions.findMany.mockResolvedValueOnce([
      { id: request_id, currency: 'KWD' },
    ]);
    await send('', { ...draft, currency: 'KWD' }).expect(201);
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ purchasing_policy_id: request_id }),
      }),
    );
  });

  it('AC1 follows scope and list bound cursors and shows publication proposals', async () => {
    process.env.ENCRYPTION_KEY = 'test-'.repeat(10);
    list.mockResolvedValueOnce([stored, { ...stored, id: order_id }]);
    suppliers.mockResolvedValueOnce([active, { ...active, id: order_id }]);
    db.procurement_currencies.findMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([
        { ...currencyDraft, id: supplier_id, actor_id: ADMIN },
        { ...currencyDraft, id: order_id, actor_id: STAFF },
      ])
      .mockResolvedValueOnce([{ id: supplier_id }]);
    user.sub = STAFF_2;
    const first = (await send('').query({ limit: 1 }).expect(200)).body;
    expect(first.proposals).toEqual([
      {
        id: supplier_id,
        currency: 'KWD',
        reason: 'Written policy',
        canPublish: true,
      },
    ]);
    expect(first.next_cursor).not.toBe(request_id);
    await send('')
      .query({
        limit: 1,
        cursor: first.next_cursor,
        supplierCursor: first.supplierCursor,
        policyCursor: first.policyCursor,
      })
      .expect(200);
    expect(list).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: { ...scope, id: { gt: request_id } },
        take: 2,
      }),
    );
    await send('/suppliers').query({ cursor: first.next_cursor }).expect(400);
    delete process.env.ENCRYPTION_KEY;
  });

  it('AC1 rejects malformed, stale and incomplete supplier revisions and reports ended rows', async () => {
    const path = '/suppliers';
    const ref = { supplier_id, revision: 2, intent_id, reason: 'Checked' };
    await send(path, { ...supplier, ...ref }).expect(400);
    await send(path, { ...supplier, name: undefined }).expect(400);
    await send(path, { ...ref, action: 'END', name: 'Forged' }).expect(400);
    await send(path, { ...supplier, action: 'CORRECT' }).expect(400);
    db.suppliers.findFirst.mockResolvedValueOnce(active);
    db.suppliers.updateMany.mockResolvedValueOnce({ count: 0 });
    await send(path, { ...ref, action: 'END' }).expect(409);
    user.sub = STAFF_2;
    const reviewed = {
      ...active,
      events: [{ action: 'APPROVE', revision: 2, reason: 'Reviewed' }],
    };
    db.suppliers.findFirst.mockResolvedValueOnce(reviewed);
    await send(path, { ...ref, action: 'APPROVE' }).expect(409);
    suppliers.mockResolvedValueOnce([{ ...reviewed, events: [] }]);
    await send(path).expect(409);
    const pending = {
      ...active,
      events: [
        { action: 'CORRECT', revision: 2, name: 'Corrected', actor_id: ADMIN },
      ],
    };
    suppliers.mockResolvedValueOnce([
      reviewed,
      { ...reviewed, ended_at: new Date() },
      pending,
      { ...pending, is_active: false },
    ]);
    expect((await send(path).expect(200)).body.suppliers).toMatchObject([
      { status: 'Approved' },
      { status: 'Ended' },
      { status: 'Pending', current_name: 'Shop' },
      { status: 'Blocked' },
    ]);
  });

  it('AC3 binds publication intent and rejects a foreign proposal', async () => {
    const path = '/currencies';
    const prior = {
      ...currencyDraft,
      id: request_id,
      actor_id: STAFF,
      proposal_id: null,
    };
    await send(path, { ...currencyDraft, currency: undefined }).expect(400);
    db.procurement_currencies.findFirst
      .mockResolvedValueOnce(prior)
      .mockResolvedValueOnce(prior);
    await send(path, currencyDraft).expect(201, { id: request_id });
    await send(path, { ...currencyDraft, currency: 'KES' }).expect(409);
    user.sub = STAFF_2;
    const publish = {
      action: 'PUBLISH',
      proposal_id: supplier_id,
      intent_id,
      reason: 'Review',
    };
    await send(path, publish).expect(404);
    db.procurement_currencies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ actor_id: ADMIN });
    await send(path, publish).expect(400);
    expect(db.procurement_currencies.create).not.toHaveBeenCalled();
  });

  it('AC3 keeps final outcomes and refuses issue when supplier is blocked', async () => {
    const show = (action: string) => ({
      ...stored,
      decisions: [{ action, reason: 'Checked', actor_id: ADMIN }],
    });
    const terminal = ['WITHDRAW', 'REJECT', 'RECEIVE', 'CANCEL'];
    list.mockResolvedValueOnce(terminal.map(show));
    expect((await send('').expect(200)).body.requests).toMatchObject([
      { status: 'Withdrawn', actions: [] },
      { status: 'Rejected', actions: [] },
      { status: 'Received', actions: [] },
      { status: 'Cancelled', actions: [] },
    ]);
    const issue = { ...decision, action: 'ISSUE' };
    find.mockResolvedValue({ ...stored, decisions: [approved] });
    suppliers.mockResolvedValueOnce([]);
    await send('/decisions', issue).expect(409);
    const issued = await send('/decisions', issue).expect(201);
    expect(issued.body).toEqual({
      request_id,
      order: {
        order_id,
        number: 1,
        currency: 'KES',
        total: '37.05',
        lines: [{ ...line, supplier_name: 'Shop' }],
      },
    });
    expect(db.procurement_order_lines.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { ...scope, request_id, order_id } }),
    );
    expect(db.procurement_orders.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ number: 1 }) }),
    );
    db.procurement_decisions.findFirst.mockResolvedValueOnce({
      ...issue,
      actor_id: STAFF,
      order_id,
    });
    await send('/decisions', issue).expect(201, issued.body);
    expect(db.procurement_orders.create).toHaveBeenCalledTimes(1);
    db.procurement_order_lines.findMany.mockResolvedValueOnce([]);
    await send('/decisions', issue).expect(409);
    db.procurement_order_lines.findMany.mockResolvedValueOnce([
      { ...stored.lines[0], quantity: 1 },
    ]);
    await send('/decisions', issue).expect(409);
  });
});
