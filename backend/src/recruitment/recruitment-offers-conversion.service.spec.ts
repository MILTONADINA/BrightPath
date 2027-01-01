import { randomUUID } from 'crypto';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { RequisitionActor } from './recruitment-requisition-model.helper';
import { offerTermsDigest } from './recruitment-offer-model.helper';
import { RecruitmentConversionService } from './recruitment-conversion.service';
import { RecruitmentOffersService } from './recruitment-offers.service';
import { RecruitmentOfferReadsService } from './recruitment-offer-reads.service';
import { recruitmentGrantHeldNow } from './recruitment-live-grant.helper';
import type {
  AcceptRecruitmentOfferDto,
  IssueRecruitmentOfferDto,
} from './recruitment-offer.dto';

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
const APPLICATION = '6a000000-0000-4000-8000-000000000006';
const OTHER_APPLICATION = '6a000000-0000-4000-8000-000000000007';
const SECOND_ISSUE_INTENT = '5a1e0000-0000-4000-8000-000000000108';
const ISSUE_INTENT = '5a1e0000-0000-4000-8000-000000000101';
const ACCEPT_INTENT = '5a1e0000-0000-4000-8000-000000000102';
const WITHDRAW_INTENT = '5a1e0000-0000-4000-8000-000000000103';
const COMPLETE_INTENT = '5a1e0000-0000-4000-8000-000000000104';
const OTHER_INTENT = '5a1e0000-0000-4000-8000-000000000105';
const ABANDON_INTENT = '5a1e0000-0000-4000-8000-000000000106';
const REJECT_INTENT = '5a1e0000-0000-4000-8000-000000000107';
const ISSUE_BODY = {
  requisition_id: REQUISITION,
  application_id: APPLICATION,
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

function applicationRow(overrides: Row = {}): Row {
  return {
    id: APPLICATION,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    requisition_id: REQUISITION,
    requisition_revision: 3,
    version: 1,
    fields: {},
    contact_hash: null,
    duplicate_review_flag: false,
    status: 'submitted',
    submitted_at: new Date('2026-11-10T16:00:00Z'),
    ...overrides,
  };
}

function createStore(
  requisitions: Row[] = [publishedRequisition()],
  applications: Row[] = [applicationRow()],
) {
  let state = {
    requisitions,
    applications,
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
    recruitment_applications: {
      findFirst: async ({ where }: { where: Row }) =>
        state.applications.find((row) => matches(row, where)) ?? null,
    },
    recruitment_offers: {
      findFirst: async ({
        where,
        orderBy,
      }: {
        where: Row;
        orderBy?: { version_no?: 'desc' };
      }) => {
        const hits = state.offers.filter((row) => matches(row, where));
        if (orderBy?.version_no === 'desc') {
          hits.sort((a, b) => Number(b.version_no) - Number(a.version_no));
        }
        return hits[0] ?? null;
      },
      findMany: async ({ where, take }: { where: Row; take: number }) =>
        state.offers.filter((row) => matches(row, where)).slice(0, take),
      create: async ({ data }: { data: Row }) => {
        const row: Row = {
          id: randomUUID(),
          state: 'issued',
          version_no: 1,
          supersedes_offer_id: null,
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
        // INV-TENANCY-001: the recovery write names its tenant and school
        // itself; an id-only where is refused rather than matched.
        if (!where.tenant_id || !where.organization_id) {
          throw new Error('conversion update without tenant/school predicate');
        }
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
  options: { applications?: Row[]; granted?: boolean } = {},
) {
  const store = createStore(requisitions, options.applications);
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
  jest
    .mocked(recruitmentGrantHeldNow)
    .mockResolvedValue(options.granted !== false);
  const conversions = new RecruitmentConversionService(prisma, auditService);
  const reads = new RecruitmentOfferReadsService(prisma);
  const actor: RequisitionActor = {
    tenantId: TENANT,
    userId: ACTOR,
    scope: { tenantWide: false, organizationIds: [SCHOOL_A] },
    ...actorOverrides,
  };
  return { offers, conversions, reads, store, audit, actor };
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

  describe('FR-003: offers reference the application; a re-offer is a new version', () => {
    it('FR-003 a re-offer after a withdrawal is the next version that supersedes the withdrawn one, which is retained unchanged', async () => {
      const { offers, store, actor } = setup();
      const first = await issuedOffer(offers, actor);
      await offers.withdraw(actor, first.id, { intent_id: WITHDRAW_INTENT });
      const withdrawnBefore = structuredClone(store.offers()[0]);

      const second = await offers.issue(actor, {
        intent_id: SECOND_ISSUE_INTENT,
        ...ISSUE_BODY,
        terms_ref: 'offer-terms-2027-v2',
      });

      expect(second).toMatchObject({
        version_no: 2,
        supersedes_offer_id: first.id,
        state: 'issued',
        application_id: APPLICATION,
      });
      expect(store.offers()).toHaveLength(2);
      expect(store.offers()[0]).toEqual(withdrawnBefore);
      expect(store.offers()[0].state).toBe('withdrawn');
    });

    it('FR-003 refuses a second offer while one is live, and after the candidate rejected', async () => {
      const { offers, store, actor } = setup();
      const first = await issuedOffer(offers, actor);

      const live = await codeOf(
        offers.issue(actor, {
          intent_id: SECOND_ISSUE_INTENT,
          ...ISSUE_BODY,
          terms_ref: 'offer-terms-2027-v2',
        }),
      );
      await offers.reject(actor, first.id, { intent_id: REJECT_INTENT });
      const rejected = await codeOf(
        offers.issue(actor, {
          intent_id: OTHER_INTENT,
          ...ISSUE_BODY,
          terms_ref: 'offer-terms-2027-v3',
        }),
      );

      expect(live).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
      expect(rejected).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
      expect(store.offers()).toHaveLength(1);
    });

    it('FR-003 refuses an offer for an application of another school, a withdrawn application or another requisition', async () => {
      const otherSchool = setup(
        undefined,
        {},
        {
          applications: [applicationRow({ organization_id: SCHOOL_B })],
        },
      );
      expect(
        await codeOf(
          otherSchool.offers.issue(otherSchool.actor, {
            intent_id: ISSUE_INTENT,
            ...ISSUE_BODY,
          }),
        ),
      ).toBe(ErrorCode.RESOURCE_NOT_FOUND);

      const withdrawn = setup(
        undefined,
        {},
        {
          applications: [applicationRow({ status: 'withdrawn' })],
        },
      );
      expect(
        await codeOf(
          withdrawn.offers.issue(withdrawn.actor, {
            intent_id: ISSUE_INTENT,
            ...ISSUE_BODY,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);

      const mismatch = setup(
        undefined,
        {},
        {
          applications: [
            applicationRow({
              id: OTHER_APPLICATION,
              requisition_id: DRAFT_REQUISITION,
            }),
          ],
        },
      );
      expect(
        await codeOf(
          mismatch.offers.issue(mismatch.actor, {
            intent_id: ISSUE_INTENT,
            ...ISSUE_BODY,
            application_id: OTHER_APPLICATION,
          }),
        ),
      ).toBe(ErrorCode.RECRUITMENT_OFFER_APPLICATION_MISMATCH);
      expect(mismatch.store.offers()).toHaveLength(0);
    });

    it('FR-004 reconciles a lost response by intent: it names the offer and its current state, and 404 means nothing was recorded', async () => {
      const { offers, reads, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));

      const found = await reads.reconcile(actor, ACCEPT_INTENT, {
        operation: 'offer.accept',
      });
      const wrongOperation = await codeOf(
        reads.reconcile(actor, ACCEPT_INTENT, { operation: 'offer.reject' }),
      );
      const unknown = await codeOf(
        reads.reconcile(actor, OTHER_INTENT, { operation: 'offer.accept' }),
      );

      expect(found.offer).toMatchObject({ id: offer.id, state: 'accepted' });
      expect(wrongOperation).toBe(ErrorCode.RECRUITMENT_INTENT_CONFLICT);
      expect(unknown).toBe(ErrorCode.RESOURCE_NOT_FOUND);
    });

    it('FR-004 an actor of another school cannot reconcile or list the offer', async () => {
      const { offers, reads, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.withdraw(actor, offer.id, { intent_id: WITHDRAW_INTENT });
      const otherSchool = {
        ...actor,
        scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
      };

      const code = await codeOf(
        reads.reconcile(otherSchool, WITHDRAW_INTENT, {
          operation: 'offer.withdraw',
        }),
      );
      const listed = await reads.list(otherSchool, {});
      const own = await reads.list(actor, {
        application_id: APPLICATION,
        state: 'withdrawn',
        limit: 100,
      });

      expect(code).toBe(ErrorCode.RESOURCE_NOT_FOUND);
      expect(listed.data).toHaveLength(0);
      expect(own.data).toHaveLength(1);
      expect(own.has_more).toBe(false);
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
          'application_id',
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

    it('FR-001 re-validates the approver on every attempt: an unauthorized approver is refused and a new approver completes one employment', async () => {
      const refused = setup(undefined, {}, { granted: false });
      const offer = await issuedOffer(refused.offers, refused.actor);
      await refused.offers.accept(
        refused.actor,
        offer.id,
        acceptBody(offer.digest),
      );

      const code = await codeOf(
        refused.conversions.complete(refused.actor, offer.id, {
          intent_id: COMPLETE_INTENT,
        }),
      );
      expect(code).toBe(
        ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED,
      );
      expect(refused.store.employments()).toHaveLength(0);

      const { conversions, offers: offers2, store, actor } = setup();
      const next = await issuedOffer(offers2, actor);
      await offers2.accept(actor, next.id, acceptBody(next.digest));
      const converted = await conversions.complete(actor, next.id, {
        intent_id: OTHER_INTENT,
      });
      expect(converted.state).toBe('completed');
      expect(store.employments()).toHaveLength(1);
    });

    it('FR-002 a completed conversion reports that it granted no role, session, account or payee', async () => {
      const { offers, conversions, actor } = setup();
      const offer = await issuedOffer(offers, actor);
      await offers.accept(actor, offer.id, acceptBody(offer.digest));

      const converted = await conversions.complete(actor, offer.id, {
        intent_id: COMPLETE_INTENT,
      });

      expect(converted.side_effects).toEqual({
        roleGrants: 0,
        sessions: 0,
        accounts: 0,
        payees: 0,
      });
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

describe('BP-EMPLOYMENT-OFFER-001 and BP-EMPLOYMENT-CONVERSION-001 proof rows (features/feature-32-recruitment.md)', () => {
  it('BP-EMPLOYMENT-OFFER-001 FR-003: terms are digest-bound and immutable, acceptance is idempotent, a correction is a new version, and the prior version is retained', async () => {
    const { offers, store, actor } = setup();
    const offer = await issuedOffer(offers, actor);
    expect(offer.digest).toMatch(/^[0-9a-f]{64}$/);
    const termsBefore = structuredClone(store.offers()[0]);

    expect(
      await codeOf(offers.accept(actor, offer.id, acceptBody('f'.repeat(64)))),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_TERMS_MISMATCH);
    expect(store.offers()[0]).toEqual(termsBefore);

    const first = await offers.accept(
      actor,
      offer.id,
      acceptBody(offer.digest),
    );
    const replay = await offers.accept(
      actor,
      offer.id,
      acceptBody(offer.digest),
    );
    expect(replay).toEqual(first);
    expect(first.state).toBe('accepted');
    expect(store.offers()[0].terms_digest).toBe(termsBefore.terms_digest);

    const other = setup();
    const v1 = await issuedOffer(other.offers, other.actor);
    await other.offers.withdraw(other.actor, v1.id, {
      intent_id: WITHDRAW_INTENT,
    });
    const v2 = await other.offers.issue(other.actor, {
      intent_id: SECOND_ISSUE_INTENT,
      ...ISSUE_BODY,
      compensation_max: '1600.00',
    });
    expect(v2).toMatchObject({ version_no: 2, supersedes_offer_id: v1.id });
    expect(v2.terms_digest).not.toBe(v1.digest);
    expect(other.store.offers()[0]).toMatchObject({
      state: 'withdrawn',
      compensation_max: '1500.00',
    });
  });

  it('BP-EMPLOYMENT-OFFER-001 FR-004: after accept, reject and withdraw refuse; a withdrawn offer cannot be accepted or rejected; a lost response reconciles by intent to the single outcome', async () => {
    const accepted = setup();
    const offer = await issuedOffer(accepted.offers, accepted.actor);
    await accepted.offers.accept(
      accepted.actor,
      offer.id,
      acceptBody(offer.digest),
    );
    for (const attempt of [
      accepted.offers.reject(accepted.actor, offer.id, {
        intent_id: REJECT_INTENT,
      }),
      accepted.offers.withdraw(accepted.actor, offer.id, {
        intent_id: WITHDRAW_INTENT,
      }),
    ]) {
      expect(await codeOf(attempt)).toBe(
        ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT,
      );
    }
    expect(accepted.store.offers()[0].state).toBe('accepted');
    const found = await accepted.reads.reconcile(
      accepted.actor,
      ACCEPT_INTENT,
      {
        operation: 'offer.accept',
      },
    );
    expect(found.offer).toMatchObject({ id: offer.id, state: 'accepted' });

    const withdrawn = setup();
    const second = await issuedOffer(withdrawn.offers, withdrawn.actor);
    await withdrawn.offers.withdraw(withdrawn.actor, second.id, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(
      await codeOf(
        withdrawn.offers.accept(
          withdrawn.actor,
          second.id,
          acceptBody(second.digest),
        ),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(
      await codeOf(
        withdrawn.offers.reject(withdrawn.actor, second.id, {
          intent_id: REJECT_INTENT,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_OFFER_STATE_CONFLICT);
    expect(withdrawn.store.offers()[0].state).toBe('withdrawn');
  });

  it('BP-EMPLOYMENT-CONVERSION-001 FR-001: conversion creates one employment, a retry or differently keyed attempt never duplicates it, and an unauthorized or out-of-scope approver creates nothing', async () => {
    const { offers, conversions, store, actor } = setup();
    const offer = await issuedOffer(offers, actor);
    await offers.accept(actor, offer.id, acceptBody(offer.digest));

    const first = await conversions.complete(actor, offer.id, {
      intent_id: COMPLETE_INTENT,
    });
    const retry = await conversions.complete(actor, offer.id, {
      intent_id: COMPLETE_INTENT,
    });
    expect(retry).toEqual(first);
    expect(
      await codeOf(
        conversions.complete(actor, offer.id, { intent_id: OTHER_INTENT }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_ALREADY_COMPLETED);
    expect(store.employments()).toHaveLength(1);
    expect(store.employments()[0]).toMatchObject({
      offer_id: offer.id,
      organization_id: SCHOOL_A,
      tenant_id: TENANT,
    });

    const lost = {
      ...actor,
      scope: { tenantWide: false, organizationIds: [SCHOOL_B] },
    };
    expect(
      await codeOf(
        conversions.complete(lost, offer.id, { intent_id: ABANDON_INTENT }),
      ),
    ).toBe(ErrorCode.RESOURCE_NOT_FOUND);

    const denied = setup(undefined, {}, { granted: false });
    const o2 = await issuedOffer(denied.offers, denied.actor);
    await denied.offers.accept(denied.actor, o2.id, acceptBody(o2.digest));
    expect(
      await codeOf(
        denied.conversions.complete(denied.actor, o2.id, {
          intent_id: COMPLETE_INTENT,
        }),
      ),
    ).toBe(ErrorCode.RECRUITMENT_CONVERSION_APPROVER_NOT_AUTHORIZED);
    expect(denied.store.employments()).toHaveLength(0);
  });

  it('BP-EMPLOYMENT-CONVERSION-001 FR-002: conversion grants no role, session, account or payee, and an abandoned conversion is explicit and recoverable to one employment', async () => {
    const { offers, conversions, store, actor } = setup();
    const offer = await issuedOffer(offers, actor);
    await offers.accept(actor, offer.id, acceptBody(offer.digest));

    const abandoned = await conversions.abandon(actor, offer.id, {
      intent_id: ABANDON_INTENT,
    });
    expect(abandoned.state).toBe('abandoned');
    expect(store.employments()).toHaveLength(0);

    const done = await conversions.complete(actor, offer.id, {
      intent_id: COMPLETE_INTENT,
    });
    expect(done.state).toBe('completed');
    expect(done.side_effects).toEqual({
      roleGrants: 0,
      sessions: 0,
      accounts: 0,
      payees: 0,
    });
    expect(store.employments()).toHaveLength(1);
    expect(
      Object.keys(store.employments()[0]).filter((key) =>
        /role|grant|session|account|payee|user_id/.test(key),
      ),
    ).toEqual([]);
  });
});

describe('feature 32: processing stops once the applicant withdraws (BP-EMPLOYMENT-OFFER-AC-001, BP-EMPLOYMENT-CONVERSION-AC-001)', () => {
  /** The stored application row is shared with the store, so this is the applicant's withdrawal. */
  function withApplication() {
    const application = applicationRow();
    const world = setup(undefined, {}, { applications: [application] });
    return { ...world, application };
  }

  it('refuses acceptance of an offer whose application was withdrawn and leaves it issued', async () => {
    const { offers, store, actor, application } = withApplication();
    const offer = await issuedOffer(offers, actor);
    application.status = 'withdrawn';

    const code = await codeOf(
      offers.accept(actor, offer.id, acceptBody(offer.digest)),
    );

    expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);
    expect(store.offers()[0].state).toBe('issued');
    expect(store.intents()).toHaveLength(1);
  });

  it('refuses conversion of an accepted offer whose application was withdrawn, writing no employment', async () => {
    const { offers, conversions, store, actor, application } =
      withApplication();
    const offer = await issuedOffer(offers, actor);
    await offers.accept(actor, offer.id, acceptBody(offer.digest));
    application.status = 'withdrawn';

    const code = await codeOf(
      conversions.complete(actor, offer.id, { intent_id: COMPLETE_INTENT }),
    );

    expect(code).toBe(ErrorCode.RECRUITMENT_APPLICATION_WITHDRAWN);
    expect(store.employments()).toHaveLength(0);
    expect(store.conversions()).toHaveLength(0);
  });

  it('still lets staff withdraw the offer of a withdrawn application and abandon an accepted one', async () => {
    const issued = withApplication();
    const live = await issuedOffer(issued.offers, issued.actor);
    issued.application.status = 'withdrawn';
    const withdrawn = await issued.offers.withdraw(issued.actor, live.id, {
      intent_id: WITHDRAW_INTENT,
    });
    expect(withdrawn.state).toBe('withdrawn');

    const accepted = withApplication();
    const offer = await issuedOffer(accepted.offers, accepted.actor);
    await accepted.offers.accept(
      accepted.actor,
      offer.id,
      acceptBody(offer.digest),
    );
    accepted.application.status = 'withdrawn';
    const abandoned = await accepted.conversions.abandon(
      accepted.actor,
      offer.id,
      { intent_id: ABANDON_INTENT },
    );
    expect(abandoned.state).toBe('abandoned');
    expect(accepted.store.employments()).toHaveLength(0);
  });

  it('accepts and converts as before an offer row that names no application', async () => {
    const { offers, conversions, store, actor, application } =
      withApplication();
    const offer = await issuedOffer(offers, actor);
    Object.assign(store.offers()[0], { application_id: null });
    application.status = 'withdrawn';

    await offers.accept(actor, offer.id, acceptBody(offer.digest));
    await conversions.complete(actor, offer.id, { intent_id: COMPLETE_INTENT });

    expect(store.offers()[0].state).toBe('accepted');
    expect(store.employments()).toHaveLength(1);
  });
});

/** The offer terms as the service digests them (the body without intent_id). */
function issueTerms() {
  return {
    application_id: ISSUE_BODY.application_id,
    compensation_min: ISSUE_BODY.compensation_min,
    compensation_max: ISSUE_BODY.compensation_max,
    currency: ISSUE_BODY.currency,
    start_date: ISSUE_BODY.start_date,
    terms_ref: ISSUE_BODY.terms_ref,
  };
}
