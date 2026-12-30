import {
  isColourValue,
  stripStatusColours,
} from './ux-status-semantics.helper';

describe('ux status semantics coverage gaps', () => {
  it('rejects non-string, blank and oversized colour values', () => {
    expect(isColourValue(12)).toBe(false);
    expect(isColourValue('   ')).toBe(false);
    expect(isColourValue('#' + 'a'.repeat(70))).toBe(false);
    expect(isColourValue('#fff')).toBe(true);
  });

  it('reports a truncated scan when the payload nests deeper than the walk bound', () => {
    let deep: Record<string, unknown> = { status: 'ok' };
    for (let i = 0; i < 200; i++) deep = { child: deep };
    const r = stripStatusColours(deep);
    expect(r.truncated_scan).toBe(true);
    expect(r.stripped).toEqual([]);
  });

  it('strips colour-valued status fields from shallow payloads', () => {
    const r = stripStatusColours({ status: 'red', name: 'x' });
    expect(r.payload).toEqual({ name: 'x' });
    expect(r.stripped).toEqual([
      { path: 'status', reason: 'colour_valued_status' },
    ]);
    expect(r.truncated_scan).toBe(false);
  });
});
