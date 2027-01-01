import { reviewTransition } from './conduct-review.helper';

const draft = {
  id: 'latest',
  version: 2,
  author_id: 'first',
  principal_id: 'recipient',
  act: 'draft',
};
const approve = { act: 'approve', expected_version: 2, draft_id: 'latest' };

describe.each(['purpose', 'safety'])('FR-024 %s', (family) => {
  const current = { ...draft, family };
  it('requires the latest reviewed draft and an independent approver', () => {
    expect(() => reviewTransition(current, approve, 'first')).toThrow();
    expect(() => reviewTransition(current, approve, 'recipient')).toThrow();
    expect(() =>
      reviewTransition(current, { ...approve, draft_id: 'older' }, 'second'),
    ).toThrow();
    expect(() =>
      reviewTransition(current, { ...approve, expected_version: 1 }, 'second'),
    ).toThrow();
    expect(reviewTransition(current, approve, 'second')).toBe(3);
  });
  it('only either participant can end a published decision', () => {
    const active = { ...current, act: 'approve', actor_id: 'second' };
    const end = { ...approve, act: 'end' };
    expect(() => reviewTransition(active, end, 'third')).toThrow();
    expect(reviewTransition(active, end, 'second')).toBe(3);
    expect(reviewTransition(active, end, 'first')).toBe(3);
    expect(() => reviewTransition(active, approve, 'third')).toThrow();
  });
});
