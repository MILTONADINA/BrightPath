/**
 * SEC-F19 (CWE-1333): sanitizeRichContent removed script/style/svg/...
 * elements with /<(script|...)\b[\s\S]*?<\/\1\s*>/gi, run to a fixpoint over
 * the whole input before truncation. Every opening tag without a closing tag
 * rescanned to the end (quadratic: about 6 s for 400,000 characters), and
 * nested fragments that reassemble cost one full pass per level. A pass is
 * now a linear scan with the same output, and the passes are capped (deny by
 * default: past the cap everything from the first dropped-element tag goes).
 * Siblings: the email preview and the email sender stripped tags with
 * /<[^>]*>/g (quadratic on a run of `<`), and the alumni free-text markup
 * check had the same branch plus `<\s*\/?\s*[a-z!?]`.
 */
import {
  removeDroppedElements,
  sanitizeRichContent,
} from './rich-content-allowlist.helper';
import { replaceTagsLinear } from './linear-tag-strip.helper';
import { freeTextRefusal } from './graph-alumni-profile-consent-policy-helper';
import { emailPreviewText } from '../communication/communication-preview-minimisation.helper';
import {
  LINEAR_BUDGET_MS,
  elapsedMs,
  mismatches,
  randomCorpus,
} from './redos-test-kit.spec-helper';

const OLD_DROPPED =
  /<(script|style|iframe|object|embed|svg|math|noscript|template|textarea|title|head)\b[\s\S]*?<\/\1\s*>/gi;
const OLD_MARKUP = /<[^>]*>|<\s*\/?\s*[a-z!?]/i;

describe('SEC-F19 rich-content sanitizer runs in linear time', () => {
  it('SEC-F19 400,000 characters of unclosed `<svg </` finish within budget', () => {
    const value = '<svg </'.repeat(57_143);
    let out = 'unset';
    const ms = elapsedMs(() => {
      out = sanitizeRichContent(value, 'email');
    });
    expect(out).toBe('');
    expect(ms).toBeLessThan(2 * LINEAR_BUDGET_MS);
  });

  it('SEC-F19 deeply nested reassembling fragments are bounded and fail closed', () => {
    let nested = '<script>x</script>';
    for (let i = 0; i < 4_000; i += 1) nested = `<scr${nested}ipt>x</script>`;
    const value = `keep ${nested} tail`;
    let out = 'unset';
    const ms = elapsedMs(() => {
      out = sanitizeRichContent(value, 'email');
    });
    expect(ms).toBeLessThan(2 * LINEAR_BUDGET_MS);
    expect(out.startsWith('keep')).toBe(true);
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toContain('tail');
  });

  it('SEC-F19 one removal pass is exactly the old global replace', () => {
    const corpus = randomCorpus(
      [
        '<svg',
        '<SVG ',
        '</svg>',
        '</svg >',
        '</SvG\n>',
        '<script>',
        '</script>',
        '<scr',
        'ipt>',
        '<svgx',
        'a',
        ' ',
        '<',
        '>',
        '/',
      ],
      60_000,
      10,
    );
    expect(
      mismatches(corpus, removeDroppedElements, (v) =>
        v.replace(OLD_DROPPED, ''),
      ),
    ).toEqual([]);
  });

  it('SEC-F19 ordinary content is unchanged by the rewrite', () => {
    expect(
      sanitizeRichContent(
        '<p>Hi <script>alert(1)</script><b>there</b></p>',
        'email',
      ),
    ).toBe('<p>Hi <b>there</b></p>');
    expect(
      sanitizeRichContent('<scr<script></script>ipt>x</script>ok', 'in_app'),
    ).toBe('ok');
  });
});

describe('SEC-F19 siblings: tag stripping and markup detection run in linear time', () => {
  const LT = '<'.repeat(50_000);

  it('SEC-F19 email preview of 50,000 `<` finishes within budget', () => {
    expect(
      elapsedMs(() => emailPreviewText({ subject: 's', htmlContent: LT })),
    ).toBeLessThan(LINEAR_BUDGET_MS);
  });

  it('SEC-F19 replaceTagsLinear is exactly the old global replace', () => {
    const corpus = randomCorpus(['<', '>', 'a', '<b>', ' ', '/'], 60_000, 14);
    for (const marker of ['', ' ']) {
      expect(
        mismatches(
          corpus,
          (v) => replaceTagsLinear(v, marker),
          (v) => v.replace(/<[^>]*>/g, marker),
        ),
      ).toEqual([]);
    }
    expect(elapsedMs(() => replaceTagsLinear(LT, ''))).toBeLessThan(
      LINEAR_BUDGET_MS,
    );
  });

  it('SEC-F19 alumni markup check: same verdict as the old pattern, linear time', () => {
    const corpus = randomCorpus(
      ['<', '>', '/', ' ', '\t', 'a', 'Z', '!', '?', '1', '\n'],
      60_000,
      10,
    );
    expect(
      mismatches(
        corpus,
        (v) => freeTextRefusal(v) === 'markup',
        (v) => OLD_MARKUP.test(v),
      ),
    ).toEqual([]);
    for (const value of [LT, `<${' '.repeat(50_000)}1`]) {
      expect(elapsedMs(() => freeTextRefusal(value))).toBeLessThan(
        LINEAR_BUDGET_MS,
      );
    }
  });
});
