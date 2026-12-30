/** J175 acceptance (features/feature-48 "Restricted fund catalogue lifecycle"). */
import { Prisma } from '@prisma/client';
import { requireRequestSnapshot } from '../auth/request-authorization-snapshot.helper';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { AuditService } from '../audit/audit.service';
import type { AlumniOecCapability } from '../common/capabilities/alumni-onboarding-events-contribution.capabilities';
import { prismaClientDouble } from '../common/testing/prisma-double.spec-helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { fundActor } from './restricted-fund-actor.helper';
import { RestrictedFundsService } from './restricted-funds.service';

jest.mock('../auth/request-authorization-snapshot.helper', () => ({
  requireRequestSnapshot: jest.fn(),
}));

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ME = '33333333-3333-4333-8333-333333333333';

const actor = {
  tenantId: T,
  organizationId: ORG,
  userId: ME,
  capabilities: new Set<AlumniOecCapability>([
    'finance.fund.allocate',
    'finance.fund.correct',
  ]),
};

const fund = (over: object = {}) => ({
  id: 'f1',
  purpose_ref: 'BURSARY',
  currency: 'KES',
  status: 'DRAFT',
  version: 1,
  created_by: ME,
  approved_by: null,
  approved_at: null,
  closed_at: null,
  ...over,
});

function build(restricted_funds: Record<string, unknown>) {
  const audit = { logAwait: jest.fn() };
  const tx = { restricted_funds };
  const prisma = prismaClientDouble({
    ...tx,
    $transaction: jest.fn(async (run: (client: unknown) => unknown) => run(tx)),
  });
  const service = new RestrictedFundsService(
    prisma,
    audit as unknown as AuditService,
  );
  return { service, audit };
}

const request = () =>
  ({
    user: { sub: ME, tenant_id: T },
    organizationScope: { tenantWide: true, organizationIds: [] },
  }) as unknown as RoleScopedRequest;

describe('J175-a the session second factor reaches the grant reader', () => {
  const snapshot = requireRequestSnapshot as jest.Mock;
  it.each([
    [{ subjectId: ME, mfa: { sessionProven: true } }, true],
    [{ subjectId: ME, mfa: { sessionProven: false } }, false],
    [{ subjectId: 'someone-else', mfa: { sessionProven: true } }, false],
  ])('snapshot %j passes %s', async (value, expected) => {
    snapshot.mockReturnValueOnce(value);
    const grants = { capabilitiesFor: jest.fn(async () => new Set<never>()) };
    await fundActor(request(), ORG, grants);
    expect(grants.capabilitiesFor).toHaveBeenCalledWith(
      expect.objectContaining({ secondFactorVerified: expected }),
    );
  });
});

describe('J175-b own draft approval', () => {
  it('is refused as a duty conflict and audited', async () => {
    const { service, audit } = build({
      findFirst: jest.fn(async () => fund()),
      updateMany: jest.fn(async () => ({ count: 0 })),
    });
    await expect(service.approve(actor, 'f1', 1)).rejects.toMatchObject({
      response: { code: 'ALUMNI.CONTRIBUTION.ACTOR_CONFLICTED' },
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'alumni_oec_refusal:fund.approve',
      }),
      expect.anything(),
    );
  });
});

describe('J175-c audit row', () => {
  it('records purpose and currency', async () => {
    const { service, audit } = build({
      findFirst: jest.fn(async () => null),
      create: jest.fn(async () => fund()),
    });
    await service.draft(actor, {
      organization_id: ORG,
      intent_id: 'i1',
      purpose_ref: 'BURSARY',
      currency: 'KES',
    });
    expect(audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: {
          status: 'DRAFT',
          version: 1,
          purpose_ref: 'BURSARY',
          currency: 'KES',
        },
      }),
      expect.anything(),
    );
  });
});

describe('J175-d concurrent drafts', () => {
  it('answers the row the other request stored', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(fund());
    const { service } = build({
      findFirst,
      create: jest.fn(async () => {
        throw new Prisma.PrismaClientKnownRequestError('duplicate', {
          code: 'P2002',
          clientVersion: 'test',
        });
      }),
    });
    await expect(
      service.draft(actor, {
        organization_id: ORG,
        intent_id: 'i1',
        purpose_ref: 'BURSARY',
        currency: 'KES',
      }),
    ).resolves.toMatchObject({ id: 'f1' });
  });
});

describe('catalogue rows state what each route takes', () => {
  const entry = (id: string) =>
    RELEASE_CATALOGUE_ENTRIES.find((e) => e.catalogue_operation_id === id);

  it.each([
    ['finance.restricted_fund.draft', 'INTENT_ID'],
    ['finance.restricted_fund.update', 'NONE'],
    ['finance.restricted_fund.approve', 'NONE'],
    ['finance.restricted_fund.close', 'NONE'],
    ['alumni.metric_values_evidence.submit', 'NONE'],
    ['alumni.journey_evidence.publish', 'NONE'],
    ['alumni.event_feedback_grant.choose', 'INTENT_ID'],
  ])('%s declares %s', (id, idempotency) => {
    expect(entry(id)?.idempotency).toBe(idempotency);
    expect(entry(id)?.gates.includes('intent-idempotency')).toBe(
      idempotency === 'INTENT_ID',
    );
  });

  it('claims no author separation for the participant choosing for themself', () => {
    expect(entry('alumni.event_feedback_grant.choose')?.duty_separation).toBe(
      'the participant alone chooses their own consent',
    );
  });
});
