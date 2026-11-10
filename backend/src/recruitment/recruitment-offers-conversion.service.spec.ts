import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { offerTermsDigest } from './recruitment-offer-model.helper';
import { RecruitmentConversionService } from './recruitment-conversion.service';
import { RecruitmentOffersService } from './recruitment-offers.service';
import type {
  AcceptRecruitmentOfferDto,
  IssueRecruitmentOfferDto,
} from './recruitment-offer.dto';

// Spec: features/feature-32-recruitment.md FR-002 (no role, grant or account
// from a hiring conversion; explicit recoverable abandonment) and FR-003
// (immutable terms; accept, withdraw and reject are idempotent single outcomes).
// Acceptance: BP-EMPLOYMENT-OFFER-AC-001, BP-EMPLOYMENT-CONVERSION-AC-001.
// The in-memory store implements only the recruitment tables and the rollback
// the real transaction gives, so a stray write to any other table (such as
// user_roles) fails the test instead of passing silently.

const TENANT = 'tenant-1';
const SCHOOL_A = '0a000000-0000-4000-8000-00000000000a';
const SCHOOL_B = '0b000000-0000-4000-8000-00000000000b';
const ACTOR = '5c000000-0000-4000-8000-00000000000c';
const REQUISITION = '3e000000-0000-4000-8000-000000000003';
const DRAFT_REQUISITION = '3e000000-0000-4000-8000-000000000004';
const ISSUE_INTENT = '5a1e0000-0000-4000-8000-000000000101';
const ACCEPT_INTENT = '5a1e0000-0000-4000-8000-000000000102';
const WITHDRAW_INTENT = '5a1e0000-0000-4000-8000-000000000103';
const COMPLETE_INTENT = '5a1e0000-0000-4000-8000-000000000104';
const OTHER_INTENT = '5a1e0000-0000-4000-8000-000000000105';
const ABANDON_INTENT = '5a1e0000-0000-4000-8000-000000000106';
const REJECT_INTENT = '5a1e0000-0000-4000-8000-000000000107';
const ISSUE_BODY = {
  requisition_id: REQUISITION,
  candidate_ref: 'candidate-ref-001',
  compensation_min: '1200.00',
  compensation_max: '1500.00',
  currency: 'KES',
  start_date: '2027-01-15',
  terms_ref: 'offer-terms-2027-v1',
};

type Row = Record<string, unknown>;

function publishedRequisition(overrides: Row = {}): Row {
  return {
    id: REQUISITION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    status: 'published',
    ...overrides,
  };
}

function createStore(requisitions: Row[] = [publishedRequisition()]) {
  let state = {
    requisitions,
    offers: [] as Row[],
    employments: [] as Row[],
    conversions: [] as Row[],
    intents: [] as Row[],
  };
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (value !== null && typeof value === 'object' && 'in' in value) {
        return (value as { in: unknown[] }).in.includes(row[key]);
      }
      return row[key] === value;
    });
  const duplicate = (rows: Row[], data: Row, keys: string[]) =>
    rows.some((row) => keys.every((key) => row[key] === data[key]));
  const uniqueError = () =>
    Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

  const tables = {
    recruitment_requisitions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.requisitions.find((row) => matches(row, where)) ?? null,
    },
    recruitment_offers: {
      findFirst: async ({ where }: { where: Row }) =>
        state.offers.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          state: 'issued',
          decision_evidence_ref: null,
          decided_at: null,
          decided_by_user_id: null,
          issued_at: new Date('2026-11-10T15:00:00Z'),
          ...data,
        };
        state.offers.push(row);
        return row;
      },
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
        if (duplicate(state.intents, data, ['tenant_id', 'intent_id'])) {
          throw uniqueError();
        }
        state.intents.push({ id: randomUUID(), ...data });
        return data;
      },
    },
    recruitment_employment_relationships: {
      create: async ({ data }: { data: Row }) => {
        if (
          duplicate(state.employments, data, [
            'tenant_id',
            'organization_id',
            'offer_id',
          ])
        ) {
          throw uniqueError();
        }
        const row: Row = { id: randomUUID(), ...data };
        state.employments.push(row);
        return row;
      },
    },
    recruitment_employment_conversions: {
      findFirst: async ({ where }: { where: Row }) =>
        state.conversions.find((row) => matches(row, where)) ?? null,
      create: async ({ data }: { data: Row }) => {
        if (
          duplicate(state.conversions, data, [
            'tenant_id',
            'organization_id',
            'offer_id',
          ])
        ) {
          throw uniqueError();
        }
        const row: Row = {
          id: randomUUID(),
          employment_id: null,
          ...data,
        };
        state.conversions.push(row);
        return row;
      },
      update: async ({ where, data }: { where: Row; data: Row }) => {
        const hit = state.conversions.find((row) => matches(row, where));
        if (!hit) throw new Error('conversion missing');
        Object.assign(hit, data);
        return hit;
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
    employments: () => state.employments,
    conversions: () => state.conversions,
    intents: () => state.intents,
  };
}

