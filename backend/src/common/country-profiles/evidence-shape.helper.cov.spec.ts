import { parseIsoInstant } from './evidence-shape.helper';

describe('evidence shape instants', () => {
  it('rejects a calendar date the regex accepts but Date cannot parse', () => {
    expect(parseIsoInstant('2026-99-99')).toBeNull();
  });
});
