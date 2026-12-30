import { readFileSync } from 'fs';
import { join } from 'path';
import {
  ExecutionContext,
  INestApplication,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { Prisma } from '@prisma/client';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';
import { resetPurposeKeysForTest } from '../../common/purpose-keys.helper';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RELEASE_ADMISSION_SET } from '../../release-authority/release-admission-set.provider';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../../release-authority/staging-boot-policy.loader';
import { buildFinanceReleaseAdmission } from '../applicability/finance-collection-release-admission.helper';
import { FinanceCollectionCapabilityService } from '../finance-collection-capability.service';
import { FinanceLedgerReversalController } from './ledger-reversal.controller';
import { FinanceLedgerReversalService } from './ledger-reversal.service';
import {
  APPROVER,
  PAYER,
  PREPARER,
  SCHOOL,
  SETTLEMENT,
  TENANT,
  ledgerStore,
} from './ledger.spec-helper';

/**
 * BP-PAYMENT-REVERSAL-001 finance.reversal.list (release catalogue entry,
 * GET /api/v1/finance/reversals, effect NONE, cursor page max 100). One
 * conformance suite over the real route: controller, guard chain, DTO pipe,
 * service and the ledger query. Only the persistence client and the
 * authentication boundary are doubles (see the store and fakeSupabase below).
 *
 * Clause map (catalogue entry clauses):
 *  (1) refusal: unauthenticated / wrong-capability / unsigned-release callers,
 *      denial logged with the operation only;
 *  (2) tenant isolation; (3) school scope, asserted on the where clause;
 *  (4) pagination; (5) projection; (6) money wire form; (7) read only.
 */
const PRINCIPAL_TEACHER = '77777777-0000-4000-8000-000000000001';
const PRINCIPAL_NOGRANT = '77777777-0000-4000-8000-000000000002';
const OTHER_TENANT = '19999999-1111-4111-8111-111111111111';
const OTHER_SCHOOL = '29999999-2222-4222-8222-222222222222';
const ROW_PAST = new Date('2026-01-01T00:00:00Z');
const RELEASE_SIGNED: ReleaseAdmissionSet = {
  ...EMPTY_RELEASE_ADMISSION,
  finance: buildFinanceReleaseAdmission(['BP-PAYMENT-REVERSAL-001'], {
    'BP-PAYMENT-REVERSAL-001': { '005': 'APPLIES' },
  }),
};

type Row = Record<string, unknown>;

const rid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

/** A reversal header row as the ledger stores it, payer field included. */
function reversal(id: string, over: Row = {}): Row {
  return {
    id,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    kind: 'reversal',
    origin: 'manual',
    obligation_id: null,
    settlement_id: SETTLEMENT,
    amount: new Prisma.Decimal('250.00'),
    currency: 'KES',
    status: 'requested',
    correction_of: null,
    version: 1,
    payer_ref: PAYER,
    requested_by: PREPARER,
    intent_id: rid(9999),
    decision_digest: 'digest-secret',
    ...over,
  };
}

// Grants are read only from the access_grants store with the explicit tenant
// predicate (school-capability-grants.helper.ts). Stub the store by its
// where-clause shape so the real capability service decides scope.
const GRANTS = [
  {
    id: rid(501),
    tenant_id: TENANT,
    scope_kind: 'SCHOOL',
    principal_id: PREPARER,
    role: 'finance_preparer',
    status: 'ACTIVE',
    effective_from: ROW_PAST,
    effective_to: null,
    organization_id: SCHOOL,
  },
  {
    id: rid(502),
    tenant_id: TENANT,
    scope_kind: 'SCHOOL',
    principal_id: APPROVER,
    role: 'finance_approver',
    status: 'ACTIVE',
    effective_from: ROW_PAST,
    effective_to: null,
    organization_id: OTHER_SCHOOL,
  },
  {
    id: rid(503),
    tenant_id: TENANT,
    scope_kind: 'SCHOOL',
    principal_id: PRINCIPAL_TEACHER,
    role: 'teacher',
    status: 'ACTIVE',
    effective_from: ROW_PAST,
    effective_to: null,
    organization_id: SCHOOL,
  },
];

