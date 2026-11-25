import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import {
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import {
  RELATIONSHIP_READ_PURPOSES_KEY,
  type RelationshipReadPurpose,
} from '../common/guards/relationship-read-purposes.decorator';
import { FinanceStudentRecordGuard } from './finance-student-record.guard';
import {
  assertPayerMayReadInvoice,
  payerAwareFinancialSummary,
  payerAwareInvoicePage,
  payerAwarePaymentHistory,
} from './finance-payer-read-filter.helper';

/**
 * FR-021 (BP-PAYER-LINK-001, BP-PAYER-LINK-AC-001), US-21.9 and matrix rows
 * P-02/P-03 of docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md
 * behind FR-012 (propagation) and FR-009 (server-derived scope).
 *
 * What the specification settles, and is proven here:
 * - "the payer sees/settles only delegated obligations" (RBAC.md:51-52, R4/R7)
 * - a payer of one learner never reads a sibling learner, another tenant's
 *   learner, or an ended relationship (FR-012: the next request denies)
 * - staff behaviour is unchanged.
 *
 * What the specification does NOT settle, and is therefore kept as today:
 * - whether a GUARDIAN who is not the payer may see obligations delegated to a
 *   different payer. The payer clause constrains the payer only; R4 says a
 *   payer link grants no guardian access, not the reverse. A guardian therefore
 *   keeps the learner read it already had, and the p3 matrix keeps this open
 *   under Q-05/Q-10.
 *
 * NOT_PROVEN: a payer statement (US-31.8). No controller admits a payer on
 * `GET /finance/students/:studentId/statement` (it is FIN_ROLES only), so the
 * statement read is not exercised for a payer here.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const OTHER_TENANT = '99999999-9999-4999-8999-999999999999';
const ORG = '22222222-2222-4222-8222-222222222222';
const ORG_B = '33333333-3333-4333-8333-333333333333';
const STUDENT_A = '44444444-4444-4444-8444-444444444444';
const STUDENT_B = '55555555-5555-4555-8555-555555555555';
const PAYER = '66666666-6666-4666-8666-666666666666';
const GUARDIAN_USER = '77777777-7777-4777-8777-777777777777';
const ON = { BP_FLAG_IDENTITY_RELATIONSHIPS: 'on' } as const;
const OFF = {} as const;

type Row = Record<string, unknown>;

function student(over: Row = {}): Row {
  return {
    id: STUDENT_A,
    tenant_id: TENANT,
    organization_id: ORG,
    profile_id: 'someone-else',
    current_status: 'active',
    withdrawal_date: null,
    deleted_at: null,
    ...over,
  };
}

function relationship(over: Row = {}): Row {
  return {
    tenant_id: TENANT,
    organization_id: ORG,
    learner_id: STUDENT_A,
    party_type: 'principal',
    party_id: PAYER,
    purpose: 'payer',
    state: 'active',
    effective_from: new Date('2026-01-01T00:00:00Z'),
    effective_to: null,
    ...over,
  };
}

function invoice(over: Row = {}): Row {
  return {
    id: 'inv-1',
    invoice_number: 'INV-1',
    student_id: STUDENT_A,
    organization_id: ORG,
    currency: 'KES',
    total_amount: '1500.00',
    amount_paid: '500.00',
    balance: '1000.00',
    due_date: new Date('2026-12-01'),
    status: 'issued',
    deleted_at: null,
    ...over,
  };
}

interface Fixture {
  students?: Row[];
  guardians?: Row[];
  legacyGuardians?: Row[];
  relationships?: Row[];
  invoices?: Row[];
}

function fakePrisma(fixture: Fixture = {}) {
  const students = fixture.students ?? [student()];
  const enrolments = students.map((row) => ({
    id: row.id,
    organization_id: row.organization_id,
    current_status: row.current_status,
    withdrawal_date: row.withdrawal_date,
    deleted_at: row.deleted_at,
  }));
  const legacy = fixture.legacyGuardians ?? [];
  return {
    students: {
      // The tenant predicate is the authority: another tenant's learner is not
      // found, exactly like an unknown id.
      findFirst: jest.fn(async (args: { where: Row }) => {
        // A caller may predicate the tenant flat or inside AND (the finance
        // student scope uses AND).
        const and = (args.where.AND as Row[] | undefined) ?? [];
        const tenantId =
          (args.where.tenant_id as string | undefined) ??
          and.map((clause) => clause.tenant_id).find(Boolean);
        const profileId = args.where.profile_id as string | undefined;
        return (
          students.find(
            (row) =>
              row.id === args.where.id &&
              row.tenant_id === tenantId &&
              (profileId === undefined || row.profile_id === profileId),
          ) ?? null
        );
      }),
      findMany: jest.fn(async () => enrolments),
    },
    guardians: {
      findMany: jest.fn(async () => fixture.guardians ?? []),
      findFirst: jest.fn(
        async (args: { where: Row }) =>
          legacy.find(
            (row) =>
              row.user_id === (args.where as { user_id?: string }).user_id &&
              row.tenant_id === args.where.tenant_id,
          ) ?? null,
      ),
    },
    learner_relationships: {
      findMany: jest.fn(async () => fixture.relationships ?? []),
    },
    invoices: { findMany: jest.fn(async () => fixture.invoices ?? []) },
    organizations: {
      findMany: jest.fn(async () => [{ id: ORG }, { id: ORG_B }]),
    },
  };
}

function reflectorFor(purposes: RelationshipReadPurpose[] | undefined) {
  return {
    getAllAndOverride: jest.fn((key: string) =>
      key === RELATIONSHIP_READ_PURPOSES_KEY ? purposes : undefined,
    ),
  } as never;
}

function contextFor(
  request: Row,
  overrides: { role?: string; studentId?: string } = {},
): ExecutionContext {
  request.user = { sub: PAYER, tenant_id: TENANT };
  request.userRoles = [overrides.role ?? 'parent'];
  request.authorizedRoles = [overrides.role ?? 'parent'];
  request.params = { studentId: overrides.studentId ?? STUDENT_A };
  // Handler and class carry no metadata here; the guard under test reads the
  // purposes through its own reflector stub.
  return new ExecutionContextHost([request, {}, {}], Object, () => undefined);
}

async function runGuard(
  fixture: Fixture,
  request: Row = {},
  options: {
    studentId?: string;
    role?: string;
    purposes?: RelationshipReadPurpose[] | undefined;
    env?: Record<string, string>;
  } = {},
) {
  const previous = process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
  if (options.env)
    process.env.BP_FLAG_IDENTITY_RELATIONSHIPS =
      options.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
  else delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
  const prisma = fakePrisma(fixture);
  const guard = new ParentChildGuard(
    prisma as never,
    reflectorFor(
      'purposes' in options ? options.purposes : ['guardian', 'payer'],
    ),
  );
  const context = contextFor(request, { role: options.role });
  if (options.studentId) {
    (request.params as Record<string, string>).studentId = options.studentId;
  }
  try {
    const allowed = await guard.canActivate(context);
    return { allowed, request, prisma };
  } finally {
    if (previous === undefined)
      delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    else process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = previous;
  }
}

describe('BP-PAYER-LINK-001 / US-21.9 payer read path by relationship purpose', () => {
  it('a payer who is not a guardian is admitted as payer with only delegated invoice ids', async () => {
    const { allowed, request } = await runGuard(
      {
        relationships: [relationship()],
        invoices: [invoice(), invoice({ id: 'inv-2', student_id: STUDENT_B })],
      },
      {},
      { env: ON },
    );
    expect(allowed).toBe(true);
    expect(request.relationshipReadAudience).toBe('payer');
    expect(request.relationshipReadInvoiceIds).toEqual(['inv-1']);
  });

  it('a payer of learner A cannot read learner B (sibling learner, same tenant)', async () => {
    await expect(
      runGuard(
        {
          students: [student(), student({ id: STUDENT_B })],
          relationships: [relationship()],
        },
        {},
        { studentId: STUDENT_B, env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a cross-tenant learner is refused even with a forged path id', async () => {
    await expect(
      runGuard(
        {
          students: [student({ tenant_id: OTHER_TENANT })],
          relationships: [relationship()],
        },
        {},
        { env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each([
    ['revoked', { state: 'revoked' }],
    ['disputed (custody hold)', { state: 'disputed' }],
    ['superseded', { state: 'superseded' }],
    ['expired', { effective_to: new Date('2026-06-01T00:00:00Z') }],
    ['not yet effective', { effective_from: new Date('2027-01-01T00:00:00Z') }],
  ])(
    'FR-012: an ended payer relationship (%s) is refused on the next request',
    async (_label, over) => {
      await expect(
        runGuard({ relationships: [relationship(over)] }, {}, { env: ON }),
      ).rejects.toBeInstanceOf(ForbiddenException);
    },
  );

  it('a payer relationship in another school of the tenant does not admit this learner', async () => {
    await expect(
      runGuard(
        { relationships: [relationship({ organization_id: ORG_B })] },
        {},
        { env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a guardian without the payer purpose keeps the learner summary and gets no payer rows', async () => {
    const { allowed, request } = await runGuard(
      {
        guardians: [{ id: 'g-1', user_id: GUARDIAN_USER, tenant_id: TENANT }],
        relationships: [
          relationship({
            party_type: 'guardian',
            party_id: 'g-1',
            purpose: 'guardian',
          }),
        ],
      },
      {},
      { env: ON, role: 'parent' },
    );
    expect(allowed).toBe(true);
    expect(request.relationshipReadAudience).toBe('guardian');
    expect(request.relationshipReadInvoiceIds).toBeUndefined();
  });

  it('staff are unchanged: no relationship read and no audience marker', async () => {
    const { allowed, request, prisma } = await runGuard(
      { relationships: [relationship()] },
      {},
      { role: 'admin', env: ON },
    );
    expect(allowed).toBe(true);
    expect(request.relationshipReadAudience).toBeUndefined();
    expect(prisma.learner_relationships.findMany).not.toHaveBeenCalled();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('flag OFF: the legacy guardian link still admits a guardian and never a payer', async () => {
    const guardian = await runGuard(
      {
        legacyGuardians: [{ id: 'g-1', user_id: PAYER, tenant_id: TENANT }],
        relationships: [
          relationship({
            purpose: 'guardian',
            party_type: 'guardian',
            party_id: 'g-1',
          }),
        ],
      },
      {},
      { env: OFF },
    );
    expect(guardian.request.relationshipReadAudience).toBe('guardian');

    await expect(
      runGuard({ relationships: [relationship()] }, {}, { env: OFF }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a route without the purpose declaration keeps the legacy guardian-only behaviour', async () => {
    await expect(
      runGuard(
        { relationships: [relationship()] },
        {},
        { purposes: undefined, env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('BP-PAYER-LINK-001 / US-21.9 payer-only finance read bodies', () => {
  const stmt = {
    invoices: [
      {
        id: 'inv-1',
        currency: 'KES',
        total_amount: '1500.00',
        amount_paid: '500.00',
      },
      {
        id: 'inv-2',
        currency: 'USD',
        total_amount: '50.00',
        amount_paid: '0.00',
      },
    ],
    payments: [
      { id: 'pay-1', invoice_id: 'inv-1', amount: '500.00' },
      { id: 'pay-2', invoice_id: 'inv-2', amount: '0.00' },
    ],
    summary: {
      totalInvoiced: null,
      totalPaid: null,
      totalOutstanding: null,
      currencies: ['KES', 'USD'],
      byCurrency: [],
    },
  };

  it('the summary of a payer is restricted to delegated obligations with recomputed totals', () => {
    const body = payerAwareFinancialSummary(stmt, {
      relationshipReadAudience: 'payer',
      relationshipReadInvoiceIds: ['inv-1'],
    });
    expect(body.invoices.map((row: Row) => row.id)).toEqual(['inv-1']);
    expect(body.payments.map((row: Row) => row.id)).toEqual(['pay-1']);
    expect(body.summary).toMatchObject({
      totalInvoiced: '1500.00',
      totalPaid: '500.00',
      balance: '1000.00',
      currencies: ['KES'],
    });
  });

  it('a guardian (and staff/self) summary is returned unchanged', () => {
    for (const audience of ['guardian', 'self', undefined] as const) {
      const body = payerAwareFinancialSummary(stmt, {
        relationshipReadAudience: audience,
      });
      expect(body.invoices).toBe(stmt.invoices);
      expect(body.summary.totalInvoiced).toBeNull();
      expect(body.summary.currencies).toEqual(['KES', 'USD']);
    }
  });

  it('an invoice page drops undelegated invoices and reports the smaller cohort', () => {
    const page = {
      data: [{ id: 'inv-1' }, { id: 'inv-2' }],
      meta: { limit: 25, total: 2, hasMore: false, nextCursor: null },
    };
    const out = payerAwareInvoicePage(page, {
      relationshipReadAudience: 'payer',
      relationshipReadInvoiceIds: ['inv-1'],
    });
    expect(out.data).toEqual([{ id: 'inv-1' }]);
    expect(out.meta).toMatchObject({ total: 1, hasMore: false });
  });

  it('a payment history keeps only settlements of delegated obligations', () => {
    const page = {
      data: [
        { id: 'pay-1', invoice_id: 'inv-1' },
        { id: 'pay-2', invoice_id: 'inv-2' },
        { id: 'pay-3', invoice_id: null },
      ],
      meta: { limit: 20, total: 3, hasMore: false, nextCursor: null },
    };
    const out = payerAwarePaymentHistory(page, {
      relationshipReadAudience: 'payer',
      relationshipReadInvoiceIds: ['inv-1'],
    });
    expect(out.data.map((row) => row.id)).toEqual(['pay-1']);
    expect(out.meta).toMatchObject({ total: 1 });
  });

  it('an undelegated invoice PDF answers 404 for a payer and is untouched otherwise', () => {
    expect(() =>
      assertPayerMayReadInvoice(
        {
          relationshipReadAudience: 'payer',
          relationshipReadInvoiceIds: ['inv-1'],
        },
        'inv-2',
      ),
    ).toThrow(NotFoundException);
    expect(() =>
      assertPayerMayReadInvoice(
        {
          relationshipReadAudience: 'payer',
          relationshipReadInvoiceIds: ['inv-1'],
        },
        'inv-1',
      ),
    ).not.toThrow();
    expect(() =>
      assertPayerMayReadInvoice(
        { relationshipReadAudience: 'guardian' },
        'inv-2',
      ),
    ).not.toThrow();
  });
});

describe('BP-PAYER-LINK-001 / US-21.9 payer read reads nothing it may not see', () => {
  it('the guard only ever adds a payer audience, never an empty delegation default', async () => {
    const { allowed, request, prisma } = await runGuard(
      {
        relationships: [relationship()],
        invoices: [invoice({ student_id: STUDENT_B })],
      },
      {},
      { env: ON },
    );
    expect(allowed).toBe(true);
    // The view has no delegated invoice for learner B, so the payer sees none.
    expect(request.relationshipReadInvoiceIds).toEqual([]);
    expect(prisma.invoices.findMany).toHaveBeenCalled();
  });
});

describe('BP-PAYER-LINK-001 / US-21.9 fee summary and invoice reads (FinanceStudentRecordGuard)', () => {
  async function runRecordGuard(
    fixture: Fixture,
    options: {
      role?: string;
      studentId?: string;
      env?: Record<string, string>;
    } = {},
  ) {
    const previous = process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    if (options.env) {
      process.env.BP_FLAG_IDENTITY_RELATIONSHIPS =
        options.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    } else {
      delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
    }
    const prisma = fakePrisma(fixture);
    const guard = new FinanceStudentRecordGuard(prisma as never);
    const request: Row = {
      user: { sub: PAYER, tenant_id: TENANT },
      userRoles: [options.role ?? 'parent'],
      authorizedRoles: [options.role ?? 'parent'],
      authorizedRoleRows: [
        {
          role: options.role ?? 'parent',
          tenant_id: TENANT,
          organization_id: ORG,
        },
      ],
      params: { studentId: options.studentId ?? STUDENT_A },
    };
    try {
      const allowed = await guard.canActivate(
        contextFor(request, { studentId: options.studentId }),
      );
      return { allowed, request, prisma };
    } finally {
      if (previous === undefined) {
        delete process.env.BP_FLAG_IDENTITY_RELATIONSHIPS;
      } else {
        process.env.BP_FLAG_IDENTITY_RELATIONSHIPS = previous;
      }
    }
  }

  it('a payer who is not a guardian is admitted and restricted to delegated obligations', async () => {
    const { allowed, request } = await runRecordGuard(
      {
        relationships: [relationship()],
        invoices: [invoice(), invoice({ id: 'inv-2', student_id: STUDENT_B })],
      },
      { env: ON },
    );
    expect(allowed).toBe(true);
    expect(request.relationshipReadAudience).toBe('payer');
    expect(request.relationshipReadInvoiceIds).toEqual(['inv-1']);
    expect(request.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: [ORG],
    });
  });

  it('an ended payer relationship is refused on the next request', async () => {
    await expect(
      runRecordGuard(
        { relationships: [relationship({ state: 'revoked' })] },
        { env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('a payer of learner A cannot read learner B', async () => {
    await expect(
      runRecordGuard(
        {
          students: [student(), student({ id: STUDENT_B })],
          relationships: [relationship()],
        },
        { studentId: STUDENT_B, env: ON },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('staff behaviour is unchanged: an ADMIN row passes without a relationship read', async () => {
    const { allowed, request, prisma } = await runRecordGuard(
      { relationships: [relationship()] },
      { role: 'admin', env: ON },
    );
    expect(allowed).toBe(true);
    expect(request.relationshipReadAudience).toBeUndefined();
    expect(prisma.learner_relationships.findMany).not.toHaveBeenCalled();
  });
});
