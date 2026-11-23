import {
  BadRequestException,
  RequestMethod,
  ValidationPipe,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { RESPONSE_DTO_KEY } from '../common/validation/response-projection';
import {
  EMPTY_RELEASE_ADMISSION,
  type ReleaseAdmissionSet,
} from '../release-authority/staging-boot-policy.loader';
import {
  GLOBAL_CRITERIA,
  type IdentityRequirementId,
} from './identity-requirement-gate';
import {
  IdentityPayerObligationPageDto,
  IdentityPayerObligationQueryDto,
} from './dto/identity-payer-obligations.dto';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from './learner-relationship-live-set.helper';
import { readPayerSelfObligations } from './learner-relationship-payer-self.helper';
import { LearnerRelationshipsSelfController } from './learner-relationships-self.controller';
import { RelationshipReleaseGate } from './learner-relationships-release.guard';

/**
 * P3 build step 5 (matrix row P-02): a payer read path that does not need a
 * guardian link. GET /relationships/me/obligations takes no parent, guardian
 * or student id; the principal, tenant and schools come from the verified
 * session, and the only authority is a LIVE `payer` relationship of that
 * principal (PURPOSE_PROJECTIONS.payer = delegated_obligations).
 *
 * Spec rows: FR-021 / BP-PAYER-LINK-AC-001 (R7) and its Gherkin "a payer who
 * is not a guardian" (feature 21 US-21.9), RBAC R4 (payer implies no
 * guardian access, and guardian implies no payer access), R14 sibling leaf,
 * FR-001 explicit predicates, FR-002 bounded contract, FR-005 release gate,
 * BP-BLUEPRINT-0253-R02-AC-001 visible per-item refusal with no substitute.
 */

const T = '00000000-0000-4000-8000-0000000000a1';
const OTHER_T = '00000000-0000-4000-8000-0000000000ff';
const ORG_A = '11111111-1111-4111-8111-11111111111a';
const ORG_B = '11111111-1111-4111-8111-11111111111b';
const PAYER = '33333333-3333-4333-8333-333333333333';
const L1 = '55555555-5555-4555-8555-555555555551';
const L3 = '55555555-5555-4555-8555-555555555553';
const INV1 = '99999999-9999-4999-8999-999999999991';
const INV2 = '99999999-9999-4999-8999-999999999992';
const INV3 = '99999999-9999-4999-8999-999999999993';
const INV4 = '99999999-9999-4999-8999-999999999994';
const PAST = new Date('2026-01-01T00:00:00.000Z');
const NOW = new Date('2026-11-22T12:00:00.000Z');
const DUE = new Date('2026-12-15T00:00:00.000Z');
const ON = { [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on' };

interface Rel {
  tenant_id: string;
  organization_id: string;
  learner_id: string;
  party_type: string;
  party_id: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
}

function rel(over: Partial<Rel> = {}): Rel {
  return {
    tenant_id: T,
    organization_id: ORG_A,
    learner_id: L1,
    party_type: 'principal',
    party_id: PAYER,
    purpose: 'payer',
    state: 'active',
    effective_from: PAST,
    effective_to: null,
    ...over,
  };
}

function invoice(
  id: string,
  learner: string,
  org: string,
  currency: string | null,
) {
  return {
    id,
    invoice_number: `INV-${id.slice(-2)}`,
    student_id: learner,
    organization_id: org,
    currency,
    total_amount: '1500.00',
    amount_paid: '500.00',
    balance: '1000.00',
    due_date: DUE,
    status: 'pending',
    deleted_at: null,
    tenant_id: T,
  };
}

const INVOICES = [
  invoice(INV1, L1, ORG_A, 'KES'),
  invoice(INV2, L1, ORG_B, 'KES'), // same learner, sibling leaf school
  invoice(INV3, L3, ORG_A, 'KES'), // learner the payer is only a guardian of
  invoice(INV4, L1, ORG_A, null), // delegated, but no currency
];

interface Where {
  tenant_id?: string;
  user_id?: string;
  organization_id?: { in?: string[] };
  student_id?: { in?: string[] };
  id?: { in?: string[]; gt?: string };
  OR?: { student_id?: string; organization_id?: string }[];
}
type Args = { where?: Where };

function world(relationships: Rel[]) {
  return {
    organizations: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        where?.tenant_id === T ? [{ id: ORG_A }, { id: ORG_B }] : [],
      ),
    },
    // The payer holds NO guardian record at all.
    guardians: { findMany: jest.fn(async () => []) },
    // Deliberately ignores `where`: every predicate must be re-checked.
    learner_relationships: { findMany: jest.fn(async () => relationships) },
    invoices: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        INVOICES.filter(
          (i) =>
            i.tenant_id === where?.tenant_id &&
            (where?.organization_id?.in ?? []).includes(i.organization_id) &&
            (!where?.student_id?.in ||
              where.student_id.in.includes(i.student_id)) &&
            (!where?.OR ||
              where.OR.some(
                (p) =>
                  p.student_id === i.student_id &&
                  p.organization_id === i.organization_id,
              )) &&
            (!where?.id?.in || where.id.in.includes(i.id)) &&
            (!where?.id?.gt || i.id > where.id.gt),
        ),
      ),
    },
    students: {
      findMany: jest.fn(async ({ where }: Args = {}) =>
        [
          {
            id: L1,
            organization_id: ORG_A,
            current_status: 'active',
            withdrawal_date: null,
            deleted_at: null,
          },
          {
            id: L3,
            organization_id: ORG_A,
            current_status: 'active',
            withdrawal_date: null,
            deleted_at: null,
          },
        ].filter(
          (s) => where?.tenant_id === T && (where?.id?.in ?? []).includes(s.id),
        ),
      ),
    },
  };
}

