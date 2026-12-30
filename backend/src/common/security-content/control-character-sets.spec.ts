import { isSafeRedirectPath } from '../../auth/web-ceremonies/provider-attempt.policy';
import { sanitizeRichContent } from '../rich-content-allowlist.helper';
import { validatePersonName } from '../ux/ux-plain-content.helper';
import { detectContentType } from './detected-file-type.helper';
import { matchRedirectTarget } from './redirect-allowlist.helper';
import { sanitizeRichText } from './rich-text-sanitizer.helper';

/*
 * The control-character patterns were rewritten from \u0000-style ranges to
 * \p{Cc} classes (no-control-regex). Each sweep below states the ORIGINAL
 * character set as a code-point predicate and proves the public entry point
 * still treats exactly those characters as controls.
 */

const C0 = (c: number) => c <= 0x1f;
const DEL = (c: number) => c === 0x7f;
const C1 = (c: number) => c >= 0x80 && c <= 0x9f;
const TAB_LF_CR = (c: number) => c === 0x09 || c === 0x0a || c === 0x0d;
const BIDI = (c: number) =>
  (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069);

/** Every code point in [from, to] whose classification disagrees. */
function mismatches(
  from: number,
  to: number,
  actual: (ch: string, c: number) => boolean,
  expected: (c: number) => boolean,
): number[] {
  const out: number[] = [];
  for (let c = from; c <= to; c += 1) {
    if (actual(String.fromCharCode(c), c) !== expected(c)) out.push(c);
  }
  return out;
}

describe('control-character sets keep their original membership', () => {
  it('isSafeRedirectPath refuses backslash, C0 and DEL ([\\\\\\u0000-\\u001f\\u007f])', () => {
    expect(
      mismatches(
        0,
        0x3000,
        (ch) => !isSafeRedirectPath(`/a${ch}b`),
        // ':' is refused by the separate scheme rule.
        (c) => c === 0x5c || C0(c) || DEL(c) || c === 0x3a,
      ),
    ).toEqual([]);
  });

  it('validatePersonName flags C0 and DEL only ([\\u0000-\\u001f\\u007f])', () => {
    expect(
      mismatches(
        0,
        0x3000,
        (ch) => {
          const v = validatePersonName(`A${ch}B`);
          return !v.ok && v.reason === 'control_character';
        },
        (c) => C0(c) || DEL(c),
      ),
    ).toEqual([]);
  });

  it('matchRedirectTarget flags C0, space, DEL, C1 and bidi marks', () => {
    expect(
      mismatches(
        0,
        0x3000,
        (ch) => {
          const d = matchRedirectTarget(
            `https://portal.example.org/p${ch}q`,
            'portal',
            [],
          );
          return !d.allowed && d.reason === 'control_character';
        },
        (c) =>
          c <= 0x20 ||
          DEL(c) ||
          C1(c) ||
          c === 0x200e ||
          c === 0x200f ||
          BIDI(c),
      ),
    ).toEqual([]);
  });

  it('sanitizeRichContent strips C0 except tab/LF/CR, DEL and C1', () => {
    expect(
      mismatches(
        0,
        0xff,
        (ch, c) =>
          c !== 0x3c &&
          c !== 0x3e &&
          sanitizeRichContent(`a${ch}b`, 'in_app') === 'ab',
        (c) =>
          c !== 0x3c &&
          c !== 0x3e &&
          (C0(c) || DEL(c) || C1(c)) &&
          !TAB_LF_CR(c),
      ),
    ).toEqual([]);
  });

  it('sanitizeRichContent still restores kept tags through its \\cA..\\cB placeholders', () => {
    expect(sanitizeRichContent('<b>x</b>\u0001', 'in_app')).toBe('<b>x</b>');
  });

  it('sanitizeRichText strips C0 except tab/LF/CR, DEL and bidi controls', () => {
    const textOf = (text: string): string => {
      const r = sanitizeRichText(
        {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
        },
        { linkSurface: 'portal', linkDestinations: [] },
      );
      if (!r.ok) throw new Error(r.reason);
      return r.doc.content?.[0]?.content?.[0]?.text ?? '';
    };
    expect(
      mismatches(
        0,
        0x3000,
        (ch) => textOf(`a${ch}b`) === 'ab',
        (c) => ((C0(c) || DEL(c)) && !TAB_LF_CR(c)) || BIDI(c),
      ),
    ).toEqual([]);
  });

  it('detectContentType treats NUL-BS, SO-SUB and FS-US as binary, ESC and DEL as text', () => {
    expect(
      mismatches(
        0,
        0x7f,
        (_ch, c) =>
          c !== 0x3c &&
          detectContentType(Buffer.from([0x61, c, 0x62])) !== 'text/plain',
        (c) =>
          c !== 0x3c &&
          (c <= 0x08 || (c >= 0x0e && c <= 0x1a) || (c >= 0x1c && c <= 0x1f)),
      ),
    ).toEqual([]);
  });
});
