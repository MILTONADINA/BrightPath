import { randomUUID } from 'crypto';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import { RecruitmentDeliveriesService } from '../../recruitment/recruitment-deliveries.service';
import { RecruitmentOffersService } from '../../recruitment/recruitment-offers.service';
import type { RequisitionActor } from '../../recruitment/recruitment-requisition-model.helper';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>(
    '../../recruitment/recruitment-live-grant.helper',
  ),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));
jest.mock('../../recruitment/recruitment-acceptance-evidence.helper', () => ({
  assertAcceptanceEvidence: jest.fn(() => Promise.resolve()),
}));

// The live grant re-read and the second-person rule are proved through the routes
// in recruitment-second-person.route.http.spec.ts; this file is about the rest.
jest.mock('../../recruitment/recruitment-live-grant.helper', () => ({
  assertRecruitmentGrantNow: jest.fn(),
  refuseOwnRecord: jest.fn(),
  refuseOwnRequisition: jest.fn(),
  refuseOwnCase: jest.fn(),
}));

// D3 primitive anchor for BPA-RECRUITMENT (features/feature-32-recruitment.md,
// US-32.5 / FR-003, FR-004; BP-EMPLOYMENT-OFFER-AC-001). The real offer and
// delivery services run against an in-memory store of the offer tables only;
// any other table (employment, staff, user_roles, notifications) throws.
// Transactions run one after another, as a serializable database would order
// them, so a race is expressed as two attempts in commit order.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const HR_OFFICER = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const APPLICATION = '6a000000-0000-4000-8000-000000000006';
const OFFER = '7f000000-0000-4000-8000-000000000001';
const TERMS_DIGEST = 'a'.repeat(64);
const ACCEPT_INTENT = '5a1e0000-0000-4000-8000-000000000501';
const WITHDRAW_INTENT = '5a1e0000-0000-4000-8000-000000000502';
const REJECT_INTENT = '5a1e0000-0000-4000-8000-000000000503';
const DELIVER_FAIL_INTENT = '5a1e0000-0000-4000-8000-000000000504';
const DELIVER_NO_RECEIPT_INTENT = '5a1e0000-0000-4000-8000-000000000505';
const DELIVER_OK_INTENT = '5a1e0000-0000-4000-8000-000000000506';

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

const UNIQUE: Record<string, string[][]> = {
  recruitment_offers: [],
  recruitment_offer_operation_intents: [['tenant_id', 'intent_id']],
  recruitment_offer_deliveries: [['tenant_id', 'intent_id']],
};

function issuedOffer(): Row {
  return {
    id: OFFER,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    candidate_ref: null,
    application_id: APPLICATION,
    version_no: 1,
    supersedes_offer_id: null,
    compensation_min: '1200.00',
    compensation_max: '1500.00',
    currency: 'KES',
    start_date: new Date('2027-01-15T00:00:00Z'),
    terms_ref: 'offer-terms-2027-v1',
    terms_digest: TERMS_DIGEST,
    state: 'issued',
    decision_evidence_ref: null,
    decided_at: null,
    decided_by_user_id: null,
    issued_at: new Date('2026-11-10T15:00:00Z'),
  };
}

