import { sanitizeRichContent } from './rich-content-allowlist.helper';

/**
 * features/feature-09 FR-025: rich content passes an allowlisted, versioned
 * sanitizer. An unknown tag or attribute is stripped in in-app, email and SMS
 * surfaces; the text it wrapped is kept.
 */
describe('FR-025 allowlisted rich-content sanitizer', () => {
  it.each(['in_app', 'email'] as const)(
    'strips an unknown tag and every attribute on %s, keeping allowlisted formatting bare',
    (surface) => {
      const out = sanitizeRichContent(
        '<b class="x" onclick="steal()">Term</b> <a href="https://evil.example">open</a> <u>plain</u>',
        surface,
      );
      expect(out).toBe('<b>Term</b> open plain');
    },
  );

  it('drops element bodies that are never displayable text', () => {
    expect(
      sanitizeRichContent('Hi <script>steal()</script> there', 'in_app'),
    ).toBe('Hi  there');
    expect(
      sanitizeRichContent('Hi <style>p{}</style>there <svg onload=x>', 'email'),
    ).toBe('Hi there');
  });

  it('encodes any angle bracket that is not an allowed tag', () => {
    expect(sanitizeRichContent('a <x y> b', 'in_app')).toBe('a  b');
    expect(sanitizeRichContent('1 < 2 and 3 > 2', 'email')).toBe(
      '1 &lt; 2 and 3 &gt; 2',
    );
  });

  it('cannot reassemble a live tag from nested fragments', () => {
    const out = sanitizeRichContent('<scr<x>ipt>steal()</script>', 'in_app');
    expect(out).not.toMatch(/<script/i);
    expect(out).not.toMatch(/<scr</i);
  });

  it('removes all markup on SMS, where no tag is allowed', () => {
    expect(
      sanitizeRichContent('<b>Fees</b> due <a href="x">now</a>', 'sms'),
    ).toBe('Fees due now');
  });

  it('refuses a placeholder forged in input, since control characters are stripped first', () => {
    const out = sanitizeRichContent('\u00011\u0002 <b>x</b>', 'in_app');
    expect(out).toBe('1 <b>x</b>');
  });

  it('removes active URL schemes and caps the length', () => {
    expect(sanitizeRichContent('javascript:alert(1)', 'email')).toBe(
      'alert(1)',
    );
    expect(sanitizeRichContent('x'.repeat(20000), 'in_app')).toHaveLength(
      10000,
    );
  });
});