function grantStore() {
  return {
    findMany: jest.fn(
      ({
        where,
        take,
      }: {
        where: {
          tenant_id: string;
          scope_kind: string;
          principal_id: string;
          role: { in: string[] };
          status: string;
        };
        take: number;
      }) =>
        Promise.resolve(
          GRANTS.filter(
            (g) =>
              g.tenant_id === where.tenant_id &&
              g.scope_kind === where.scope_kind &&
              g.principal_id === where.principal_id &&
              where.role.in.includes(g.role) &&
              g.status === where.status,
          ).slice(0, take),
        ),
    ),
  };
}

function organizationStore() {
  const orgs = [
    {
      id: SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
    {
      id: OTHER_SCHOOL,
      tenant_id: TENANT,
      type: 'school',
      is_active: true,
      archived_at: null,
    },
  ];
  return {
    findMany: jest.fn(
      ({
        where,
        take,
      }: {
        where: { id: { in: string[] }; tenant_id: string };
        take: number;
      }) =>
        Promise.resolve(
          orgs
            .filter(
              (o) =>
                where.id.in.includes(o.id) && o.tenant_id === where.tenant_id,
            )
            .slice(0, take),
        ),
    ),
  };
}

/**
 * Authentication boundary double: no Authorization header is refused with
 * 401 before any guard below it runs; a bearer names the principal. The real
 * JWT validation is covered by auth/supabase.guard.spec.ts.
 */
const fakeSupabase = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<{
      headers: { authorization?: string };
      user?: { sub: string; tenant_id: string };
    }>();
    const auth = req.headers.authorization;
    if (!auth) throw new UnauthorizedException();
    req.user = { sub: auth.replace('Bearer ', ''), tenant_id: TENANT };
    return true;
  },
};

