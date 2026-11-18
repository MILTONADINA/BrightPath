/**
 * SEC-F18 (CWE-1333): scrubLogText redacted emails with the global pattern
 * /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, which restarts its greedy
 * local part at every offset of a long run with no `@` (about 1.3 s for 50,000
 * letters, reachable from anonymous POST /logs/errors metadata and from every
 * error path). The same shape sat in the ICT ticket screen, the telemetry and
 * diagnostics scrubbers and the error contract. They now use
 * RunAnchoredPattern, which makes the same replacements in linear time; the
 * plain global patterns serve below only as the reference oracle on short
 * inputs. The pre-auth path trim and the crash-frame query strip had the same
 * defect with /\/+$/ and /\?.*$/.
 */
import { scrubLogText } from './log-redaction.util';
import {
  LINEAR_BUDGET_MS,
  elapsedMs,
  mismatches,
  randomCorpus,
} from './redos-test-kit.spec-helper';
import {
  RunAnchoredPattern,
  charClass,
  wordBoundary,
} from './run-anchored-pattern.helper';
import { redactSafeMessage } from './errors/error-contract.redaction';
import { maskDiagnosticsText } from './graph-provider-data-exchange-diagnostics-helper';
import { isPreAuthCeremonyPath } from './ux/ux-error-recovery.helper';
import { screenIctTicketText } from '../it-support/tickets/ict-ticket-content-screen.helper';
import {
  URL_WITH_CREDENTIALS,
  isSecretShaped,
} from '../it-support/services/ict-reference.validator';
import { scrubText } from '../privacy-rights/telemetry-inventory.helper';
import { crashDiagnosticFromSentryEvent } from '../privacy-rights/crash-diagnostic.helper';

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const EMAIL_WORD = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;
const OPAQUE_RUN =
  /\b(?=[A-Za-z0-9+_-]*\d)(?=[A-Za-z0-9+_-]*[a-z])(?=[A-Za-z0-9+_-]*[A-Z])[A-Za-z0-9+_-]{32,}={0,2}/g;
const OLD_URL_WITH_CREDENTIALS = /[a-z][a-z0-9+.-]*:\/\/[^/\s]*@/i;

const LETTERS = 'a'.repeat(50_000);

describe('SEC-F18 scrub patterns run in linear time', () => {
  it('SEC-F18 scrubLogText on 50,000 letters with no @ finishes within budget', () => {
    let out = '';
    const ms = elapsedMs(() => {
      out = scrubLogText(LETTERS);
    });
    expect(out).toBe(LETTERS);
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F18 scrubLogText still redacts emails around a long run', () => {
    expect(scrubLogText(`${LETTERS} jane.doe@example.co.ke x`)).toBe(
      `${LETTERS} [redacted-email] x`,
    );
  });

  it.each([
    ['ICT ticket screen', (v: string) => screenIctTicketText(v).text],
    ['telemetry scrubText', scrubText],
    ['diagnostics maskDiagnosticsText', maskDiagnosticsText],
    ['error contract redactSafeMessage', redactSafeMessage],
  ])(
    'SEC-F18 sibling %s on 50,000 letters finishes within budget',
    (_n, run) => {
      for (const value of [
        LETTERS,
        'a-'.repeat(25_000),
        'aB1-'.repeat(12_500),
      ]) {
        expect(elapsedMs(() => run(value))).toBeLessThan(LINEAR_BUDGET_MS);
      }
    },
  );

  it('SEC-F18 sibling ICT reference secret check on a 50,000-character scheme-like run is linear', () => {
    let secret = true;
    const ms = elapsedMs(() => {
      secret = isSecretShaped('a.'.repeat(25_000));
    });
    expect(secret).toBe(false);
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F18 sibling pre-auth path trim on a 50,000-slash path is linear', () => {
    let preAuth = true;
    const ms = elapsedMs(() => {
      preAuth = isPreAuthCeremonyPath(`/${'/'.repeat(50_000)}x`);
    });
    expect(preAuth).toBe(false);
    expect(ms).toBeLessThan(LINEAR_BUDGET_MS);
    expect(isPreAuthCeremonyPath('/api/v1/auth/web-session/login///')).toBe(
      true,
    );
  });

  it('SEC-F18 sibling crash-frame query strip on a 50,000-`?` filename is linear', () => {
    // Every `?` sits before a line break, so none starts a match.
    const event = {
      exception: {
        values: [
          {
            type: 'Error',
            stacktrace: {
              frames: [
                { filename: `app.js${'?'.repeat(50_000)}\nx`, lineno: 1 },
              ],
            },
          },
        ],
      },
    };
    expect(
      elapsedMs(() => crashDiagnosticFromSentryEvent(event as never)),
    ).toBeLessThan(LINEAR_BUDGET_MS);
  });
});

describe('SEC-F18 RunAnchoredPattern makes exactly the plain pattern replacements', () => {
  const corpus = randomCorpus(
    [
      'a',
      'B',
      '1',
      '.',
      '-',
      '_',
      '%',
      '+',
      '@',
      ' ',
      'co',
      '!',
      '=',
      'x@y.ab',
    ],
    60_000,
    16,
  );

  it.each([
    ['email', EMAIL, charClass(/[A-Za-z0-9._%+-]/), undefined],
    [
      'email with word boundaries',
      EMAIL_WORD,
      charClass(/[A-Za-z0-9._%+-]/),
      wordBoundary,
    ],
  ])('SEC-F18 %s', (_name, plain, isRunChar, canStart) => {
    const linear = new RunAnchoredPattern(plain, isRunChar, canStart);
    expect(
      mismatches(
        corpus,
        (v) => v.replace(linear, '#'),
        (v) => v.replace(plain, '#'),
      ),
    ).toEqual([]);
    expect(
      mismatches(
        corpus,
        (v) => linear.test(v),
        (v) => new RegExp(plain.source).test(v),
      ),
    ).toEqual([]);
  });

  it('SEC-F18 opaque base64-like run (error contract)', () => {
    const linear = new RunAnchoredPattern(
      OPAQUE_RUN,
      charClass(/[A-Za-z0-9+_-]/),
      wordBoundary,
    );
    const runs = randomCorpus(
      ['a', 'B', '1', '-', '+', '_', '=', ' ', '/', 'aB1x'],
      40_000,
      30,
    );
    const long = runs.map((v) => v.repeat(3));
    expect(
      mismatches(
        long,
        (v) => v.replace(linear, '#'),
        (v) => v.replace(OPAQUE_RUN, '#'),
      ),
    ).toEqual([]);
  });

  it('SEC-F18 replacer functions receive the match and its groups', () => {
    const linear = new RunAnchoredPattern(
      /([a-z]+)@([a-z]+)\.ab/g,
      charClass(/[a-z]/),
    );
    expect(
      'x jo@me.ab y'.replace(
        linear,
        (m, user: string, host: string) => `${user}|${host}|${m.length}`,
      ),
    ).toBe('x jo|me|8 y');
    expect(() => 'a@b.ab'.replace(linear, '$1')).toThrow('$ substitutions');
  });

  it('SEC-F18 the URL-with-credentials check accepts exactly what the old pattern accepted', () => {
    const urls = randomCorpus(
      ['a', 'Z', '1', '+', '.', ':', '/', '//', '://', '@', ' ', 'x'],
      60_000,
      12,
    );
    expect(
      mismatches(
        urls,
        (v) => URL_WITH_CREDENTIALS.test(v),
        (v) => OLD_URL_WITH_CREDENTIALS.test(v),
      ),
    ).toEqual([]);
  });
});