const ctx = {
  tenantId: T,
  actorUserId: PAYER,
  scope: { tenantWide: true, organizationIds: [] as string[] },
};

describe('BP-PAYER-LINK-001 P-02 payer reads delegated obligations without a guardian link', () => {
  it('BP-PAYER-LINK-001 FR-021 P-02 PROVEN: a payer who is not a guardian (no guardian record, no guardian link) sees exactly the delegated obligation with its exact Decimal strings', async () => {
    const w = world([rel(), rel({ purpose: 'guardian', learner_id: L3 })]);
    const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    expect(page.items).toEqual([
      {
        invoice_id: INV1,
        invoice_number: 'INV-91',
        learner_id: L1,
        organization_id: ORG_A,
        currency: 'KES',
        total_amount: '1500.00',
        amount_paid: '500.00',
        balance: '1000.00',
        due_date: DUE.toISOString(),
        status: 'pending',
      },
    ]);
    expect(page.complete).toBe(true);
    expect(page.next_cursor).toBeNull();
  });

  it('BP-PAYER-LINK-001 R4 P-02 PROVEN: a live guardian relationship of the same principal delegates no obligation', async () => {
    const w = world([rel({ purpose: 'guardian', learner_id: L3 })]);
    const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    expect(page.items).toEqual([]);
    expect(page.refusals).toEqual([]);
    expect(w.invoices.findMany).not.toHaveBeenCalled();
  });

  it('BP-PAYER-LINK-001 BP-BLUEPRINT-0253-R02-AC-001 P-02 PROVEN: a delegated item with no currency is a visible refusal, never a defaulted currency', async () => {
    const w = world([rel()]);
    const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    expect(page.refusals).toEqual([
      { invoice_id: INV4, reason: 'currency_missing' },
    ]);
  });

  it('BP-PAYER-LINK-001 R14 P-02 PROVEN: an obligation of the same learner at a sibling leaf school is neither listed nor disclosed as a refusal', async () => {
    const w = world([rel()]);
    const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    const ids = [
      ...page.items.map((i) => i.invoice_id),
      ...page.refusals.map((r) => r.invoice_id),
    ];
    expect(ids).not.toContain(INV2);
    expect(ids).not.toContain(INV3);
  });

  it.each([
    ['revoked', { state: 'revoked' }],
    ['disputed', { state: 'disputed' }],
    ['ended', { effective_to: PAST }],
    ['another tenant', { tenant_id: OTHER_T }],
    ['another principal', { party_id: '33333333-3333-4333-8333-3333333333ee' }],
    ['a sponsor purpose', { purpose: 'sponsor' }],
  ])(
    'BP-PAYER-LINK-001 FR-021 P-02 PROVEN: a %s payer relationship delegates nothing',
    async (_label, over) => {
      const w = world([rel(over)]);
      const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
      expect(page.items).toEqual([]);
      expect(page.refusals).toEqual([]);
    },
  );

  it('BP-PAYER-LINK-001 FR-001 P-02 PROVEN: every query carries the tenant predicate and the obligation read carries the school predicate', async () => {
    const w = world([rel()]);
    await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    const first = <T>(m: jest.Mock): T =>
      (m.mock.calls[0] as [{ where: T }])[0].where;
    expect(first<Where>(w.organizations.findMany).tenant_id).toBe(T);
    expect(first<Where>(w.guardians.findMany)).toEqual(
      expect.objectContaining({ tenant_id: T, user_id: PAYER }),
    );
    for (const call of w.learner_relationships.findMany.mock
      .calls as unknown[][]) {
      expect((call[0] as { where: Where }).where).toEqual(
        expect.objectContaining({
          tenant_id: T,
          organization_id: { in: [ORG_A, ORG_B] },
          purpose: 'payer',
        }),
      );
    }
    expect(first<Where>(w.invoices.findMany)).toEqual(
      expect.objectContaining({
        tenant_id: T,
        organization_id: { in: [ORG_A, ORG_B] },
        OR: [{ student_id: L1, organization_id: ORG_A }],
      }),
    );
    expect(first<Where>(w.invoices.findMany).student_id).toBeUndefined();
  });

  it('BP-PAYER-LINK-001 R14 P-02 PROVEN: list mode reads only delegated (learner, school) pairs, so an undelegated invoice id never reaches the response or the keyset cursor', async () => {
    // Scope covers ORG_A and ORG_B; the payer relationship covers L1 at ORG_A only.
    const w = world([rel()]);
    const page = await readPayerSelfObligations(w, ctx, {}, ON, NOW);
    const read = (await w.invoices.findMany.mock.results[0].value) as {
      id: string;
      organization_id: string;
    }[];
    expect(read.every((i) => i.organization_id === ORG_A)).toBe(true);
    expect(read.map((i) => i.id)).not.toContain(INV2);
    expect(read.map((i) => i.id)).not.toContain(INV3);
    expect([page.next_cursor]).not.toContain(INV2);
    expect([page.next_cursor]).not.toContain(INV3);
  });

  it('BP-PAYER-LINK-001 FR-005 P-02 PROVEN: flag OFF the operation is disabled before any read', async () => {
    const w = world([rel()]);
    await expect(
      readPayerSelfObligations(w, ctx, {}, {}, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.RELEASE_OPERATION_DISABLED,
    });
    expect(w.guardians.findMany).not.toHaveBeenCalled();
    expect(w.learner_relationships.findMany).not.toHaveBeenCalled();
  });
});

