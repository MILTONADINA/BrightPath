/**
 * SEC-F3 (CWE-1333): PATCH /settings/tenants runs every free-form settings
 * string through isRegexShapedValue. Its bracket-range token was
 * /\[[^\]]*[0-9A-Za-z]-[0-9A-Za-z][^\]]*\]/, quadratic on one `[` followed by
 * `a-a-...` with no `]`, and cubic with many leading `[` (about 10 s for 50,000
 * characters). The token is now a linear scan with the same accept set.
 */
import {
  LINEAR_BUDGET_MS,
  elapsedMs,
  mismatches,
  randomCorpus,
} from '../../common/redos-test-kit.spec-helper';
import {
  findNationalPatternViolations,
  hasBracketRange,
  isRegexShapedValue,
} from './tenant-settings-no-national-pattern.validator';

const OLD_BRACKET_RANGE = /\[[^\]]*[0-9A-Za-z]-[0-9A-Za-z][^\]]*\]/;

describe('SEC-F3 settings regex-token detector runs in linear time', () => {
  it('SEC-F3 a 50,000-character `[` + `a-` run with no `]` is classified within budget', () => {
    const value = '['.repeat(20) + 'a-'.repeat(25_000);
    let shaped = true;
    const ms = elapsedMs(() => {
      shaped = isRegexShapedValue(value);
    });
    expect(shaped).toBe(false);
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F3 the PATCH /settings/tenants validator path stays within budget', () => {
    const settings = { motto: '['.repeat(20) + 'a-'.repeat(25_000) };
    let rules: string[] = ['unset'];
    const ms = elapsedMs(() => {
      rules = findNationalPatternViolations(settings).map((v) => v.rule);
    });
    expect(rules).toEqual([]);
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F3 the bracket-range scan accepts exactly what the old pattern accepted', () => {
    const corpus = randomCorpus(
      ['[', ']', 'a', 'Z', '0', '9', '-', '-', ' ', '\\', '.'],
      60_000,
      14,
    );
    corpus.push(
      '[0-9]',
      '[A-Z]',
      '[a-z0-9]',
      '[-a]',
      '[a-]',
      ']a-b[',
      '[x][a-b]',
      '[[a-b]',
      '[a-b',
    );
    expect(
      mismatches(corpus, hasBracketRange, (v) => OLD_BRACKET_RANGE.test(v)),
    ).toEqual([]);
  });

  it('SEC-F3 still flags real regular expressions and passes prose', () => {
    expect(isRegexShapedValue('^[0-9]{10}$')).toBe(true);
    expect(isRegexShapedValue('[A-Z][a-z]+')).toBe(true);
    expect(isRegexShapedValue('Open 08:00-17:00 [Mon-Fri]')).toBe(false);
  });
});
