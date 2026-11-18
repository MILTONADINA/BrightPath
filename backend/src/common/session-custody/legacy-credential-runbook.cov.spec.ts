import { parseRunbookArgs } from './legacy-credential-runbook.cli';

describe('parseRunbookArgs coverage gaps', () => {
  const OP = '11111111-1111-4111-8111-111111111111';
  it('rejects a flag that has no value', () => {
    expect(parseRunbookArgs(['inventory', '--operator'])).toBeNull();
  });
  it('requires an input file for custody-verdict', () => {
    expect(parseRunbookArgs(['custody-verdict', '--operator', OP])).toBeNull();
    expect(parseRunbookArgs(['custody-verdict', '--operator', OP, '--input', 'r.json'])).toMatchObject({
      command: 'custody-verdict',
      input: 'r.json',
    });
  });
});