function admitting(requirement: IdentityRequirementId): ReleaseAdmissionSet {
  return {
    ...EMPTY_RELEASE_ADMISSION,
    admitted: new Set<IdentityRequirementId>([requirement]),
    cellOverrides: {
      [requirement]: Object.fromEntries(
        GLOBAL_CRITERIA.map((c) => [c, 'APPLIES']),
      ),
    },
  };
}

describe('BP-PAYER-LINK-001 P-02 GET /relationships/me/obligations route', () => {
  const handler = Object.getOwnPropertyDescriptor(
    LearnerRelationshipsSelfController.prototype,
    'myObligations',
  )?.value as object;

  it('BP-PAYER-LINK-001 FR-009 P-02 PROVEN: a GET with no path parameter, no ParentChildGuard and a projected page response', () => {
    expect(handler).toBeDefined();
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe(
      'relationships/me/obligations',
    );
    expect(Reflect.getMetadata(METHOD_METADATA, handler)).toBe(
      RequestMethod.GET,
    );
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([UserRole.PARENT]);
    expect(Reflect.getMetadata(RESPONSE_DTO_KEY, handler)).toBe(
      IdentityPayerObligationPageDto,
    );
    const guards = [
      ...((Reflect.getMetadata(
        GUARDS_METADATA,
        LearnerRelationshipsSelfController,
      ) ?? []) as unknown[]),
      ...((Reflect.getMetadata(GUARDS_METADATA, handler) ?? []) as unknown[]),
    ];
    expect(guards).not.toContain(ParentChildGuard);
  });

  it('BP-PAYER-LINK-001 FR-005 P-02 PROVEN: the payer row must itself be admitted; nothing admitted or only the guardian row answers disabled before any read', async () => {
    const prior = process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
    process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = 'on';
    const req = {
      user: { sub: PAYER, tenant_id: T },
      organizationScope: ctx.scope,
    };
    try {
      for (const release of [
        EMPTY_RELEASE_ADMISSION,
        admitting('BP-GUARDIAN-LINK-001'),
      ]) {
        const w = world([rel()]);
        const c = new LearnerRelationshipsSelfController(
          w as never,
          new RelationshipReleaseGate(release),
        );
        await expect(c.myObligations({}, req as never)).rejects.toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        });
        expect(w.organizations.findMany).not.toHaveBeenCalled();
        expect(w.learner_relationships.findMany).not.toHaveBeenCalled();
      }
      const admitted = world([rel()]);
      const open = new LearnerRelationshipsSelfController(
        admitted as never,
        new RelationshipReleaseGate(admitting('BP-PAYER-LINK-001')),
      );
      const page = await open.myObligations({}, req as never);
      expect(page.items.map((i) => i.invoice_id)).toEqual([INV1]);
    } finally {
      if (prior === undefined)
        delete process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV];
      else process.env[IDENTITY_RELATIONSHIPS_FLAG_ENV] = prior;
    }
  });
});

describe('BP-PAYER-LINK-001 FR-002 P-02 payer obligation query contract', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
    exceptionFactory: (errors) => new BadRequestException(errors),
  });
  const meta = {
    type: 'query' as const,
    metatype: IdentityPayerObligationQueryDto,
  };

  it('BP-PAYER-LINK-001 FR-002 P-02 PROVEN: only an optional UUID cursor is accepted; a student, parent or guardian id is rejected', async () => {
    await expect(pipe.transform({ cursor: INV1 }, meta)).resolves.toEqual({
      cursor: INV1,
    });
    await expect(pipe.transform({ cursor: 'x' }, meta)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    for (const key of ['studentId', 'student_id', 'parentId', 'guardian_id']) {
      await expect(pipe.transform({ [key]: L1 }, meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    }
  });
});