function createStore() {
  let state: Record<string, Row[]> = {
    recruitment_offers: [issuedOffer()],
    recruitment_offer_operation_intents: [],
    recruitment_offer_deliveries: [],
    // Read (never written) before an acceptance: a withdrawn applicant stops it.
    recruitment_applications: [
      {
        id: APPLICATION,
        tenant_id: TENANT,
        organization_id: SCHOOL_A,
        status: 'submitted',
      },
    ],
  };
  const queries: Array<{ table: string; where: Where }> = [];
  const touched: string[] = [];
  const matches = (row: Row, where: Where = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const unique = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
  const delegate = (table: string) => ({
    findFirst: async ({ where }: { where: Where }) => {
      queries.push({ table, where });
      return state[table].find((row) => matches(row, where)) ?? null;
    },
    create: async ({ data }: { data: Row }) => {
      for (const keys of UNIQUE[table] ?? []) {
        if (state[table].some((row) => keys.every((k) => row[k] === data[k]))) {
          throw unique();
        }
      }
      const row: Row = {
        id: randomUUID(),
        recorded_at: new Date('2026-11-11T11:00:00Z'),
        ...data,
      };
      state[table].push(row);
      return row;
    },
    updateMany: async ({ where, data }: { where: Where; data: Row }) => {
      queries.push({ table, where });
      if (table !== 'recruitment_offers') {
        throw new Error(`offer path updated ${table}`);
      }
      const hits = state[table].filter((row) => matches(row, where));
      for (const hit of hits) Object.assign(hit, data);
      return { count: hits.length };
    },
  });
  const delegates: Record<string, unknown> = {};
  const tables: Record<string, unknown> = new Proxy(delegates, {
    get(target, prop) {
      if (typeof prop !== 'string') return undefined;
      if (prop === '$transaction') {
        return async (cb: (tx: unknown) => Promise<unknown>) => {
          const snapshot = structuredClone(state);
          try {
            return await cb(tables);
          } catch (error) {
            state = snapshot;
            throw error;
          }
        };
      }
      if (prop in state) return (target[prop] ??= delegate(prop));
      if (prop === 'then' || prop === 'constructor') return undefined;
      touched.push(prop);
      throw new Error(`offer path touched a foreign table: ${prop}`);
    },
  });
  return {
    tables,
    queries,
    touched,
    offer: () => state.recruitment_offers[0],
    deliveries: () => state.recruitment_offer_deliveries,
    intents: () => state.recruitment_offer_operation_intents,
  };
}

function setup() {
  const store = createStore();
  const prisma: PrismaService = Object.create(PrismaService.prototype);
  for (const prop of ['$transaction', ...Object.keys(UNIQUE)]) {
    Object.defineProperty(prisma, prop, { get: () => store.tables[prop] });
  }
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const actor = (organizationIds: string[] = [SCHOOL_A]): RequisitionActor => ({
    tenantId: TENANT,
    userId: HR_OFFICER,
    scope: { tenantWide: false, organizationIds },
  });
  return {
    store,
    audit,
    actor,
    offers: new RecruitmentOffersService(prisma, auditService),
    deliveries: new RecruitmentDeliveriesService(prisma, auditService),
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof DomainException) return error.code;
    throw error;
  }
  throw new Error('expected a refusal');
}

const TERMS_KEYS = [
  'compensation_min',
  'compensation_max',
  'currency',
  'start_date',
  'terms_ref',
  'terms_digest',
  'version_no',
] as const;

function termsOf(row: Row) {
  return Object.fromEntries(TERMS_KEYS.map((key) => [key, row[key]]));
}

