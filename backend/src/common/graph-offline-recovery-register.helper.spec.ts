import {
  REQUIREMENT,
  parseCsvLine,
  rowFrom,
} from './graph-offline-recovery-register.helper';

describe('parseCsvLine', () => {
  it('unescapes doubled quotes inside a quoted cell', () => {
    expect(parseCsvLine('"a""b",c')).toEqual(['a"b', 'c']);
  });

  it('keeps commas that sit inside a quoted cell', () => {
    expect(parseCsvLine('"x,y",z')).toEqual(['x,y', 'z']);
  });
});

describe('rowFrom', () => {
  const header = 'requirement_id,status,owner';
  const other = 'OTHER-REQ-001,DONE,alice';
  const target = `${REQUIREMENT},OPEN,"bob, ops"`;

  it('returns the single register row for the requirement as named cells', () => {
    expect(rowFrom([header, other, target].join('\n'))).toEqual({
      requirement_id: REQUIREMENT,
      status: 'OPEN',
      owner: 'bob, ops',
    });
  });

  it('refuses a register that carries no row for the requirement', () => {
    expect(() => rowFrom([header, other].join('\n'))).toThrow(
      `expected exactly one ${REQUIREMENT} register row, found 0`,
    );
  });

  it('refuses a register that duplicates the requirement row', () => {
    expect(() => rowFrom([header, target, target].join('\n'))).toThrow(
      `expected exactly one ${REQUIREMENT} register row, found 2`,
    );
  });
});
