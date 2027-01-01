/**
 * BP-SAAS-ACTIVATE-001 supporting read (INV-AUTHZ-046; feature 36 FR-006,
 * FR-009; list A row 3). The operator who holds the activation duty reads the
 * reference choices that duty's input needs (the approved, current offers
 * addressed to the one tenant in the path) without the BP-SAAS-CATALOG-001
 * catalogue capability, which no list A row grants. A choice is exactly an
 * offer activation would accept unaltered; nothing else is disclosed.
 */
import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import { RoleGrantTenancyLifecycleGrants } from '../auth/role-grants/role-grant-module-adapters';
import {
  TenancyLifecycleAuthority,
  UnverifiedTenancyLifecycleStepUp,
} from './tenancy-lifecycle-authority.port';
import { ActivationOffersService } from './activation-offers.service';
import { TenancyLifecycleActivationOffersDto } from './dto/activation-offers.dto';
import {
  projectResponse,
  undeclaredResponseKeys,
} from '../common/validation/response-projection';
import type { CommercialOfferRow } from './commercial-offer-terms.helper';
import { SubscriptionActivationService } from './subscription-activation.service';
import { UnconfiguredCollectionEvidence } from './collection-evidence.port';
import { TenantSubscriptionTermsController } from './tenant-subscription-terms.controller';
import {
  AUTHOR,
  NOW,
  TENANT_A,
  TENANT_B,
  makeOfferDb,
  offerRow,
} from './testing/offer-db.fixture';

const OPERATOR = '55555555-5555-4555-8555-555555555555';
const OTHER_PRINCIPAL = '66666666-6666-4666-8666-666666666666';
/** A leaf school (organization) of TENANT_A: a school id is never a tenant. */
const SIBLING_SCHOOL = 'a2a2a2a2-0000-4000-8000-00000000a002';

const TENANTS: Record<string, { country_code: string; currency: string }> = {
  [TENANT_A]: { country_code: 'KE', currency: 'KES' },
  [TENANT_B]: { country_code: 'KE', currency: 'KES' },
};

type Where = { eligible_tenant_id?: string; state?: string };

/**
 * Prisma double that honours exactly the predicates it is sent: an omitted
 * predicate matches every row, so a dropped tenant predicate would leak.
 */
function store(offers: CommercialOfferRow[]) {
  const findMany = jest.fn(
    ({ where, take }: { where: Where; take?: number }) => {
      const rows = offers
        .filter(
          (o) =>
            (where.eligible_tenant_id === undefined ||
              o.eligible_tenant_id === where.eligible_tenant_id) &&
            (where.state === undefined || o.state === where.state),
        )
        .sort(
          (a, b) =>
            a.offer_key.localeCompare(b.offer_key) ||
            b.version - a.version ||
            a.id.localeCompare(b.id),
        );
      return Promise.resolve(take === undefined ? rows : rows.slice(0, take));
    },
  );
  const tenants = {
    findUnique: jest.fn(({ where }: { where: { id: string } }) =>
      Promise.resolve(TENANTS[where.id] ?? null),
    ),
  };
  return {
    prisma: {
      tenants,
      commercial_offers: { findMany },
      // J111: no switched-on feature of these offers has another currency.
      plan_feature_catalog: { findFirst: () => Promise.resolve(null) },
    },
    findMany,
    tenants,
  };
}

const id = (n: number) =>
  `aaaaaaaa-aaaa-4aaa-8aaa-${n.toString().padStart(12, '0')}`;

function service(offers: CommercialOfferRow[]) {
  const db = store(offers);
  return { db, svc: new ActivationOffersService(db.prisma as never) };
}

/** The real grant adapter: only a live platform grant of row 3 admits. */
function controllerFor(holds: (actor: string, op: string) => boolean) {
  const resolver = {
    holdsOnPlatform: jest.fn((actor: string, op: string) =>
      Promise.resolve(holds(actor, op)),
    ),
  };
  const authority = new TenancyLifecycleAuthority(
    new RoleGrantTenancyLifecycleGrants(resolver as never),
    new UnverifiedTenancyLifecycleStepUp(),
  );
  const reads = { listForActivation: jest.fn(async () => ({ items: [] })) };
  const activation = { activate: jest.fn() };
  const ctl = new TenantSubscriptionTermsController(
    authority,
    activation as never,
    {} as never,
    reads as never,
    { invalidateTenantCache: jest.fn() } as never,
  );
  return { ctl, reads, activation, resolver };
}

