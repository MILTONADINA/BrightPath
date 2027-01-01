import { UnauthorizedException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

const partial = (path: string, names: string[]) => {
  const actual = jest.requireActual(path);
  const out: Record<string, unknown> = { ...actual };
  for (const n of names) out[n] = jest.fn().mockResolvedValue(n);
  return out;
};
jest.mock('./alumni-job-moderation-queue.helper', () =>
  partial('./alumni-job-moderation-queue.helper', [
    'listModerationQueue',
    'listPostingReports',
  ]),
);
jest.mock('./alumni-event-setup.helper', () =>
  partial('./alumni-event-setup.helper', [
    'createRegistrationPolicy',
    'versionRegistrationPolicy',
    'validateEventLocation',
  ]),
);
jest.mock('./alumni-event-version.helper', () =>
  partial('./alumni-event-version.helper', [
    'createAlumniEvent',
    'updateAlumniEvent',
    'publishAlumniEventVersion',
    'listAlumniEvents',
    'getAlumniEvent',
  ]),
);
jest.mock('./alumni-contribution-model.helper', () =>
  partial('./alumni-contribution-model.helper', ['offerContribution']),
);
jest.mock('./alumni-contribution-engagement.helper', () =>
  partial('./alumni-contribution-engagement.helper', [
    'dispatchAccept',
    'dispatchComplete',
  ]),
);
jest.mock('./alumni-finance-link.helper', () =>
  partial('./alumni-finance-link.helper', ['linkFinanceContribution']),
);
jest.mock('./alumni-contribution-read.helper', () =>
  partial('./alumni-contribution-read.helper', [
    'listContributions',
    'getContribution',
  ]),
);
jest.mock('./alumni-contribution-correction.helper', () =>
  partial('./alumni-contribution-correction.helper', [
    'correctInKindAcceptance',
  ]),
);
jest.mock('./alumni-contribution-projection.helper', () =>
  partial('./alumni-contribution-projection.helper', [
    'listContributionFamilies',
  ]),
);
jest.mock('./alumni-newsletter.helper', () =>
  partial('./alumni-newsletter.helper', [
    'composeNewsletter',
    'approveNewsletter',
  ]),
);
jest.mock('./alumni-communication-consent.helper', () =>
  partial('./alumni-communication-consent.helper', ['changePurposeConsent']),
);
jest.mock('./alumni-onboarding-invitation.helper', () =>
  partial('./alumni-onboarding-invitation.helper', ['issueInvitation']),
);
jest.mock('./alumni-onboarding-binding.helper', () =>
  partial('./alumni-onboarding-binding.helper', [
    'acceptInvitation',
    'putFieldPublication',
  ]),
);
jest.mock('./alumni-onboarding-events-contribution.helper', () => {
  const a = jest.requireActual(
    './alumni-onboarding-events-contribution.helper',
  );
  return { ...a, resolveStaffActor: jest.fn() };
});

import * as moderation from './alumni-job-moderation-queue.helper';
import * as setup from './alumni-event-setup.helper';
import * as version from './alumni-event-version.helper';
import * as model from './alumni-contribution-model.helper';
import * as engagement from './alumni-contribution-engagement.helper';
import * as finance from './alumni-finance-link.helper';
import * as read from './alumni-contribution-read.helper';
import * as correction from './alumni-contribution-correction.helper';
import * as projection from './alumni-contribution-projection.helper';
import * as newsletter from './alumni-newsletter.helper';
import * as consent from './alumni-communication-consent.helper';
import * as invitation from './alumni-onboarding-invitation.helper';
import * as binding from './alumni-onboarding-binding.helper';
import * as oec from './alumni-onboarding-events-contribution.helper';
import { AlumniJobModerationController } from './alumni-job-moderation.controller';
import { AlumniEventSetupController } from './alumni-event-setup.controller';
import { AlumniEventModelController } from './alumni-event-model.controller';
import { AlumniEventModelService } from './alumni-event-model.service';
import { AlumniContributionFinanceLinkController } from './alumni-contribution-finance-link.controller';
import { AlumniContributionModelController } from './alumni-contribution-model.controller';
import { AlumniContributionOfferAliasController } from './alumni-contribution-offer-alias.controller';
import { AlumniContributionCustodyController } from './alumni-contribution-custody.controller';
import { AlumniContributionReadController } from './alumni-contribution-read.controller';
import { AlumniContributionIndexController } from './alumni-contribution-index.controller';
import { AlumniCommunicationsController } from './alumni-communications.controller';
import { AlumniOnboardingEventsContributionController } from './alumni-onboarding-events-contribution.controller';
import { AlumniMentorshipRelationshipController } from './alumni-mentorship-relationship.controller';

const orgScope = { organizationIds: ['o1'] };
const req = {
  user: { tenant_id: 't1', sub: 'u1' },
  organizationScope: orgScope,
} as never;
const anon = { user: { sub: 'u1' }, organizationScope: orgScope } as never;
const prisma = { p: 1 } as never;
const audit = { a: 1 } as never;
const ports = { q: 1 } as never;
const ctx = { tenantId: 't1', actorUserId: 'u1', scope: orgScope };
const m = (fn: unknown) => fn as jest.Mock;

beforeEach(() => jest.clearAllMocks());

describe('AlumniJobModerationController', () => {
  it('passes the JWT actor and wired deps to the moderation reads', async () => {
    const c = new AlumniJobModerationController(prisma, audit, ports);
    await expect(
      c.queue({ organization_id: 'o1' } as never, req),
    ).resolves.toBe('listModerationQueue');
    expect(moderation.listModerationQueue).toHaveBeenCalledWith(
      { prisma, audit, ports },
      { tenantId: 't1', userId: 'u1' },
      { organization_id: 'o1' },
    );
    await c.reports('j1', { limit: 3 } as never, req);
    expect(moderation.listPostingReports).toHaveBeenCalledWith(
      { prisma, audit, ports },
      { tenantId: 't1', userId: 'u1' },
      'j1',
      { limit: 3 },
    );
  });

  it('refuses an unauthenticated caller before any read', () => {
    const c = new AlumniJobModerationController(prisma, audit, ports);
    expect(() => c.queue({} as never, { user: null } as never)).toThrow(
      UnauthorizedException,
    );
    expect(moderation.listModerationQueue).not.toHaveBeenCalled();
  });
});

describe('AlumniEventSetupController / AlumniEventModelController', () => {
  const svc = new AlumniEventModelService(prisma, audit, ports, {
    g: 1,
  } as never);
  it('builds deps from its injected collaborators', () => {
    expect(svc.deps).toEqual({ prisma, audit, ports, grants: { g: 1 } });
  });

  it('routes setup operations with the leaf-scoped context', async () => {
    const c = new AlumniEventSetupController(svc);
    await c.createPolicy({ a: 1 } as never, req);
    expect(setup.createRegistrationPolicy).toHaveBeenCalledWith(svc.deps, ctx, {
      a: 1,
    });
    await c.versionPolicy('p1', { b: 1 } as never, req);
    expect(setup.versionRegistrationPolicy).toHaveBeenCalledWith(
      svc.deps,
      ctx,
      'p1',
      { b: 1 },
    );
    await c.validateLocation({ c: 1 } as never, req);
    expect(setup.validateEventLocation).toHaveBeenCalledWith(svc.deps, ctx, {
      c: 1,
    });
  });

  it('routes event model operations and refuses a client audience query', async () => {
    const c = new AlumniEventModelController(svc);
    await c.create({ a: 1 } as never, req);
    expect(version.createAlumniEvent).toHaveBeenCalledWith(svc.deps, ctx, {
      a: 1,
    });
    await c.update('e1', { b: 1 } as never, req);
    expect(version.updateAlumniEvent).toHaveBeenCalledWith(
      svc.deps,
      ctx,
      'e1',
      { b: 1 },
    );
    await c.publish('e1', 2, { intent_id: 'i1' } as never, {} as never, req);
    expect(version.publishAlumniEventVersion).toHaveBeenCalledWith(
      svc.deps,
      ctx,
      'e1',
      2,
      'i1',
    );
    await c.list({ limit: 5 } as never, req);
    expect(version.listAlumniEvents).toHaveBeenCalledWith(svc.deps, ctx, {
      limit: 5,
    });
    await c.get('e1', req);
    expect(version.getAlumniEvent).toHaveBeenCalledWith(svc.deps, ctx, 'e1');
    expect(() =>
      c.publish(
        'e1',
        2,
        { intent_id: 'i' } as never,
        { audience: 'all' } as never,
        req,
      ),
    ).toThrow();
    expect(version.publishAlumniEventVersion).toHaveBeenCalledTimes(1);
  });

  it('refuses a request with no tenant before reaching the helper', () => {
    const c = new AlumniEventModelController(svc);
    expect(() => c.get('e1', anon)).toThrow();
    expect(version.getAlumniEvent).not.toHaveBeenCalled();
  });
});

describe('contribution controllers', () => {
  it('offer (canonical and deprecated alias) binds the alumnus id into the route context', async () => {
    for (const c of [
      new AlumniContributionModelController(prisma, audit),
      new AlumniContributionOfferAliasController(prisma, audit),
    ]) {
      await c.offer('a1', { k: 1 } as never, req);
      expect(model.offerContribution).toHaveBeenLastCalledWith(
        { prisma, audit, ports: model.UNCONFIGURED_CONTRIBUTION_PORTS },
        { ...ctx, alumniId: 'a1' },
        { k: 1 },
      );
    }
  });

  it('accept, finance link, complete and correct pass the tenant context', async () => {
    const mc = new AlumniContributionModelController(prisma, audit);
    await mc.accept('c1', { x: 1 } as never, req);
    expect(engagement.dispatchAccept).toHaveBeenCalledWith(
      { prisma, audit },
      ctx,
      'c1',
      { x: 1 },
    );
    const links = new AlumniContributionFinanceLinkController(prisma, audit);
    await links.linkFinance({ y: 1 } as never, req);
    expect(finance.linkFinanceContribution).toHaveBeenCalledWith(
      { prisma, audit, recheck: expect.any(Function) as unknown },
      ctx,
      { y: 1 },
    );
    const cc = new AlumniContributionCustodyController(prisma, audit);
    await cc.complete('c1', { z: 1 } as never, req);
    expect(engagement.dispatchComplete).toHaveBeenCalledWith(
      { prisma, audit },
      ctx,
      'c1',
      { z: 1 },
    );
    await cc.correct('c1', { w: 1 } as never, req);
    expect(correction.correctInKindAcceptance).toHaveBeenCalledWith(
      { prisma, audit },
      ctx,
      'c1',
      { w: 1 },
    );
  });

  it('accepts the userId alias and a missing actor as null', async () => {
    const mc = new AlumniContributionModelController(prisma, audit);
    await mc.accept(
      'c1',
      {} as never,
      { user: { tenant_id: 't1', userId: 'u2' } } as never,
    );
    expect(m(engagement.dispatchAccept).mock.calls[0][1].actorUserId).toBe(
      'u2',
    );
    await mc.accept('c1', {} as never, { user: { tenant_id: 't1' } } as never);
    expect(
      m(engagement.dispatchAccept).mock.calls[1][1].actorUserId,
    ).toBeNull();
  });

  it('read and index routes are tenant-scoped and refuse a missing tenant', async () => {
    const rc = new AlumniContributionReadController(prisma);
    const sc = { tenantId: 't1', scope: orgScope };
    await rc.list({ limit: 2 } as never, req);
    expect(read.listContributions).toHaveBeenCalledWith(
      expect.objectContaining({ prisma }),
      sc,
      { limit: 2 },
    );
    await rc.get('c1', req);
    expect(read.getContribution).toHaveBeenCalledWith(
      expect.objectContaining({ prisma }),
      sc,
      'c1',
    );
    const ic = new AlumniContributionIndexController(prisma);
    await ic.list('a1', { limit: 1 } as never, req);
    expect(projection.listContributionFamilies).toHaveBeenCalledWith(
      { prisma },
      sc,
      'a1',
      { limit: 1 },
    );
    expect(() => rc.get('c1', anon)).toThrow();
    expect(() => ic.list('a1', {} as never, anon)).toThrow();
    expect(() => rc.list({} as never, anon)).toThrow();
    expect(read.getContribution).toHaveBeenCalledTimes(1);
  });
});

describe('AlumniCommunicationsController', () => {
  it('routes compose, approve and consent with the JWT actor', async () => {
    const c = new AlumniCommunicationsController(prisma, audit, ports);
    const deps = { prisma, audit, ports };
    const actor = { tenantId: 't1', userId: 'u1' };
    await c.compose({ a: 1 } as never, req);
    expect(newsletter.composeNewsletter).toHaveBeenCalledWith(deps, actor, {
      a: 1,
    });
    await c.approve('n1', { b: 1 } as never, req);
    expect(newsletter.approveNewsletter).toHaveBeenCalledWith(
      deps,
      actor,
      'n1',
      { b: 1 },
      expect.any(Date),
    );
    await c.consent('EVENTS' as never, { c: 1 } as never, req);
    expect(consent.changePurposeConsent).toHaveBeenCalledWith(
      deps,
      actor,
      'EVENTS',
      { c: 1 },
      expect.any(Date),
    );
    expect(() => c.compose({} as never, { user: {} } as never)).toThrow(
      UnauthorizedException,
    );
  });
});

describe('AlumniOnboardingEventsContributionController', () => {
  const grants = { capabilitiesFor: jest.fn() } as never;
  it('issues only after the staff actor resolves for the requested school', async () => {
    m(oec.resolveStaffActor).mockResolvedValueOnce({ actor: 1 });
    const c = new AlumniOnboardingEventsContributionController(
      prisma,
      audit,
      grants,
    );
    await expect(
      c.issue({ organization_id: 'o1' } as never, req),
    ).resolves.toBe('issueInvitation');
    expect(oec.resolveStaffActor).toHaveBeenCalledWith(req, 'o1', grants);
    expect(invitation.issueInvitation).toHaveBeenCalledWith(
      { prisma, audit },
      invitation.UNCONFIGURED_ONBOARDING_PORTS,
      { actor: 1 },
      { organization_id: 'o1' },
    );
    m(oec.resolveStaffActor).mockRejectedValueOnce(
      new DomainException(ErrorCode.AUTH_TENANT_MISMATCH, 'x'),
    );
    await expect(
      c.issue({ organization_id: 'o2' } as never, req),
    ).rejects.toBeInstanceOf(DomainException);
    expect(invitation.issueInvitation).toHaveBeenCalledTimes(1);
  });

  it('accepts and publishes fields as the authenticated principal', async () => {
    const c = new AlumniOnboardingEventsContributionController(
      prisma,
      audit,
      grants,
    );
    await c.accept(
      {
        invitation_secret: 's',
        ceremony_evidence_ref: 'r',
        intent_id: 'i',
      } as never,
      req,
    );
    expect(binding.acceptInvitation).toHaveBeenCalledWith(
      { prisma, audit },
      invitation.UNCONFIGURED_ONBOARDING_PORTS,
      {
        tenantId: 't1',
        principalId: 'u1',
        secret: 's',
        ceremonyEvidenceRef: 'r',
        intentId: 'i',
      },
    );
    const body = {
      organization_id: 'o1',
      value: 'v',
      audience: 'PRIVATE',
      purposes: [],
      intent_id: 'i',
    };
    await c.putField({ field: 'email' } as never, body as never, req);
    expect(m(binding.putFieldPublication).mock.calls[0][2]).toEqual(
      expect.objectContaining({
        field: 'email',
        expectedVersion: 0,
        principalId: 'u1',
      }),
    );
    await c.putField(
      { field: 'email' } as never,
      { ...body, expected_version: 4 } as never,
      req,
    );
    expect(
      m(binding.putFieldPublication).mock.calls[1][2].expectedVersion,
    ).toBe(4);
    expect(() =>
      c.accept({} as never, { user: { tenant_id: 't1' } } as never),
    ).toThrow();
  });
});

describe('AlumniMentorshipRelationshipController', () => {
  it('resolves participant/reviewer capabilities before each relationship write', async () => {
    const s = {
      resolve: jest.fn().mockResolvedValue('S'),
      resolveAny: jest.fn().mockResolvedValue('S'),
    };
    const rel = {
      checkIn: jest.fn().mockResolvedValue(1),
      complain: jest.fn().mockResolvedValue(2),
      exit: jest.fn().mockResolvedValue(3),
    };
    const c = new AlumniMentorshipRelationshipController(
      s as never,
      rel as never,
    );
    await expect(
      c.checkIn(req, { id: 'm1' } as never, { a: 1 } as never),
    ).resolves.toBe(1);
    expect(s.resolveAny).toHaveBeenLastCalledWith(req, [
      'mentorship.participate',
      'mentorship.review',
    ]);
    expect(rel.checkIn).toHaveBeenCalledWith('S', 'm1', { a: 1 });
    await expect(
      c.complain(req, { id: 'm1' } as never, { b: 1 } as never),
    ).resolves.toBe(2);
    expect(s.resolve).toHaveBeenCalledWith(req, 'mentorship.participate');
    await expect(
      c.exit(req, { id: 'm1' } as never, { c: 1 } as never),
    ).resolves.toBe(3);
    expect(rel.exit).toHaveBeenCalledWith('S', 'm1', { c: 1 });
    s.resolve.mockRejectedValueOnce(
      new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no'),
    );
    await expect(
      c.complain(req, { id: 'm1' } as never, {} as never),
    ).rejects.toBeInstanceOf(DomainException);
    expect(rel.complain).toHaveBeenCalledTimes(1);
  });
});
