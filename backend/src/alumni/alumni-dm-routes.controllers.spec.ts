import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { AlumniMentorshipController } from './alumni-mentorship.controller';
import { AlumniSuccessStoriesController } from './alumni-success-stories.controller';

const scope = { tenantId: 't1', organizationId: 'o1', actorId: 'u1' };
const req = { user: { tenant_id: 't1', sub: 'u1' } } as never;
const stub = () =>
  new Proxy({} as Record<string, jest.Mock>, { get: (t, k: string) => (t[k] ??= jest.fn().mockResolvedValue(k)) });

function scopeSvc() {
  return { resolve: jest.fn().mockResolvedValue(scope) };
}

describe('AlumniMentorshipController', () => {
  it('resolves the named capability before each mentorship operation', async () => {
    const s = scopeSvc();
    const match = stub();
    const reviews = stub();
    const ctl = new AlumniMentorshipController(s as never, match as never, reviews as never);
    await expect(ctl.offer(req, { o: 1 } as never)).resolves.toBe('createOffer');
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
    const s = { resolve: jest.fn().mockRejectedValue(new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no')) };
    const match = stub();
    const ctl = new AlumniMentorshipController(s as never, match as never, stub() as never);
    await expect(ctl.offer(req, {} as never)).rejects.toBeInstanceOf(DomainException);
    expect(match.createOffer).not.toHaveBeenCalled();
  });
});

describe('AlumniSuccessStoriesController', () => {
  it('requires alumni.story.publish for every operation', async () => {
    const s = scopeSvc();
    const stories = stub();
    const ctl = new AlumniSuccessStoriesController(s as never, stories as never);
    await ctl.draft(req, { a: 1 } as never);
    expect(stories.draft).toHaveBeenCalledWith(scope, { a: 1 });
    await ctl.verify(req, { id: 's1' } as never, { b: 1 } as never);
    expect(stories.verifyClaim).toHaveBeenCalledWith(scope, 's1', { b: 1 });
    await ctl.subject(req, { id: 's1' } as never, { c: 1 } as never);
    expect(stories.recordSubjectAuthority).toHaveBeenCalledWith(scope, 's1', { c: 1 });
    await ctl.publish(req, { id: 's1' } as never, { d: 1 } as never);
    expect(stories.publish).toHaveBeenCalledWith(scope, 's1', { d: 1 });
    await ctl.withdraw(req, { id: 's1' } as never, { e: 1 } as never);
    expect(stories.withdraw).toHaveBeenCalledWith(scope, 's1', { e: 1 });
    expect(s.resolve).toHaveBeenCalledTimes(5);
    expect(new Set(s.resolve.mock.calls.map((c) => c[1]))).toEqual(new Set(['alumni.story.publish']));
  });

  it('denies before the story service is touched', async () => {
    const s = { resolve: jest.fn().mockRejectedValue(new DomainException(ErrorCode.ALUMNI_DM_CAPABILITY_NOT_GRANTED, 'no')) };
    const stories = stub();
    const ctl = new AlumniSuccessStoriesController(s as never, stories as never);
    await expect(ctl.publish(req, { id: 's1' } as never, {} as never)).rejects.toBeInstanceOf(DomainException);
    expect(stories.publish).not.toHaveBeenCalled();
  });
});
