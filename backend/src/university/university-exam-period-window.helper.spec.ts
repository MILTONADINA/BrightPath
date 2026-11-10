import { BadRequestException, ConflictException } from '@nestjs/common';
import {
  assertPublishable,
  assertRegistrationWindowOpen,
  assertWindowOrdered,
  ExamPeriodWindowRow,
} from './university-exam-period-window.helper';

describe('FR-003 exam period windows and publication', () => {
  const opens = new Date('2026-05-01T00:00:00.000Z');
  const closes = new Date('2026-05-15T00:00:00.000Z');
  const published: ExamPeriodWindowRow = {
    status: 'published',
    window_opens_at: opens,
    window_closes_at: closes,
    window_start_inclusive: true,
    window_end_inclusive: false,
  };
  const at = (iso: string) => new Date(iso);

  it('admits the opening instant and refuses the closing instant by default ([opens, closes))', () => {
    expect(() => assertRegistrationWindowOpen(published, opens)).not.toThrow();
    expect(() =>
      assertRegistrationWindowOpen(published, at('2026-05-14T23:59:59.999Z')),
    ).not.toThrow();
    expect(() => assertRegistrationWindowOpen(published, closes)).toThrow(
      ConflictException,
    );
  });

  it('refuses one instant before the opening', () => {
    expect(() =>
      assertRegistrationWindowOpen(published, at('2026-04-30T23:59:59.999Z')),
    ).toThrow(ConflictException);
  });

  it('honours an exclusive start and an inclusive end when the policy says so', () => {
    const policy = {
      ...published,
      window_start_inclusive: false,
      window_end_inclusive: true,
    };
    expect(() => assertRegistrationWindowOpen(policy, opens)).toThrow(
      ConflictException,
    );
    expect(() => assertRegistrationWindowOpen(policy, closes)).not.toThrow();
  });

  it('refuses any registration against a draft, cancelled or superseded period', () => {
    for (const status of ['draft', 'planned', 'cancelled', 'superseded']) {
      expect(() =>
        assertRegistrationWindowOpen({ ...published, status }, opens),
      ).toThrow(ConflictException);
    }
  });

  it('refuses publication without a complete window', () => {
    expect(() =>
      assertPublishable({ ...published, window_closes_at: null }),
    ).toThrow(ConflictException);
    expect(() => assertPublishable(published)).not.toThrow();
  });

  it('refuses an empty or inverted window at the boundary', () => {
    expect(() => assertWindowOrdered(opens, opens)).toThrow(
      BadRequestException,
    );
    expect(() => assertWindowOrdered(closes, opens)).toThrow(
      BadRequestException,
    );
    expect(() => assertWindowOrdered(opens, closes)).not.toThrow();
    expect(() => assertWindowOrdered(null, closes)).not.toThrow();
  });
});