const asUser = (sub: string, extra: Record<string, unknown> = {}) =>
  ({ user: { sub, ...extra } }) as never;

describe('BP-SAAS-ACTIVATE-001 activation offer choices (INV-AUTHZ-046)', () => {
  afterEach(() => jest.restoreAllMocks());

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: lists the approved no-charge agreement addressed to the tenant, and its digest activates it unaltered', async () => {
    const offer = offerRow();
    const { svc } = service([offer]);
    const page = await svc.listForActivation(TENANT_A, undefined, NOW);
    expect(page.truncated).toBe(false);
    expect(page.items).toHaveLength(1);
    const [only] = page.items;
    expect(only).toMatchObject({
      id: offer.id,
      offer_key: 'pilot-agreement',
      version: 1,
      eligible_tenant_id: TENANT_A,
      terms_ref: 'OWNER-COMMERCIAL-001#agreement-1',
    });
    expect(only).not.toHaveProperty('intent_id');
    expect(only).not.toHaveProperty('request_digest');

    // The choice is exactly what activation accepts: presented unaltered, it becomes active terms.
    const db = makeOfferDb([offer]);
    const activation = new SubscriptionActivationService(
      db.prisma,
      new UnconfiguredCollectionEvidence(),
    );
    const terms = await activation.activate(
      TENANT_A,
      AUTHOR,
      {
        offer_id: only.id,
        offer_version: only.version,
        terms_digest: only.terms_digest,
        intent_id: 'choice-intent-1',
      },
      NOW,
    );
    expect(terms).toMatchObject({ state: 'active', offer_id: offer.id });
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: another tenant’s offer is never a choice, and the read carries the explicit tenant predicate', async () => {
    const mine = offerRow();
    const theirs = offerRow({
      id: id(2),
      offer_key: 'other-tenant-agreement',
      eligible_tenant_id: TENANT_B,
    });
    const { svc, db } = service([mine, theirs]);
    const page = await svc.listForActivation(TENANT_A, undefined, NOW);
    expect(page.items.map((o) => o.id)).toEqual([mine.id]);
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { eligible_tenant_id: TENANT_A, state: 'approved' },
      }),
    );
    const other = await svc.listForActivation(TENANT_B, undefined, NOW);
    expect(other.items.map((o) => o.id)).toEqual([theirs.id]);
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: a sibling school id in the tenant path is not a tenant: TENANT.NOT_FOUND and no offer is read', async () => {
    const { svc, db } = service([offerRow()]);
    await expect(
      svc.listForActivation(SIBLING_SCHOOL, undefined, NOW),
    ).rejects.toMatchObject({ code: ErrorCode.TENANT_NOT_FOUND });
    expect(db.findMany).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 FR-009: drafts, retired, expired, not-yet-valid, superseded, cohort, wrong-country, wrong-currency and unpriced offers are never choices', async () => {
    const live = offerRow({ id: id(1), offer_key: 'a-live' });
    const offers = [
      live,
      offerRow({
        id: id(2),
        offer_key: 'b-draft',
        state: 'draft',
        approved_by: null,
        approved_at: null,
      }),
      offerRow({ id: id(3), offer_key: 'c-retired', state: 'retired' }),
      offerRow({
        id: id(4),
        offer_key: 'd-expired',
        valid_to: new Date('2026-11-09T00:00:00Z'),
      }),
      offerRow({
        id: id(5),
        offer_key: 'e-future',
        valid_from: new Date('2026-12-01T00:00:00Z'),
      }),
      offerRow({ id: id(6), offer_key: 'f-superseded', version: 1 }),
      offerRow({
        id: id(7),
        offer_key: 'f-superseded',
        version: 2,
        valid_to: new Date('2026-11-09T00:00:00Z'),
      }),
      offerRow({ id: id(8), offer_key: 'g-cohort', cohort: 'cohort-1' }),
      offerRow({ id: id(9), offer_key: 'h-country', country_code: 'UG' }),
      offerRow({ id: id(10), offer_key: 'i-currency', currency: 'USD' }),
      offerRow({ id: id(11), offer_key: 'j-unpriced', price_amount: null }),
    ];
    const { svc } = service(offers);
    const page = await svc.listForActivation(TENANT_A, undefined, NOW);
    expect(page.items.map((o) => o.id)).toEqual([live.id]);
  });

  it('BP-SAAS-ACTIVATE-001 FR-009: with no approved offer the read is empty, never an invented free or default plan', async () => {
    const { svc } = service([]);
    await expect(
      svc.listForActivation(TENANT_A, undefined, NOW),
    ).resolves.toEqual({
      items: [],
      pagination: 'STATIC_BOUNDED',
      truncated: false,
    });
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: the list is bounded at 100 and reports truncation instead of silently dropping rows', async () => {
    const offers = Array.from({ length: 101 }, (_, n) =>
      offerRow({ id: id(n + 1), offer_key: `k-${String(n).padStart(3, '0')}` }),
    );
    const { svc, db } = service(offers);
    const page = await svc.listForActivation(TENANT_A, 500, NOW);
    expect(db.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 101 }),
    );
    expect(page.items).toHaveLength(100);
    expect(page.truncated).toBe(true);
    const small = await svc.listForActivation(TENANT_A, 1, NOW);
    expect(small.items).toHaveLength(1);
    expect(small.truncated).toBe(true);
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: a live platform grant of row 3 admits the read without a step-up; the activation itself still needs one', async () => {
    const w = controllerFor(
      (actor, op) => actor === OPERATOR && op === 'BP-SAAS-ACTIVATE-001',
    );
    await w.ctl.activationChoices(TENANT_A, {}, asUser(OPERATOR));
    expect(w.reads.listForActivation).toHaveBeenCalledWith(TENANT_A, undefined);
    expect(w.resolver.holdsOnPlatform).toHaveBeenCalledWith(
      OPERATOR,
      'BP-SAAS-ACTIVATE-001',
    );
    await expect(
      w.ctl.activate(
        TENANT_A,
        {
          offer_id: id(1),
          offer_version: 1,
          terms_digest: 'a'.repeat(64),
          intent_id: 'i-1',
        },
        asUser(OPERATOR),
      ),
    ).rejects.toMatchObject({ code: ErrorCode.LIFECYCLE_STEP_UP_REQUIRED });
    expect(w.activation.activate).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: a principal without saas.activate is refused, nothing is read, and the denial is logged without identifiers', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    const w = controllerFor(
      (actor, op) => actor === OPERATOR && op === 'BP-SAAS-ACTIVATE-001',
    );
    await expect(
      w.ctl.activationChoices(TENANT_A, { limit: 10 }, asUser(OTHER_PRINCIPAL)),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
    expect(w.reads.listForActivation).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0][0]);
    for (const secret of [OTHER_PRINCIPAL, TENANT_A]) {
      expect(logged).not.toContain(secret);
    }
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: a catalogue-only or school-scoped grant never admits the read', async () => {
    const w = controllerFor((_actor, op) => op !== 'BP-SAAS-ACTIVATE-001');
    await expect(
      w.ctl.activationChoices(TENANT_A, {}, asUser(OPERATOR)),
    ).rejects.toMatchObject({
      code: ErrorCode.LIFECYCLE_OPERATION_NOT_GRANTED,
    });
    expect(w.reads.listForActivation).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: impersonated use of the grant is refused before any grant or offer read', async () => {
    const w = controllerFor(() => true);
    await expect(
      w.ctl.activationChoices(
        TENANT_A,
        {},
        asUser(OPERATOR, { actorSub: OTHER_PRINCIPAL }),
      ),
    ).rejects.toThrow(
      'Role-grant authority is not available while impersonating.',
    );
    expect(w.resolver.holdsOnPlatform).not.toHaveBeenCalled();
    expect(w.reads.listForActivation).not.toHaveBeenCalled();
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: Decimal terms reach the client as exact strings the digest binds', async () => {
    const offer = offerRow({ tax_rate: new Prisma.Decimal('0.1600') });
    const { svc } = service([offer]);
    const [only] = (await svc.listForActivation(TENANT_A, undefined, NOW))
      .items;
    expect(JSON.parse(JSON.stringify(only))).toMatchObject({
      price_amount: '0',
      tax_rate: '0.16',
    });
  });

  it('BP-SAAS-ACTIVATE-001 INV-AUTHZ-046: the projected response keeps every term the digest binds and nothing undeclared', async () => {
    const { svc } = service([offerRow()]);
    const page = await svc.listForActivation(TENANT_A, undefined, NOW);
    expect(
      undeclaredResponseKeys(TenancyLifecycleActivationOffersDto, page),
    ).toEqual([]);
    expect(projectResponse(TenancyLifecycleActivationOffersDto, page)).toEqual(
      page,
    );
    const leaky = { ...page, items: [{ ...page.items[0], intent_id: 'x' }] };
    expect(
      undeclaredResponseKeys(TenancyLifecycleActivationOffersDto, leaky),
    ).toEqual(['items.0.intent_id']);
  });
});
