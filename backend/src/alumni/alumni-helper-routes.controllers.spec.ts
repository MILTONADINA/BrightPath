import { ForbiddenException, UnauthorizedException } from '@nestjs/common';

jest.mock('./alumni-job-postings.helper', () => ({ createJobPosting: jest.fn(), moderateJobPosting: jest.fn() }));
jest.mock('./alumni-job-visibility.helper', () => ({ listVisibleJobs: jest.fn() }));
jest.mock('./alumni-job-handoff.helper', () => ({ issueHandoff: jest.fn(), readHandoffNotice: jest.fn(), reportJobPosting: jest.fn() }));
jest.mock('./alumni-checkin.helper', () => ({ correctCheckIn: jest.fn(), decideAttendance: jest.fn(), recordCheckIn: jest.fn() }));
jest.mock('./alumni-event-projection.helper', () => ({
  ...jest.requireActual('./alumni-event-projection.helper'),
  eventOperationsView: jest.fn(), readAccommodationBasis: jest.fn(), recordAccommodation: jest.fn(),
}));

import { AlumniJobsCommunityController } from './alumni-jobs-community.controller';
import { AlumniEventOperationsController } from './alumni-event-operations.controller';
import * as postings from './alumni-job-postings.helper';
import * as visibility from './alumni-job-visibility.helper';
import * as handoff from './alumni-job-handoff.helper';
import * as checkin from './alumni-checkin.helper';
import * as projection from './alumni-event-projection.helper';

const req = { user: { tenant_id: 't1', sub: 'u1' }, organizationScope: 'sc' } as never;

describe('AlumniJobsCommunityController', () => {
  const prisma = {};
  const audit = {};
  const ports = {};
  const ctl = new AlumniJobsCommunityController(prisma as never, audit as never, ports as never);
  const deps = { prisma, audit, ports };
  const actor = { tenantId: 't1', userId: 'u1' };

  beforeEach(() => jest.clearAllMocks());

  it('forwards deps, the token actor and a clock to each helper', async () => {
    await ctl.create({ a: 1 } as never, req);
    expect(postings.createJobPosting).toHaveBeenCalledWith(deps, actor, { a: 1 }, expect.any(Date));
    await ctl.moderate('j1', { m: 1 } as never, req);
    expect(postings.moderateJobPosting).toHaveBeenCalledWith(deps, actor, 'j1', { m: 1 }, expect.any(Date));
    await ctl.list({ q: 1 } as never, req);
    expect(visibility.listVisibleJobs).toHaveBeenCalledWith(deps, actor, { q: 1 }, expect.any(Date));
    await ctl.notice('j1', req);
    expect(handoff.readHandoffNotice).toHaveBeenCalledWith(deps, actor, 'j1', expect.any(Date));
    await ctl.handoff('j1', { h: 1 } as never, req);
    expect(handoff.issueHandoff).toHaveBeenCalledWith(deps, actor, 'j1', { h: 1 }, expect.any(Date));
    await ctl.report('j1', { r: 1 } as never, req);
    expect(handoff.reportJobPosting).toHaveBeenCalledWith(deps, actor, 'j1', { r: 1 }, expect.any(Date));
  });

  it('fails closed without actor or tenant', () => {
    expect(() => ctl.list({} as never, { user: { tenant_id: 't1' } } as never)).toThrow(UnauthorizedException);
    expect(() => ctl.list({} as never, { user: { userId: 'u1' } } as never)).toThrow(ForbiddenException);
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
    expect(checkin.recordCheckIn).toHaveBeenCalledWith(model.deps, ctx, 'e1', { a: 1 });
    await ctl.correct('c1', { b: 1 } as never, req);
    expect(checkin.correctCheckIn).toHaveBeenCalledWith(model.deps, ctx, 'c1', { b: 1 });
    await ctl.decide('e1', { c: 1 } as never, req);
    expect(checkin.decideAttendance).toHaveBeenCalledWith(model.deps, ctx, 'e1', { c: 1 });
    await ctl.operationsView('e1', { d: 1 } as never, req);
    expect(projection.eventOperationsView).toHaveBeenCalledWith(model.deps, ctx, 'e1', { d: 1 });
    await ctl.accommodation('r1', { e: 1 } as never, req);
    expect(projection.recordAccommodation).toHaveBeenCalledWith(model.deps, ctx, 'r1', { e: 1 });
    await ctl.basis('r1', req);
    expect(projection.readAccommodationBasis).toHaveBeenCalledWith(model.deps, ctx, 'r1');
  });

  it('fails closed without a tenant', () => {
    expect(() => ctl.basis('r1', { user: {} } as never)).toThrow(ForbiddenException);
    expect(projection.readAccommodationBasis).not.toHaveBeenCalled();
  });
});