function setup(
  requisitions?: Row[],
  actorOverrides: Partial<RequisitionActor> = {},
) {
  const store = createStore(requisitions);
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
  const offers = new RecruitmentOffersService(prisma, auditService);
  const conversions = new RecruitmentConversionService(prisma, auditService);
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...actorOverrides,
  };
  return { offers, conversions, store, audit, actor };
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

/** Issues an offer and returns its id and terms digest. */
async function issuedOffer(
  offers: RecruitmentOffersService,
  actor: RequisitionActor,
  intent = ISSUE_INTENT,
  body: Partial<IssueRecruitmentOfferDto> = {},
) {
  const created = await offers.issue(actor, {
    intent_id: intent,
    ...ISSUE_BODY,
    ...body,
  });
  return { id: created.id, digest: created.terms_digest };
}

function acceptBody(
  digest: string,
  intent = ACCEPT_INTENT,
): AcceptRecruitmentOfferDto {
  return {
    intent_id: intent,
    terms_digest: digest,
    acceptance_evidence_ref: 'evidence-acceptance-letter-01',
  };
}

describe('BPA-RECRUITMENT offers and hiring conversion (features/feature-32-recruitment.md)', () => {
  describe('FR-003: immutable offer terms and explicit, idempotent outcomes', () => {
    it('FR-003 issues one offer under a published requisition with a terms digest and an audit row', async () => {
      const { offers, store, audit, actor } = setup();

      const created = await offers.issue(actor, {
        intent_id: ISSUE_INTENT,
        ...ISSUE_BODY,
      });

      expect(created.state).toBe('issued');
      expect(created.compensation_min).toBe('1200.00');
      expect(created.terms_digest).toBe(
        offerTermsDigest({ requisition_id: REQUISITION, ...issueTerms() }),
      );
      expect(store.offers()).toHaveLength(1);
      expect(audit.logAwait).toHaveBeenCalledTimes(1);
    });

    it('FR-003 refuses an offer under a requisition that is not published, writing nothing', async () => {
      const { offers, store, audit, actor } = setup([
        publishedRequisition({ id: DRAFT_REQUISITION, status: 'draft' }),
      ]);

      const code = await codeOf(
        offers.issue(actor, {
          intent_id: ISSUE_INTENT,
          ...ISSUE_BODY,
          requisition_id: DRAFT_REQUISITION,
        }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_REQUISITION_NOT_PUBLISHED);
      expect(store.offers()).toHaveLength(0);
      expect(store.intents()).toHaveLength(0);
      expect(audit.logAwait).not.toHaveBeenCalled();
    });

    it('FR-003 refuses compensation_min above compensation_max before any write', async () => {
      const { offers, store, actor } = setup();

      const code = await codeOf(
        offers.issue(actor, {
          intent_id: ISSUE_INTENT,
          ...ISSUE_BODY,
          compensation_min: '2000.00',
          compensation_max: '1500.00',
        }),
      );

      expect(code).toBe(ErrorCode.VALIDATION_FIELD_INVALID);
      expect(store.offers()).toHaveLength(0);
    });

    it('FR-003 replays the same issue intent to the same offer and rejects a different body under that intent', async () => {
      const { offers, store, actor } = setup();
      const first = await offers.issue(actor, {
        intent_id: ISSUE_INTENT,
        ...ISSUE_BODY,
      });

      const replay = await offers.issue(actor, {
        intent_id: ISSUE_INTENT,
        ...ISSUE_BODY,
      });
      const code = await codeOf(
        offers.issue(actor, {
          intent_id: ISSUE_INTENT,
          ...ISSUE_BODY,
          terms_ref: 'a-different-document',
        }),
      );

      expect(replay.id).toBe(first.id);
      expect(store.offers()).toHaveLength(1);
      expect(code).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
    });

    it('FR-003 accepts the exact terms version with an evidence reference, once', async () => {
      const { offers, store, audit, actor } = setup();
      const offer = await issuedOffer(offers, actor);

      const accepted = await offers.accept(
        actor,
        offer.id,
        acceptBody(offer.digest),
      );

      expect(accepted.state).toBe('accepted');
      expect(accepted.decision_evidence_ref).toBe(
        'evidence-acceptance-letter-01',
      );
      expect(store.offers()[0].terms_digest).toBe(offer.digest);
      expect(audit.logAwait).toHaveBeenCalledTimes(2);
    });

    it('FR-003 refuses acceptance of a stale terms digest and leaves the offer issued', async () => {
      const { offers, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);

      const code = await codeOf(
        offers.accept(actor, offer.id, acceptBody('0'.repeat(64))),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_OFFER_TERMS_MISMATCH);
      expect(store.offers()[0].state).toBe('issued');
    });

    it('FR-003 leaves one outcome when withdraw lands before a racing accept, and refuses the loser', async () => {
      const { offers, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);

      await offers.withdraw(actor, offer.id, { intent_id: WITHDRAW_INTENT });
      const code = await codeOf(
        offers.accept(actor, offer.id, acceptBody(offer.digest)),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
      expect(store.offers()[0].state).toBe('withdrawn');
      expect(store.offers()[0].decision_evidence_ref).toBeNull();
    });

    it('FR-003 replays a lost acceptance response with the same intent without a second outcome', async () => {
      const { offers, store, audit, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      const first = await offers.accept(
        actor,
        offer.id,
        acceptBody(offer.digest),
      );
      const auditBefore = audit.logAwait.mock.calls.length;

      const replay = await offers.accept(
        actor,
        offer.id,
        acceptBody(offer.digest),
      );

      expect(replay).toEqual(first);
      expect(store.intents()).toHaveLength(2);
      expect(audit.logAwait.mock.calls.length).toBe(auditBefore);
    });

    it('FR-003 refuses a reject after acceptance and a second withdraw under a new intent', async () => {
      const { offers, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));

      const rejectCode = await codeOf(
        offers.reject(actor, offer.id, { intent_id: REJECT_INTENT }),
      );
      const withdrawCode = await codeOf(
        offers.withdraw(actor, offer.id, { intent_id: WITHDRAW_INTENT }),
      );

      expect(rejectCode).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
      expect(withdrawCode).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    });

    it('FR-003 answers an offer outside the actor school scope as not found, without disclosure', async () => {
      const { offers, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      const otherSchool = {
        ...actor,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      };

      const code = await codeOf(
        offers.accept(otherSchool, offer.id, acceptBody(offer.digest)),
      );

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    });
  });

  describe('FR-002: hiring conversion creates one employment relationship and no access', () => {
    it('FR-002 converts an accepted offer into exactly one employment relationship with no role, grant or account field', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));

      const converted = await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      expect(converted.state).toBe('completed');
      expect(store.employments()).toHaveLength(1);
      expect(store.conversions()).toHaveLength(1);
      expect(Object.keys(store.employments()[0]).sort()).toEqual(
        [
          'candidate_ref',
          'id',
          'offer_id',
          'organization_id',
          'start_date',
          'tenant_id',
        ].sort(),
      );
      expect(Object.keys(store.tables)).not.toContain('user_roles');
    });

    it('FR-002 refuses conversion of an offer that is not accepted, writing no employment', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);

      const code = await codeOf(
        conversions.complete(actor, offer.id, { intent_id: COMPLETE_INTENT }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_CONVERSION_OFFER_NOT_ACCEPTED);
      expect(store.employments()).toHaveLength(0);
    });

    it('FR-002 reconciles a retried conversion after an ambiguous response to the same employment', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));
      const first = await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      const retried = await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      expect(retried).toEqual(first);
      expect(store.employments()).toHaveLength(1);
    });

    it('FR-002 refuses a second, differently keyed conversion of a completed offer', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));
      await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      const code = await codeOf(
        conversions.complete(actor, offer.id, { intent_id: OTHER_INTENT }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);
      expect(store.employments()).toHaveLength(1);
    });

    it('FR-002 records an abandoned conversion explicitly and recovers it to one employment', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));

      const abandoned = await conversions.abandon(actor, offer.id, {
        intent_id: ABANDON_INTENT,
      });
      expect(abandoned.state).toBe('abandoned');
      expect(store.employments()).toHaveLength(0);

      const recovered = await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });
      expect(recovered.state).toBe('completed');
      expect(store.employments()).toHaveLength(1);
      expect(store.conversions()).toHaveLength(1);
    });

    it('FR-002 refuses to abandon a conversion that has already completed', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));
      await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      const code = await codeOf(
        conversions.abandon(actor, offer.id, { intent_id: ABANDON_INTENT }),
      );

      expect(code).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);
      expect(store.conversions()[0].state).toBe('completed');
    });

    it('FR-002 refuses a replay of a conversion after the actor lost scope on the school', async () => {
      const { offers, conversions, store, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));
      await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });
      const lostScope = {
        ...actor,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      };

      const code = await codeOf(
        conversions.complete(lostScope, offer.id, {
          intent_id: COMPLETE_INTENT,
        }),
      );

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(store.employments()).toHaveLength(1);
    });
  });
});

/** The offer terms as the service digests them (the body without intent_id). */
function issueTerms() {
  return {
    candidate_ref: ISSUE_BODY.candidate_ref,
    compensation_min: ISSUE_BODY.compensation_min,
    compensation_max: ISSUE_BODY.compensation_max,
    currency: ISSUE_BODY.currency,
    start_date: ISSUE_BODY.start_date,
    terms_ref: ISSUE_BODY.terms_ref,
  };
}
