import { transitionEnd } from './learner-relationship-transition.helper';

describe('transitionEnd', () => {
  const current = {
    effective_from: new Date('2026-01-01T00:00:00.000Z'),
    effective_to: new Date('2026-12-31T00:00:00.000Z'),
  };

  it('requires a shorter end for narrow and keeps the end for dispute', () => {
    expect(() =>
      transitionEnd(current, { transition: 'narrow' } as never),
    ).toThrow();
    expect(() =>
      transitionEnd(current, {
        transition: 'narrow',
        effective_to: '2027-01-01T00:00:00.000Z',
      } as never),
    ).toThrow();
    expect(() =>
      transitionEnd(current, {
        transition: 'dispute',
        effective_to: '2026-02-01T00:00:00.000Z',
      } as never),
    ).toThrow();
    expect(transitionEnd(current, { transition: 'dispute' } as never)).toEqual(
      current.effective_to,
    );
  });

  it('closes a supersede at the earlier of now and the current end', () => {
    const past = {
      ...current,
      effective_to: new Date('2020-01-01T00:00:00.000Z'),
    };
    expect(transitionEnd(past, { transition: 'supersede' } as never)).toEqual(
      past.effective_to,
    );
    const open = { effective_from: current.effective_from, effective_to: null };
    const closed = transitionEnd(open, { transition: 'supersede' } as never);
    expect(closed).toBeInstanceOf(Date);
  });
});
