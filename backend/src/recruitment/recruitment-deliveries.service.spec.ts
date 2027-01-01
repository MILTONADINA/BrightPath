import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { RecruitmentDeliveriesService } from './recruitment-deliveries.service';
import { RecruitmentOffersService } from './recruitment-offers.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import type { RecordOfferDeliveryDto } from './recruitment-delivery.dto';

// The live grant read under the school lock and the evidence row are proved
// through the routes (recruitment-write-authority and whole-way specs).
jest.mock('./recruitment-live-grant.helper', () => ({
  ...jest.requireActual<object>('./recruitment-live-grant.helper'),
  assertRecruitmentGrantNow: jest.fn(() => Promise.resolve()),
  recruitmentGrantHeldNow: jest.fn(() => Promise.resolve(true)),
}));
jest.mock('./recruitment-acceptance-evidence.helper', () => ({
  assertAcceptanceEvidence: jest.fn(() => Promise.resolve()),
}));

// Spec: features/feature-32-recruitment.md FR-004 (accept, withdraw and reject
// race, and a lost response, leave one versioned outcome; a notification failure
// never changes the decision or the accepted terms and never fabricates
// delivery). Acceptance: BP-EMPLOYMENT-OFFER-AC-001. The in-memory store holds
// only the offer tables, so any stray write elsewhere fails the test.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const OFFER = '6f000000-0000-4000-8000-000000000001';
const OTHER_SCHOOL_OFFER = '6f000000-0000-4000-8000-000000000002';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const TERMS_DIGEST = 'b'.repeat(64);
const APPLICATION = '6a000000-0000-4000-8000-000000000006';
const ACCEPT_INTENT = '5a1e0000-0000-4000-8000-000000000401';
const WITHDRAW_INTENT = '5a1e0000-0000-4000-8000-000000000402';
const DELIVERY_INTENT = '5a1e0000-0000-4000-8000-000000000403';
const RETRY_INTENT = '5a1e0000-0000-4000-8000-000000000404';
const SECOND_DELIVERY_INTENT = '5a1e0000-0000-4000-8000-000000000405';
const RECEIPT = 'sandbox-receipt-0001';

type Row = Record<string, unknown>;

function offer(overrides: Row = {}): Row {
  return {
    id: OFFER,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    application_id: APPLICATION,
    candidate_ref: 'candidate-ref-001',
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
    issued_by_user_id: ACTOR,
    issued_at: new Date('2026-11-10T15:00:00Z'),
    ...overrides,
  };
}

function createStore(offers: Row[] = [offer()]) {
  let state = {
    offers,
    intents: [] as Row[],
    deliveries: [] as Row[],
  };
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const tables = {
    recruitment_requisitions: {
      findFirst: async () => null,
    },
    // Acceptance reads the application: this one has not been withdrawn.
    recruitment_applications: {
      findFirst: async () => ({ id: APPLICATION, status: 'submitted' }),
    },
    recruitment_offers: {
      findFirst: async ({ where }: { where: Row }) =>
        state.offers.find((row) => matches(row, where)) ?? null,
      updateMany: async ({ where, data }: { where: Row; data: Row }) => {
        const hits = state.offers.filter((row) => matches(row, where));
        for (const hit of hits) Object.assign(hit, data);
        return { count: hits.length };
      },
    },
    recruitment_offer_operation_intents: {
      findFirst: async ({ where }: { where: Row }) =>
        state.intents.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          state.intents.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw uniqueError();
        }
        state.intents.push({ id: randomUUID(), ...data });
        return data;
      },
    },
    recruitment_offer_deliveries: {
      findFirst: async ({ where }: { where: Row }) =>
        state.deliveries.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          state.deliveries.some(
            (row) =>
              row.tenant_id === data.tenant_id &&
              row.intent_id === data.intent_id,
          )
        ) {
          throw uniqueError();
        }
        const row: Row = {
          id: randomUUID(),
          recorded_at: new Date('2026-11-10T17:00:00Z'),
          ...data,
        };
        state.deliveries.push(row);
        return row;
      },
    },
    $transaction: async (cb: (tx: unknown) => Promise<unknown>) => {
      const snapshot = structuredClone(state);
      try {
        return await cb(tables);
      } catch (error) {
        state = snapshot;
        throw error;
      }
    },
  };
  return {
    tables,
    offers: () => state.offers,
    deliveries: () => state.deliveries,
  };
}

function setup(offers?: Row[]) {
  const store = createStore(offers);
  // Object.create keeps the real class type; only the methods the services call are own properties.
  const prisma: PrismaService = Object.assign(
    Object.create(PrismaService.prototype),
    store.tables,
  );
  const audit = { logAwait: jest.fn(async () => undefined) };
  const auditService: AuditService = Object.assign(
    Object.create(AuditService.prototype),
    audit,
  );
  const offers_ = new RecruitmentOffersService(prisma, auditService);
  const deliveries = new RecruitmentDeliveriesService(prisma, auditService);
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
  };
  return { offers: offers_, deliveries, store, audit, actor };
}

function delivery(
  overrides: Partial<RecordOfferDeliveryDto> = {},
): RecordOfferDeliveryDto {
  return {
    intent_id: DELIVERY_INTENT,
    channel: 'sandbox-email',
    accepted: true,
    receipt_id: RECEIPT,
    ...overrides,
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return (error as { code?: string }).code ?? 'UNKNOWN';
  }
  throw new Error('expected a refusal');
}

