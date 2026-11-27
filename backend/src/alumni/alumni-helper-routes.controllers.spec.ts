import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

jest.mock('./alumni-job-postings.helper', () => ({
  createJobPosting: jest.fn(),
  moderateJobPosting: jest.fn(),
}));
jest.mock('./alumni-job-visibility.helper', () => ({
  listVisibleJobs: jest.fn(),
}));
jest.mock('./alumni-job-handoff.helper', () => ({
  issueHandoff: jest.fn(),
  readHandoffNotice: jest.fn(),
  reportJobPosting: jest.fn(),
}));
jest.mock('./alumni-checkin.helper', () => ({
  correctCheckIn: jest.fn(),
  decideAttendance: jest.fn(),
  recordCheckIn: jest.fn(),
}));
jest.mock('./alumni-event-projection.helper', () => ({
  ...jest.requireActual('./alumni-event-projection.helper'),
  eventOperationsView: jest.fn(),
  readAccommodationBasis: jest.fn(),
  recordAccommodation: jest.fn(),
}));

jest.mock('./alumni-community-link.helper', () => ({
  listCommunityLinks: jest.fn(),
  publishCommunityLink: jest.fn(),
  readCommunitySpace: jest.fn(),
  reportCommunityLink: jest.fn(),
  withdrawCommunityLink: jest.fn(),
}));
jest.mock('./alumni-reservation-transition.helper', () => ({
  cancelGuest: jest.fn(),
  cancelReservation: jest.fn(),
  listEventReservations: jest.fn(),
  listReservationTransitions: jest.fn(),
  requestReservation: jest.fn(),
}));
jest.mock('./alumni-service-contribution.helper', () => ({
  acceptServiceOffer: jest.fn(),
  completeServiceOffer: jest.fn(),
  scheduleServiceOffer: jest.fn(),
}));
jest.mock('./alumni-onboarding-events-contribution.helper', () => ({
  ...jest.requireActual('./alumni-onboarding-events-contribution.helper'),
  resolveStaffActor: jest.fn(),
}));
import { AlumniCommunityController } from './alumni-community.controller';
import { AlumniEventReservationsController } from './alumni-event-reservations.controller';
import { AlumniServiceContributionsController } from './alumni-service-contributions.controller';
import * as community from './alumni-community-link.helper';
import * as reservations from './alumni-reservation-transition.helper';
import * as service from './alumni-service-contribution.helper';
import { resolveStaffActor } from './alumni-onboarding-events-contribution.helper';
import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import * as postings from './alumni-job-postings.helper';
import * as visibility from './alumni-job-visibility.helper';
import * as handoff from './alumni-job-handoff.helper';
import * as checkin from './alumni-checkin.helper';
import * as projection from './alumni-event-projection.helper';

const req = {
  user: { tenant_id: 't1', sub: 'u1' },
  organizationScope: 'sc',
} as never;

describe('AlumniJobsCommunityController', () => {
  const prisma = {};
  const audit = {};
  const ports = {};
  const ctl = new AlumniJobsCommunityController(
    prisma as never,
    audit as never,
    ports as never,
  );
  const deps = { prisma, audit, ports };
  const actor = { tenantId: 't1', userId: 'u1' };

  beforeEach(() => jest.clearAllMocks());

  it('forwards deps, the token actor and a clock to each helper', async () => {
    await ctl.create({ a: 1 } as never, req);
    expect(postings.createJobPosting).toHaveBeenCalledWith(
      deps,
      actor,
      { a: 1 },
      expect.any(Date),
    );
    await ctl.moderate('j1', { m: 1 } as never, req);
    expect(postings.moderateJobPosting).toHaveBeenCalledWith(
      deps,
      actor,
      'j1',
      { m: 1 },
      expect.any(Date),
    );
    await ctl.list({ q: 1 } as never, req);
    expect(visibility.listVisibleJobs).toHaveBeenCalledWith(
      deps,
      actor,
      { q: 1 },
      expect.any(Date),
    );
    await ctl.notice('j1', req);
    expect(handoff.readHandoffNotice).toHaveBeenCalledWith(
      deps,
      actor,
      'j1',
      expect.any(Date),
    );
    await ctl.handoff('j1', { h: 1 } as never, req);
    expect(handoff.issueHandoff).toHaveBeenCalledWith(
      deps,
      actor,
      'j1',
      { h: 1 },
      expect.any(Date),
    );
    await ctl.report('j1', { r: 1 } as never, req);
    expect(handoff.reportJobPosting).toHaveBeenCalledWith(
      deps,
      actor,
      'j1',
      { r: 1 },
      expect.any(Date),
    );
  });

  it('fails closed without actor or tenant', () => {
    expect(() =>
      ctl.list({} as never, { user: { tenant_id: 't1' } } as never),
    ).toThrow(UnauthorizedException);
    expect(() =>
      ctl.list({} as never, { user: { userId: 'u1' } } as never),
    ).toThrow(ForbiddenException);
    expect(visibility.listVisibleJobs).not.toHaveBeenCalled();
  });
});

