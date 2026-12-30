import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipController } from './alumni-mentorship.controller';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';

const scope = { tenantId: 't1', organizationId: 'o1', actorId: 'u1' };
const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;
const stub = () =>
  new Proxy({} as Record<string, jest.Mock>, {
    get: (t, k: string) => (t[k] ??= jest.fn().mockResolvedValue(k)),
  });

function scopeSvc() {
  return { resolve: jest.fn().mockResolvedValue(scope) };
}

describe('AlumniMentorshipController', () => {
  it('resolves the named capability before each mentorship operation', async () => {
    const s = scopeSvc();
    const match = stub();
    const reviews = stub();
    const ctl = new AlumniMentorshipController(
      s as never,
      match as never,
      reviews as never,
    );
    await expect(ctl.offer(req, { o: 1 } as never)).resolves.toBe(
      'createOffer',
    );
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'mentorship.offer');
    expect(match.createOffer).toHaveBeenCalledWith(scope, { o: 1 });
    await ctl.request(req, { r: 1 } as never);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'mentorship.request');
    expect(match.createRequest).toHaveBeenCalledWith(scope, { r: 1 });
    await ctl.propose(req, { p: 1 } as never);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'mentorship.review');
    expect(match.createProposal).toHaveBeenCalledWith(scope, { p: 1 });
    await ctl.proposals(req, { limit: 5, after: 'c' } as never);
    expect(match.listProposals).toHaveBeenCalledWith(scope, 5, 'c');
    await ctl.review(req, { id: 'p1' } as never, { d: 1 } as never);
    expect(reviews.review).toHaveBeenCalledWith(scope, 'p1', { d: 1 });
  });

  it('does not reach the service when the capability is not granted', async () => {
    const s = {
      resolve: jest
        .fn()
        .mockRejectedValue(
          new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no'),
        ),
    };
    const match = stub();
    const ctl = new AlumniMentorshipController(
      s as never,
      match as never,
      stub() as never,
    );
    await expect(ctl.offer(req, {} as never)).rejects.toBeInstanceOf(
      DomainException,
    );
    expect(match.createOffer).not.toHaveBeenCalled();
  });
});

describe('AlumniSuccessStoriesController', () => {
  it('requires alumni.story.publish for every operation', async () => {
    const s = scopeSvc();
    const stories = stub();
    const ctl = new AlumniSuccessStoriesController(
      s as never,
      stories as never,
    );
    await ctl.draft(req, { a: 1 } as never);
    expect(stories.draft).toHaveBeenCalledWith(scope, { a: 1 });
    await ctl.verify(req, { id: 's1' } as never, { b: 1 } as never);
    expect(stories.verifyClaim).toHaveBeenCalledWith(scope, 's1', { b: 1 });
    await ctl.subject(req, { id: 's1' } as never, { c: 1 } as never);
    expect(stories.recordSubjectAuthority).toHaveBeenCalledWith(scope, 's1', {
      c: 1,
    });
    await ctl.publish(req, { id: 's1' } as never, { d: 1 } as never);
    expect(stories.publish).toHaveBeenCalledWith(scope, 's1', { d: 1 });
    await ctl.withdraw(req, { id: 's1' } as never, { e: 1 } as never);
    expect(stories.withdraw).toHaveBeenCalledWith(scope, 's1', { e: 1 });
    expect(s.resolve).toHaveBeenCalledTimes(5);
    expect(new Set(s.resolve.mock.calls.map((c) => c[1]))).toEqual(
      new Set(['alumni.story.publish']),
    );
  });

  it('denies before the story service is touched', async () => {
    const s = {
      resolve: jest
        .fn()
        .mockRejectedValue(
          new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no'),
        ),
    };
    const stories = stub();
    const ctl = new AlumniSuccessStoriesController(
      s as never,
      stories as never,
    );
    await expect(
      ctl.publish(req, { id: 's1' } as never, {} as never),
    ).rejects.toBeInstanceOf(DomainException);
    expect(stories.publish).not.toHaveBeenCalled();
  });
});

import { AlumniMentorshipMeasuresController } from './alumni-mentorship-measures.controller';
import { AlumniDirectoryMentorshipController } from './alumni-directory-mentorship.controller';
import { AlumniSelfProfileController } from './alumni-self-profile.controller';