describe('BPA-RECRUITMENT offer race and delivery (FR-004)', () => {
  it('FR-004 lets exactly one of accept and withdraw win a race; the loser sees a typed conflict', async () => {
    const { offers, store, actor } = setup();

    const accepted = await offers.accept(actor, OFFER, {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-accept-001',
    });
    const code = await codeOf(
      offers.withdraw(actor, OFFER, { intent_id: WITHDRAW_INTENT }),
    );

    expect(accepted.state).toBe('accepted');
    expect(code).toBe('RECRUITMENT.OFFER.STATE_CONFLICT');
    expect(store.offers()[0].state).toBe('accepted');
  });

  it('FR-004 answers a lost accept response with a replay of the same outcome, not a second decision', async () => {
    const { offers, store, audit, actor } = setup();
    const body = {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-accept-001',
    };
    const first = await offers.accept(actor, OFFER, body);

    const replay = await offers.accept(actor, OFFER, body);

    expect(replay.state).toBe('accepted');
    expect(replay.decided_at).toBe(first.decided_at);
    expect(store.offers()[0].state).toBe('accepted');
    expect(audit.logAwait).toHaveBeenCalledTimes(1);
  });

  it('FR-004 records a failed delivery without changing the accepted terms or the decision', async () => {
    const { offers, deliveries, store, actor } = setup();
    const accepted = await offers.accept(actor, OFFER, {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-accept-001',
    });

    const result = await deliveries.record(
      actor,
      OFFER,
      delivery({ accepted: false, receipt_id: undefined }),
    );

    expect(result.delivery.state).toBe('failed');
    expect(result.delivery.receipt_id).toBeNull();
    expect(result.offer.state).toBe('accepted');
    expect(result.offer.terms_digest).toBe(accepted.terms_digest);
    expect(result.offer.decided_at).toBe(accepted.decided_at);
    expect(store.offers()[0].state).toBe('accepted');
    expect(store.offers()[0].terms_digest).toBe(TERMS_DIGEST);
  });

  it('FR-004 claims delivered only with an accepted provider receipt', async () => {
    const { deliveries, actor } = setup();

    const withoutReceipt = await deliveries.record(
      actor,
      OFFER,
      delivery({ accepted: true, receipt_id: undefined }),
    );
    const withReceipt = await deliveries.record(
      actor,
      OFFER,
      delivery({
        intent_id: RETRY_INTENT,
        accepted: true,
        receipt_id: RECEIPT,
      }),
    );

    expect(withoutReceipt.delivery.state).toBe('failed');
    expect(withReceipt.delivery.state).toBe('delivered');
    expect(withReceipt.delivery.receipt_id).toBe(RECEIPT);
  });

  it('FR-004 replays a retried delivery result to the same single record', async () => {
    const { deliveries, store, actor } = setup();
    const first = await deliveries.record(actor, OFFER, delivery());

    const replay = await deliveries.record(actor, OFFER, delivery());

    expect(replay.delivery.id).toBe(first.delivery.id);
    expect(store.deliveries()).toHaveLength(1);
  });

  it('FR-004 refuses a delivery intent reused for another result with an intent conflict', async () => {
    const { deliveries, store, actor } = setup();
    await deliveries.record(actor, OFFER, delivery());

    const code = await codeOf(
      deliveries.record(
        actor,
        OFFER,
        delivery({
          intent_id: DELIVERY_INTENT,
          accepted: false,
          receipt_id: undefined,
        }),
      ),
    );

    expect(code).toBe('RECRUITMENT.INTENT.CONFLICT');
    expect(store.deliveries()).toHaveLength(1);
  });

  it('FR-004 answers an offer in another school as not found, with no delivery row', async () => {
    const { deliveries, store, actor } = setup([
      offer({ id: OTHER_SCHOOL_OFFER, organization_id: SCHOOL_B }),
    ]);

    const code = await codeOf(
      deliveries.record(
        actor,
        OTHER_SCHOOL_OFFER,
        delivery({ intent_id: SECOND_DELIVERY_INTENT }),
      ),
    );

    expect(code).toBe('RESOURCE.NOT_FOUND');
    expect(store.deliveries()).toHaveLength(0);
  });
});

describe('BP-EMPLOYMENT-OFFER-001 delivery proof row (features/feature-32-recruitment.md)', () => {
  it('BP-EMPLOYMENT-OFFER-001 FR-004: one of accept and withdraw wins, and a failed or receipt-less notification never changes the decision or claims delivery', async () => {
    const { offers, deliveries, store, actor } = setup();
    const accepted = await offers.accept(actor, OFFER, {
      intent_id: ACCEPT_INTENT,
      terms_digest: TERMS_DIGEST,
      acceptance_evidence_ref: 'evidence-accept-001',
    });
    expect(
      await codeOf(
        offers.withdraw(actor, OFFER, { intent_id: WITHDRAW_INTENT }),
      ),
    ).toBe('RECRUITMENT.OFFER.STATE_CONFLICT');

    const noReceipt = await deliveries.record(
      actor,
      OFFER,
      delivery({ accepted: true, receipt_id: undefined }),
    );
    const failed = await deliveries.record(
      actor,
      OFFER,
      delivery({
        intent_id: RETRY_INTENT,
        accepted: false,
        receipt_id: undefined,
      }),
    );
    expect(noReceipt.delivery.state).not.toBe('delivered');
    expect(failed.delivery.state).toBe('failed');
    expect(failed.delivery.receipt_id).toBeNull();
    expect(failed.offer.state).toBe('accepted');
    expect(failed.offer.decided_at).toBe(accepted.decided_at);
    expect(failed.offer.terms_digest).toBe(accepted.terms_digest);
    expect(store.offers()[0].state).toBe('accepted');

    const delivered = await deliveries.record(
      actor,
      OFFER,
      delivery({ intent_id: SECOND_DELIVERY_INTENT }),
    );
    expect(delivered.delivery.state).toBe('delivered');
    expect(delivered.delivery.receipt_id).toBe(RECEIPT);
  });
});