describe('US-32.5 offer primitives (BP-EMPLOYMENT-OFFER)', () => {
  it('primitive: BP-EMPLOYMENT-OFFER-AC-001: Race accept/withdraw/reject with lost response', async () => {
    const { store, audit, actor, offers, deliveries } = setup();
    const terms = termsOf(store.offer());

    // A delivery failure changes neither the offer state nor its terms, and is
    // never reported as delivered.
    const failed = await deliveries.record(actor(), OFFER, {
      intent_id: DELIVER_FAIL_INTENT,
      channel: 'sandbox-email',
      accepted: false,
    });
    expect(failed.delivery.state).toBe('failed');
    expect(failed.offer.state).toBe('issued');
    // Provider "accepted" without a receipt is still not a delivery.
    const unreceipted = await deliveries.record(actor(), OFFER, {
      intent_id: DELIVER_NO_RECEIPT_INTENT,
      channel: 'sandbox-email',
      accepted: true,
    });
    expect(unreceipted.delivery.state).toBe('failed');
    expect(unreceipted.delivery.receipt_id).toBeNull();
    expect(store.offer().state).toBe('issued');
    expect(termsOf(store.offer())).toEqual(terms);
    // A replayed delivery result is the same record, not a second one.
    const replayedDelivery = await deliveries.record(actor(), OFFER, {
      intent_id: DELIVER_FAIL_INTENT,
      channel: 'sandbox-email',
      accepted: false,
    });
    expect(replayedDelivery.delivery.id).toBe(failed.delivery.id);
    expect(store.deliveries()).toHaveLength(2);

    // Race: the withdrawal commits first; the racing acceptance loses.
    const withdrawn = await offers.withdraw(actor(), OFFER, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(withdrawn.state).toBe('withdrawn');
    expect(
      await codeOf(
        offers.accept(actor(), OFFER, {
          intent_id: ACCEPT_INTENT,
          terms_digest: TERMS_DIGEST,
          acceptance_evidence_ref: 'evidence-acceptance-letter-01',
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(
      await codeOf(offers.reject(actor(), OFFER, { intent_id: REJECT_INTENT })),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(store.offer().state).toBe('withdrawn');
    expect(store.offer().decision_evidence_ref).toBeNull();

    // The withdrawal response was lost: the retry replays the same outcome and
    // writes no second transition or audit row.
    const auditCount = audit.logAwait.mock.calls.length;
    const retried = await offers.withdraw(actor(), OFFER, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(retried).toEqual(withdrawn);
    expect(audit.logAwait.mock.calls.length).toBe(auditCount);

    // The losing acceptance retried under its own intent still loses: there is
    // exactly one versioned outcome.
    expect(
      await codeOf(
        offers.accept(actor(), OFFER, {
          intent_id: ACCEPT_INTENT,
          terms_digest: TERMS_DIGEST,
          acceptance_evidence_ref: 'evidence-acceptance-letter-01',
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    // Reusing the withdrawal intent for another operation is an intent conflict.
    expect(
      await codeOf(
        offers.reject(actor(), OFFER, { intent_id: WITHDRAW_INTENT }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);

    const transitions = store
      .intents()
      .filter((row) => String(row.operation).startsWith('offer.'))
      .map((row) => row.operation)
      .filter((op) => op !== 'offer.deliver');
    expect(transitions).toEqual(['offer.withdraw']);
    // Terms never changed across the race and the delivery failures.
    expect(termsOf(store.offer())).toEqual(terms);

    // A delivery recorded after the outcome still changes nothing but its own row,
    // and "delivered" needs a provider receipt.
    const delivered = await deliveries.record(actor(), OFFER, {
      intent_id: DELIVER_OK_INTENT,
      channel: 'sandbox-email',
      accepted: true,
      receipt_id: 'sandbox-receipt-1',
    });
    expect(delivered.delivery.state).toBe('delivered');
    expect(delivered.offer.state).toBe('withdrawn');
    expect(termsOf(store.offer())).toEqual(terms);

    // An actor of another school cannot move the offer (not disclosed).
    expect(
      await codeOf(
        offers.accept(actor([SCHOOL_B]), OFFER, {
          intent_id: randomUUID(),
          terms_digest: TERMS_DIGEST,
          acceptance_evidence_ref: 'x',
        }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);

    for (const { where } of store.queries) {
      expect(where.tenant_id).toBe(TENANT);
    }
    expect(store.touched).toEqual([]);
  });

  it('FR-003: when acceptance wins, a stale terms version refuses and a lost acceptance replays once', async () => {
    const { store, actor, offers } = setup();
    expect(
      await codeOf(
        offers.accept(actor(), OFFER, {
          intent_id: randomUUID(),
          terms_digest: 'b'.repeat(64),
          acceptance_evidence_ref: 'evidence-acceptance-letter-01',
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_TERMS_MISMATCH);
    expect(store.offer().state).toBe('issued');

    const accepted = await offers.accept(actor(), OFFER, {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-acceptance-letter-01',
    });
    const replay = await offers.accept(actor(), OFFER, {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-acceptance-letter-01',
    });
    expect(replay).toEqual(accepted);
    expect(accepted.state).toBe('accepted');
    expect(
      await codeOf(
        offers.withdraw(actor(), OFFER, { intent_id: WITHDRAW_INTENT }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(store.offer().state).toBe('accepted');
    expect(store.touched).toEqual([]);
  });
});