async function boot(release: ReleaseAdmissionSet = RELEASE_SIGNED) {
  const store = ledgerStore();
  const grants = grantStore();
  const orgs = organizationStore();
  const prisma = {
    ...store.prisma,
    access_grants: grants,
    access_grant_revocations: { findMany: jest.fn(() => Promise.resolve([])) },
    organizations: orgs,
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [FinanceLedgerReversalController],
    providers: [
      FinanceLedgerReversalService,
      FinanceCollectionCapabilityService,
      { provide: PrismaService, useValue: prisma },
      { provide: RELEASE_ADMISSION_SET, useValue: release },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(fakeSupabase)
    .compile();
  const app: INestApplication = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return {
    app,
    store,
    prisma,
    grants,
    orgs,
    service: moduleRef.get(FinanceLedgerReversalService),
  };
}

const list = (app: INestApplication, principal: string | null, query = '') => {
  const req = request(app.getHttpServer()).get(`/finance/reversals${query}`);
  return principal ? req.set('Authorization', `Bearer ${principal}`) : req;
};

/** Seeds the two-school, two-tenant fixture used by clauses 2 and 3. */
function seedFixture(store: ReturnType<typeof ledgerStore>) {
  const rows = store.tx.ledger_adjustments.rows;
  rows.push(
    reversal(rid(1)),
    reversal(rid(2)),
    reversal(rid(3), { status: 'applied' }),
    reversal(rid(4), { kind: 'credit', status: 'requested' }),
    // Same tenant, the sibling school: must never reach a SCHOOL-only principal.
    reversal(rid(5), { organization_id: OTHER_SCHOOL }),
    reversal(rid(6), { organization_id: OTHER_SCHOOL }),
    // Another tenant, carrying the caller's school id: tenant predicate only.
    reversal(rid(7), { tenant_id: OTHER_TENANT }),
  );
}

describe('BP-PAYMENT-REVERSAL-001 finance.reversal.list conformance', () => {
  let logWarn: jest.SpyInstance;
  // The list cursor is MACed under the ENCRYPTION_KEY purpose key; a missing
  // root fails closed (500). Same labelled test root as the other cursor specs.
  const priorRoot = process.env.ENCRYPTION_KEY;

  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'ledger-reversal-list-conformance-spec-root';
    resetPurposeKeysForTest();
  });

  afterAll(() => {
    if (priorRoot === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = priorRoot;
    resetPurposeKeysForTest();
  });

  beforeEach(() => {
    logWarn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('clause (1) refusal before any read', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (1) an unauthenticated caller is refused with 401 and no ledger read happens', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, null);
        expect(res.status).toBe(401);
        expect(store.tx.ledger_adjustments.findMany).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    });

    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (1) a wrong-capability caller (teacher, or no grant) is refused with 403, reads nothing, and the denial log carries the operation only', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        for (const principal of [PRINCIPAL_TEACHER, PRINCIPAL_NOGRANT]) {
          const res = await list(app, principal);
          expect(res.status).toBe(403);
        }
        expect(store.tx.ledger_adjustments.findMany).not.toHaveBeenCalled();
        const logged = logWarn.mock.calls.map((c) => String(c[0]));
        expect(logged).toEqual([
          'denied capability=finance.adjustment.read',
          'denied capability=finance.adjustment.read',
        ]);
        for (const line of logged) {
          expect(line).not.toContain(TENANT);
          expect(line).not.toContain(SCHOOL);
          expect(line).not.toContain(PRINCIPAL_TEACHER);
          expect(line).not.toContain(PRINCIPAL_NOGRANT);
        }
      } finally {
        await app.close();
      }
    });

    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (1) with the release row unsigned (production) the route answers 404 RELEASE.OPERATION.DISABLED before any ledger read', async () => {
      const { app, store } = await boot(EMPTY_RELEASE_ADMISSION);
      try {
        seedFixture(store);
        const res = await list(app, PREPARER);
        expect(res.status).toBe(404);
        expect(res.text).toContain('RELEASE.OPERATION.DISABLED');
        expect(store.tx.ledger_adjustments.findMany).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (2) tenant isolation', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (2) another tenant reversal never appears, even at the caller school id', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, PREPARER, '?limit=100');
        expect(res.status).toBe(200);
        const ids = res.body.data.map((r: { id: string }) => r.id);
        expect(ids).toEqual([rid(1), rid(2), rid(3)]);
        expect(ids).not.toContain(rid(7));
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (3) school scope (two-school fixture)', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (3) a principal granted school A never sees school B reversals in the same tenant, and the query sends both predicates', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, PREPARER, '?limit=100');
        expect(res.status).toBe(200);
        const ids = res.body.data.map((r: { id: string }) => r.id);
        expect(ids).not.toContain(rid(5));
        expect(ids).not.toContain(rid(6));
        const where =
          store.tx.ledger_adjustments.findMany.mock.calls[0][0].where;
        expect(where).toEqual({
          tenant_id: TENANT,
          kind: 'reversal',
          organization_id: { in: [SCHOOL] },
        });
      } finally {
        await app.close();
      }
    });

    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (3) the sibling principal granted only school B sees only school B', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, APPROVER, '?limit=100');
        expect(res.status).toBe(200);
        expect(res.body.data.map((r: { id: string }) => r.id)).toEqual([
          rid(5),
          rid(6),
        ]);
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (4) pagination', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (4) default page is 50, a limit of 100 is honoured, and a limit over 100 is refused without a read', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        for (let n = 100; n < 260; n += 1) {
          store.tx.ledger_adjustments.rows.push(reversal(rid(n)));
        }
        const def = await list(app, PREPARER);
        expect(def.status).toBe(200);
        expect(def.body.data).toHaveLength(50);
        expect(def.body.complete).toBe(false);
        expect(def.body.next_cursor).toEqual(expect.any(String));
        expect(store.tx.ledger_adjustments.findMany.mock.calls[0][0].take).toBe(
          51,
        );

        const max = await list(app, PREPARER, '?limit=100');
        expect(max.status).toBe(200);
        expect(max.body.data).toHaveLength(100);
        expect(store.tx.ledger_adjustments.findMany.mock.calls[1][0].take).toBe(
          101,
        );

        const calls = store.tx.ledger_adjustments.findMany.mock.calls.length;
        const over = await list(app, PREPARER, '?limit=101');
        expect(over.status).toBe(400);
        expect(store.tx.ledger_adjustments.findMany.mock.calls.length).toBe(
          calls,
        );
      } finally {
        await app.close();
      }
    });

    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (4) the service itself clamps a direct caller to 100', async () => {
      const { app, store, service } = await boot();
      try {
        seedFixture(store);
        const scope = { tenantWide: false, organizationIds: [SCHOOL] };
        await service.list(TENANT, scope, { limit: 500 });
        expect(store.tx.ledger_adjustments.findMany.mock.calls[0][0].take).toBe(
          101,
        );
      } finally {
        await app.close();
      }
    });

    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (4) the cursor walks every row once in order, and a cursor never crosses scope, status or integrity', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const seen: string[] = [];
        let cursor: string | null = null;
        let pages = 0;
        do {
          const q = `?status=requested&limit=1${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`;
          const res = await list(app, PREPARER, q);
          expect(res.status).toBe(200);
          seen.push(...res.body.data.map((r: { id: string }) => r.id));
          cursor = res.body.next_cursor;
          pages += 1;
        } while (cursor && pages < 10);
        // Only SCHOOL requested reversals: rid(1), rid(2). Credit and applied excluded.
        expect(seen).toEqual([rid(1), rid(2)]);

        const first = await list(app, PREPARER, '?status=requested&limit=1');
        const minted = first.body.next_cursor as string;
        expect(typeof minted).toBe('string');
        // Same cursor, sibling-school principal: refused, never a seek.
        const crossScope = await list(
          app,
          APPROVER,
          `?status=requested&limit=1&cursor=${encodeURIComponent(minted)}`,
        );
        expect(crossScope.status).toBe(400);
        // Same cursor, different status filter: refused.
        const crossFilter = await list(
          app,
          PREPARER,
          `?limit=1&cursor=${encodeURIComponent(minted)}`,
        );
        expect(crossFilter.status).toBe(400);
        // Tampered MAC: refused.
        const tampered = await list(
          app,
          PREPARER,
          `?status=requested&limit=1&cursor=${encodeURIComponent(minted.slice(0, -1) + (minted.endsWith('A') ? 'B' : 'A'))}`,
        );
        expect(tampered.status).toBe(400);
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (5) projection', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (5) each row carries exactly the reversal header fields and no payer, student, tenant, school, intent or decision fields', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, PREPARER, '?limit=100');
        expect(res.status).toBe(200);
        expect(Object.keys(res.body.data[0]).sort()).toEqual(
          [
            'amount',
            'correction_of',
            'currency',
            'id',
            'is_payment',
            'kind',
            'obligation_id',
            'origin',
            'settlement_id',
            'status',
            'version',
          ].sort(),
        );
        expect(res.text).not.toContain(PAYER);
        expect(res.text).not.toContain(PREPARER);
        expect(res.text).not.toContain('digest-secret');
        expect(res.text).not.toContain(rid(9999));
        expect(res.body.data[0].is_payment).toBe(false);
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (6) money wire form', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (6) amount is a JSON string with two decimals, as the OpenAPI document and the column declare', async () => {
      const { app, store } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, PREPARER, '?limit=100');
        expect(res.status).toBe(200);
        expect(res.body.data[0].amount).toBe('250.00');
        expect(typeof res.body.data[0].amount).toBe('string');
        const openapi: unknown = JSON.parse(
          readFileSync(join(__dirname, '../../../openapi.json'), 'utf8'),
        );
        expect(openapi).toMatchObject({
          components: {
            schemas: {
              FinanceLedgerAdjustmentResponseDto: {
                properties: { amount: { type: 'string' } },
              },
            },
          },
          paths: { '/api/v1/finance/reversals': { get: expect.any(Object) } },
        });
        const schema = readFileSync(
          join(__dirname, '../../../prisma/schema.prisma'),
          'utf8',
        );
        expect(schema).toMatch(
          /model ledger_adjustments \{[\s\S]*?amount\s+Decimal\s+@db\.Decimal\(15, 2\)/,
        );
      } finally {
        await app.close();
      }
    });
  });

  describe('clause (7) read only', () => {
    it('BP-PAYMENT-REVERSAL-001 finance.reversal.list (7) the list needs no idempotency key, refuses an intent field, and writes no row, transaction or audit row', async () => {
      const { app, store, prisma } = await boot();
      try {
        seedFixture(store);
        const res = await list(app, PREPARER, '?limit=100');
        expect(res.status).toBe(200);
        const refused = await list(app, PREPARER, `?intent_id=${rid(8888)}`);
        expect(refused.status).toBe(400);
        const t = store.tx.ledger_adjustments;
        expect(t.create).not.toHaveBeenCalled();
        expect(t.updateMany).not.toHaveBeenCalled();
        expect(prisma.$transaction).not.toHaveBeenCalled();
        expect(store.audit.create).not.toHaveBeenCalled();
      } finally {
        await app.close();
      }
    });
  });
});
