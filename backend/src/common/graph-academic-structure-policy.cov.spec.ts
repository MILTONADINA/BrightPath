import { Prisma } from '@prisma/client';
import {
  evaluateScore,
  parseCalendarDate,
  resolveComponentWeight,
} from './graph-academic-structure-policy-helper';

describe('academic structure policy coverage gaps', () => {
  it('refuses calendar dates that are not strings in YYYY-MM-DD form', () => {
    expect(parseCalendarDate(20260101)).toMatchObject({
      ok: false,
      refusal: 'DATE_INVALID',
    });
    expect(parseCalendarDate('2026-1-1')).toMatchObject({
      ok: false,
      refusal: 'DATE_INVALID',
    });
  });

  it('refuses an entered score that is a float instead of an exact decimal string', () => {
    const r = evaluateScore(
      { status: 'ENTERED', score: 12.5 },
      new Prisma.Decimal('100'),
      {} as never,
    );
    expect(r).toMatchObject({ ok: false, refusal: 'NUMERIC_INVALID' });
  });

  it('refuses a weight that matches more than one component entry', () => {
    const w = new Prisma.Decimal('50');
    expect(
      resolveComponentWeight(
        [
          { component_key: 'exam', weight: w },
          { component_key: 'exam', weight: w },
        ],
        'exam',
      ),
    ).toMatchObject({ ok: false, refusal: 'WEIGHTS_OVERLAP' });
    expect(resolveComponentWeight([], 'exam')).toMatchObject({
      ok: false,
      refusal: 'WEIGHT_MISSING',
    });
  });
});