describe('AlumniMentorshipMeasuresController', () => {
  it('resolves the right capability for each measures operation', async () => {
    const s = { ...scopeSvc(), resolveAny: jest.fn().mockResolvedValue(scope) };
    const m = stub();
    const ctl = new AlumniMentorshipMeasuresController(s as never, m as never);
    await ctl.approve(req, { i: 1 } as never);
    expect(s.resolve).toHaveBeenLastCalledWith(
      req,
      'mentorship.inventory.approve',
    );
    expect(m.approveInventory).toHaveBeenCalledWith(scope, { i: 1 });
    await ctl.kill(req, { id: 'inv1' } as never, {} as never);
    expect(m.killInventory).toHaveBeenCalledWith(scope, 'inv1');
    await ctl.record(req, { k: 1 } as never);
    expect(s.resolveAny).toHaveBeenCalledWith(req, [
      'mentorship.participate',
      'mentorship.review',
    ]);
    expect(m.recordMeasure).toHaveBeenCalledWith(scope, { k: 1 });
    await ctl.report(req);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'mentorship.report');
    expect(m.report).toHaveBeenCalledWith(scope);
  });
});

describe('AlumniDirectoryMentorshipController', () => {
  it('searches and counts with DIRECTORY purpose by default and mapped filters', async () => {
    const s = scopeSvc();
    const d = stub();
    const ctl = new AlumniDirectoryMentorshipController(s as never, d as never);
    await ctl.search(req, {
      programme: ['Eng'],
      limit: 10,
      after: 'c',
    } as never);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'alumni.directory.search');
    expect(d.search).toHaveBeenCalledWith(
      scope,
      'DIRECTORY',
      { PROGRAMME: ['Eng'] },
      10,
      'c',
    );
    await ctl.count(req, { purpose: 'MENTORSHIP' } as never);
    expect(d.count).toHaveBeenCalledWith(scope, 'MENTORSHIP', {});
    await ctl.count(req, {} as never);
    expect(d.count).toHaveBeenLastCalledWith(scope, 'DIRECTORY', {});
  });

  it('lookup needs directory.read and honours the purpose', async () => {
    const s = scopeSvc();
    const d = stub();
    const ctl = new AlumniDirectoryMentorshipController(s as never, d as never);
    await ctl.lookup(req, { profileId: 'p1' } as never, {} as never);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'alumni.directory.read');
    expect(d.lookup).toHaveBeenCalledWith(scope, 'p1', 'DIRECTORY');
    await ctl.lookup(
      req,
      { profileId: 'p1' } as never,
      { purpose: 'MENTORSHIP' } as never,
    );
    expect(d.lookup).toHaveBeenLastCalledWith(scope, 'p1', 'MENTORSHIP');
  });

  it('export checks the export capability before delegating, and denial stops it', async () => {
    const s = scopeSvc();
    const d = stub();
    const ctl = new AlumniDirectoryMentorshipController(s as never, d as never);
    await ctl.export(req, {} as never);
    expect(s.resolve).toHaveBeenLastCalledWith(req, 'alumni.directory.export');
    expect(d.export).toHaveBeenCalled();
    const denied = {
      resolve: jest
        .fn()
        .mockRejectedValue(
          new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no'),
        ),
    };
    const d2 = stub();
    await expect(
      new AlumniDirectoryMentorshipController(
        denied as never,
        d2 as never,
      ).export(req, {} as never),
    ).rejects.toBeInstanceOf(DomainException);
    expect(d2.export).not.toHaveBeenCalled();
  });
});

describe('AlumniSelfProfileController', () => {
  it('forwards the subject tenant + actor', async () => {
    const self = stub();
    const ctl = new AlumniSelfProfileController(self as never);
    await ctl.putContact({ kind: 'EMAIL' } as never, { v: 1 } as never, req);
    expect(self.putContact).toHaveBeenCalledWith('t1', 'u1', 'EMAIL', { v: 1 });
    await ctl.putBiography({ t: 1 } as never, req);
    expect(self.putBiography).toHaveBeenCalledWith('t1', 'u1', { t: 1 });
    await ctl.putAchievements({ e: 1 } as never, req);
    expect(self.putAchievements).toHaveBeenCalledWith('t1', 'u1', { e: 1 });
    await ctl.putExternalLink({ u: 1 } as never, req);
    expect(self.putExternalLink).toHaveBeenCalledWith('t1', 'u1', { u: 1 });
  });
});