describe('AlumniEventOperationsController', () => {
  const model = { deps: { prisma: {} } };
  const ctl = new AlumniEventOperationsController(model as never);
  const ctx = { tenantId: 't1', actorUserId: 'u1', scope: 'sc' };

  beforeEach(() => jest.clearAllMocks());

  it('forwards the model deps and event context', async () => {
    await ctl.checkIn('e1', { a: 1 } as never, req);
    expect(checkin.recordCheckIn).toHaveBeenCalledWith(model.deps, ctx, 'e1', {
      a: 1,
    });
    await ctl.correct('c1', { b: 1 } as never, req);
    expect(checkin.correctCheckIn).toHaveBeenCalledWith(model.deps, ctx, 'c1', {
      b: 1,
    });
    await ctl.decide('e1', { c: 1 } as never, req);
    expect(checkin.decideAttendance).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'e1',
      { c: 1 },
    );
    await ctl.operationsView('e1', { d: 1 } as never, req);
    expect(projection.eventOperationsView).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'e1',
      { d: 1 },
    );
    await ctl.accommodation('r1', { e: 1 } as never, req);
    expect(projection.recordAccommodation).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'r1',
      { e: 1 },
    );
    await ctl.basis('r1', req);
    expect(projection.readAccommodationBasis).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'r1',
    );
  });

  it('fails closed without a tenant', () => {
    expect(() => ctl.basis('r1', { user: {} } as never)).toThrow(
      ForbiddenException,
    );
    expect(projection.readAccommodationBasis).not.toHaveBeenCalled();
  });
});

describe('AlumniCommunityController', () => {
  const deps = { prisma: {}, audit: {}, ports: {} };
  const ctl = new AlumniCommunityController(
    deps.prisma as never,
    deps.audit as never,
    deps.ports as never,
  );
  const actor = { tenantId: 't1', userId: 'u1' };

  beforeEach(() => jest.clearAllMocks());

  it('forwards to the community link helpers', async () => {
    await ctl.publish({ a: 1 } as never, req);
    expect(community.publishCommunityLink).toHaveBeenCalledWith(deps, actor, {
      a: 1,
    });
    await ctl.list({ cursor: 'c', limit: 5 } as never, req);
    expect(community.listCommunityLinks).toHaveBeenCalledWith(
      deps,
      actor,
      'c',
      5,
    );
    await ctl.list({} as never, req);
    expect(community.listCommunityLinks).toHaveBeenLastCalledWith(
      deps,
      actor,
      undefined,
      25,
    );
    await ctl.report('l1', { r: 1 } as never, req);
    expect(community.reportCommunityLink).toHaveBeenCalledWith(
      deps,
      actor,
      'l1',
      { r: 1 },
      expect.any(Date),
    );
    await ctl.withdraw('l1', { w: 1 } as never, req);
    expect(community.withdrawCommunityLink).toHaveBeenCalledWith(
      deps,
      actor,
      'l1',
      { w: 1 },
      expect.any(Date),
    );
    await ctl.space('news' as never, req);
    expect(community.readCommunitySpace).toHaveBeenCalledWith(
      deps,
      actor,
      'news',
    );
  });

  it('fails closed without an actor', () => {
    expect(() =>
      ctl.space('news' as never, { user: { tenant_id: 't1' } } as never),
    ).toThrow(UnauthorizedException);
    expect(community.readCommunitySpace).not.toHaveBeenCalled();
  });
});

describe('AlumniEventReservationsController', () => {
  const model = { deps: { prisma: {} } };
  const ctl = new AlumniEventReservationsController(model as never);
  const ctx = { tenantId: 't1', actorUserId: 'u1', scope: 'sc' };

  it('forwards reservation operations with the intent', async () => {
    await ctl.request('e1', { a: 1 } as never, req);
    expect(reservations.requestReservation).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'e1',
      { a: 1 },
    );
    await ctl.cancel('r1', { intent_id: 'i' } as never, req);
    expect(reservations.cancelReservation).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'r1',
      'i',
    );
    await ctl.cancelGuest('r1', 'g1', { intent_id: 'j' } as never, req);
    expect(reservations.cancelGuest).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'r1',
      'g1',
      'j',
    );
    await ctl.list('e1', { p: 1 } as never, req);
    expect(reservations.listEventReservations).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'e1',
      { p: 1 },
    );
    await ctl.transitions('r1', req);
    expect(reservations.listReservationTransitions).toHaveBeenCalledWith(
      model.deps,
      ctx,
      'r1',
    );
  });
});

describe('AlumniServiceContributionsController', () => {
  const prisma = {};
  const audit = {};
  const grants = {};
  const ctl = new AlumniServiceContributionsController(
    prisma as never,
    audit as never,
    grants as never,
  );
  const staff = { tenantId: 't1', organizationId: 'o1' };

  beforeEach(() => {
    jest.clearAllMocks();
    (resolveStaffActor as jest.Mock).mockResolvedValue(staff);
  });

  it('resolves the staff actor for the body leaf before each transition', async () => {
    await ctl.accept(
      { id: 'c1' } as never,
      { organization_id: 'o1' } as never,
      req,
    );
    expect(resolveStaffActor).toHaveBeenCalledWith(req, 'o1', grants);
    expect(service.acceptServiceOffer).toHaveBeenCalledWith(
      { prisma, audit },
      staff,
      'c1',
      { organization_id: 'o1' },
    );
    await ctl.schedule(
      { id: 'c1' } as never,
      { organization_id: 'o1', s: 1 } as never,
      req,
    );
    expect(service.scheduleServiceOffer).toHaveBeenCalledWith(
      { prisma, audit },
      staff,
      'c1',
      { organization_id: 'o1', s: 1 },
    );
    await ctl.complete(
      { id: 'c1' } as never,
      { organization_id: 'o1', c: 1 } as never,
      req,
    );
    expect(service.completeServiceOffer).toHaveBeenCalledWith(
      { prisma, audit },
      staff,
      'c1',
      { organization_id: 'o1', c: 1 },
    );
  });

  it('does not transition when the staff actor is denied', async () => {
    (resolveStaffActor as jest.Mock).mockRejectedValue(
      new ForbiddenException(),
    );
    await expect(
      ctl.accept(
        { id: 'c1' } as never,
        { organization_id: 'o9' } as never,
        req,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(service.acceptServiceOffer).not.toHaveBeenCalled();
  });
});
