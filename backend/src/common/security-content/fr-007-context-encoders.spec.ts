import {
  CONTEXT_ENCODER_VERSION,
  OutputContext,
  attachmentDisposition,
  encodeCsvCell,
  encodeHtmlAttribute,
  encodeHtmlText,
  selectContextEncoder,
  validateCssValue,
  validateDeepLink,
  validateHeaderValue,
  validateNavigationUrl,
} from './context-encoders.helper';

describe('FR-007 context-specific encoders', () => {
  it('escapes HTML text and attribute contexts differently', () => {
    expect(encodeHtmlText('<img src=x onerror=alert(1)>')).toEqual({
      ok: true,
      value: '&lt;img src=x onerror=alert(1)&gt;',
    });
    expect(encodeHtmlAttribute('a`b=c"')).toEqual({
      ok: true,
      value: 'a&#96;b&#61;c&quot;',
    });
  });

  it.each([
    ['javascript:alert(1)', 'disallowed_scheme'],
    ['JaVaScRiPt:alert(1)', 'disallowed_scheme'],
    ['data:text/html,<script>', 'disallowed_scheme'],
    ['vbscript:msgbox', 'disallowed_scheme'],
    ['java\tscript:alert(1)', 'control_character'],
    [' javascript:alert(1)', 'control_character'],
    ['//evil.example/x', 'protocol_relative'],
    ['/\\evil.example', 'backslash'],
    ['https://good.example@evil.example/', 'userinfo'],
    ['relative/path', 'malformed'],
    ['', 'empty'],
    ['https://ex\u202eample.com', 'control_character'],
  ])('refuses hostile URL %p', (raw, reason) => {
    expect(validateNavigationUrl(raw)).toEqual({ ok: false, reason });
  });

  it('admits https, mailto and single-slash relative URLs', () => {
    expect(validateNavigationUrl('https://example.org/a?b=1')).toEqual({
      ok: true,
      value: 'https://example.org/a?b=1',
    });
    expect(validateNavigationUrl('mailto:office@example.org').ok).toBe(true);
    expect(validateNavigationUrl('/students/1')).toEqual({
      ok: true,
      value: '/students/1',
    });
    expect(validateNavigationUrl('https://[bad', ['https:'])).toEqual({
      ok: false,
      reason: 'malformed',
    });
  });

  it('accepts only the closed CSS value grammar', () => {
    expect(validateCssValue('#1a2b3c').ok).toBe(true);
    expect(validateCssValue('dark-blue').ok).toBe(true);
    for (const hostile of [
      'expression(alert(1))',
      'url(javascript:x)',
      'red;background:url(x)',
      '@import x',
    ]) {
      expect(validateCssValue(hostile)).toEqual({
        ok: false,
        reason: 'css_value_not_allowed',
      });
    }
  });

  it.each(['=SUM(A1)', '+1', '-2', '@cmd', '\tx', '\rx'])(
    'neutralises formula cell %p',
    (cell) => {
      const out = encodeCsvCell(cell);
      expect(out.ok && out.value.startsWith(`"'`)).toBe(true);
    },
  );

  it('quotes CSV cells and doubles embedded quotes', () => {
    expect(encodeCsvCell('a"b')).toEqual({ ok: true, value: '"a""b"' });
  });

  it.each(['a\r\nSet-Cookie: x=1', 'a\nb', 'a\u0000b', 'a\tb', 'a\u007fb'])(
    'refuses header value with control characters %p',
    (v) =>
      expect(validateHeaderValue(v)).toEqual({
        ok: false,
        reason: 'control_character',
      }),
  );

  it('admits a plain header value and refuses a non-string', () => {
    expect(validateHeaderValue('report.pdf')).toEqual({
      ok: true,
      value: 'report.pdf',
    });
    expect(validateHeaderValue(42 as unknown as string)).toEqual({
      ok: false,
      reason: 'malformed',
    });
  });

  it('builds a safe attachment Content-Disposition for any script', () => {
    const header = attachmentDisposition('ré\u202eport"; x\r\n/../é.pdf');
    expect(header.startsWith('attachment; filename="')).toBe(true);
    expect(header).not.toMatch(/[\r\n\u202e]/);
    expect(header).toContain("filename*=UTF-8''");
    expect(attachmentDisposition('')).toContain('filename="file"');
  });

  it('refuses every deep link until a scheme is approved', () => {
    expect(validateDeepLink('brightpath://x')).toEqual({
      ok: false,
      reason: 'context_requires_allowlist',
    });
    expect(validateDeepLink('brightpath://open/x', ['brightpath:']).ok).toBe(
      true,
    );
  });

  it('selects a versioned encoder per context and has no default', () => {
    const contexts: OutputContext[] = [
      'html_text',
      'html_attribute',
      'url',
      'css',
      'csv',
      'header',
      'deep_link',
      'redirect',
    ];
    for (const c of contexts)
      expect(selectContextEncoder(c).version).toBe(CONTEXT_ENCODER_VERSION);
    expect(
      selectContextEncoder('redirect').encode('https://x.example'),
    ).toEqual({ ok: false, reason: 'context_requires_allowlist' });
    expect(selectContextEncoder('url').encode('javascript:x').ok).toBe(false);
    expect(selectContextEncoder('deep_link').encode('x:y').ok).toBe(false);
    expect(() => selectContextEncoder('sql' as OutputContext)).toThrow(
      'No reviewed encoder',
    );
  });
});
