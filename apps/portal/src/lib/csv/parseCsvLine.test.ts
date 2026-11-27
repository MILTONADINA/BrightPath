import { describe, expect, it } from 'vitest';
import { parseCsvLine } from './parseCsvLine';

describe('parseCsvLine', () => {
  it('keeps commas inside quoted fields so later columns do not shift', () => {
    expect(parseCsvLine('Ama,"Mensah, Ama","Asthma, peanut allergy",10')).toEqual([
      'Ama',
      'Mensah, Ama',
      'Asthma, peanut allergy',
      '10',
    ]);
  });

  it('unescapes doubled quotes inside quoted fields', () => {
    expect(parseCsvLine('"say ""hi""",x')).toEqual(['say "hi"', 'x']);
  });

  it('preserves empty fields and returns a single empty field for an empty line', () => {
    expect(parseCsvLine('a,,b')).toEqual(['a', '', 'b']);
    expect(parseCsvLine('a,')).toEqual(['a', '']);
    expect(parseCsvLine('')).toEqual(['']);
  });
});
