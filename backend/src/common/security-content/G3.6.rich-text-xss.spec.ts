import {
  sanitizeRichContent,
  type RichContentSurface,
} from '../rich-content-allowlist.helper';
import {
  RICH_TEXT_POLICY,
  type RichTextNode,
  sanitizeRichText,
} from './rich-text-sanitizer.helper';

/**
 * PREFLIGHT G3.6 / SECURITY_SPEC section 1.4: rich-text sanitizers are tested
 * against malformed markup, URL schemes, SVG/MathML and mutation XSS. Two
 * sanitizers exist (the markup allowlist used by messages and the
 * communication outbox, and the feature 79 structured-document allowlist);
 * both are exercised here with the same hostile battery. No HTML parser is a
 * backend dependency, so parser-differential behaviour is NOT_PROVEN here.
 */
const XSS_MARKUP: readonly string[] = [
  '<img src=x onerror=alert(1)>',
  '<IMG SRC=JaVaScRiPt:alert(1)>',
  '<svg onload=alert(1)><script>alert(1)</script></svg>',
  '<svg><animate onbegin=alert(1) attributeName=x></svg>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)></style></math>',
  '<math><mi xlink:href="javascript:alert(1)">x</mi></math>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  '<template><img src=x onerror=alert(1)></template>',
  '<style><img src=x onerror=alert(1)></style>',
  '<iframe srcdoc="<script>alert(1)</script>"></iframe>',
  '<object data="javascript:alert(1)"></object><embed src="data:text/html,x">',
  '<a href="javascript:alert(1)">x</a>',
  '<a href="java&#x09;script:alert(1)">x</a>',
  '<a href=" JAVASCRIPT :alert(1)">x</a>',
  '<a href="data:text/html,<script>alert(1)</script>">x</a>',
  '<a href="vbscript:msgbox(1)">x</a>',
  '<b onclick="alert(1)" style="x">bold</b>',
  '<p/onmouseover=alert(1)>x</p>',
  '<scr<script>ipt>alert(1)</scr</script>ipt>',
  '<<script>script>alert(1)<</script>/script>',
  '<script>alert(1)',
  '<scRipT >alert(1)</SCRIPT >',
  '<details open ontoggle=alert(1)>',
  '<x-y onfocus=alert(1) autofocus>',
  '"><img src=x onerror=alert(1)>',
  '<div style="background:url(javascript:alert(1))">x</div>',
  '<textarea><img src=x onerror=alert(1)></textarea>',
  '<title><img src=x onerror=alert(1)></title>',
  '\u202e<b>x</b>\u0000<img\u0000 src=x onerror=alert(1)>',
  // Bare schemes in text: inert as text, but an auto-linking renderer would
  // make them live, so the sanitizer removes them too.
  'javascript:alert(1)',
  '<p>Visit JaVaScRiPt :alert(1) or vbscript:x or data:text/html,x</p>',
];

const BARE_ALLOWED_TAG = /<\/?(b|strong|i|em|br|p|ul|ol|li)>/g;

function assertInert(out: string, surface: RichContentSurface): void {
  const residue = out.replace(BARE_ALLOWED_TAG, '');
  // No angle bracket survives outside a bare allowlisted tag: no element,
  // attribute or event handler can be parsed out of the result.
  expect(residue).not.toMatch(/[<>]/);
  if (surface === 'sms') expect(out).not.toMatch(/[<>]/);
  expect(out).not.toMatch(/(javascript|vbscript|data)\s*:/i);
  const hidden = [...out].filter((ch) => {
    const code = ch.codePointAt(0) ?? 0;
    return (
      code <= 0x08 ||
      (code >= 0x202a && code <= 0x202e) ||
      (code >= 0x2066 && code <= 0x2069)
    );
  });
  expect(hidden).toEqual([]);
}

describe('G3.6 markup allowlist sanitizer (rich-content-allowlist.helper) XSS battery', () => {
  it.each(XSS_MARKUP.map((payload) => [payload]))(
    'leaves %j inert on every surface',
    (payload) => {
      for (const surface of ['in_app', 'email', 'sms'] as const) {
        assertInert(sanitizeRichContent(payload, surface), surface);
      }
    },
  );

  it('keeps allowlisted formatting bare, with every attribute removed', () => {
    expect(
      sanitizeRichContent('<b onclick="alert(1)" style="x">bold</b>', 'in_app'),
    ).toBe('<b>bold</b>');
    expect(sanitizeRichContent('<P CLASS=x>a<BR/>b</P>', 'email')).toBe(
      '<p>a<br>b</p>',
    );
  });

  it('is idempotent on hostile input: a second pass cannot expose a new tag', () => {
    for (const payload of XSS_MARKUP) {
      const once = sanitizeRichContent(payload, 'in_app');
      expect(
        sanitizeRichContent(once, 'in_app').replace(BARE_ALLOWED_TAG, ''),
      ).not.toMatch(/[<>]/);
    }
  });
});

const OPTS = {
  linkSurface: 'portal' as const,
  linkDestinations: [
    {
      surface: 'portal' as const,
      origin: 'https://portal.example.org',
      pathPrefix: '/help',
    },
  ],
};
const linkText = (href: unknown): RichTextNode =>
  ({
    type: 'text',
    text: 'x',
    marks: [{ type: 'link', attrs: { href } }],
  }) as RichTextNode;

function allKeys(node: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(node)) node.forEach((n) => allKeys(n, out));
  else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      out.add(key);
      allKeys(value, out);
    }
  }
  return out;
}

function types(node: RichTextNode, out: string[] = []): string[] {
  out.push(node.type);
  (node.content ?? []).forEach((c) => types(c, out));
  return out;
}

describe('G3.6 structured rich-text sanitizer (feature 79 FR-006) XSS battery', () => {
  it('refuses every hostile link destination and keeps only the registry-approved one', () => {
    const hostile = [
      'javascript:alert(1)',
      'JaVaScRiPt:alert(1)',
      ' javascript:alert(1)',
      'java\tscript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'vbscript:msgbox(1)',
      '//evil.example/help',
      'https://portal.example.org.evil.example/help',
      'https://portal.example.org@evil.example/help',
      'https://user@portal.example.org/help',
      'https://portal.example.org/help/../admin',
      'https://portal.example.org/help/%2e%2e/admin',
      'https:\\\\portal.example.org\\help',
      'https://portal.example.org/helpdesk',
      'http://portal.example.org/help',
      'https://portal.example.org/help\u202e',
    ];
    const out = sanitizeRichText(
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              ...hostile.map(linkText),
              linkText('https://portal.example.org/help/a'),
            ],
          },
        ],
      },
      OPTS,
    );
    if (!out.ok) throw new Error('expected ok');
    const texts = out.doc.content?.[0].content ?? [];
    expect(
      texts.slice(0, hostile.length).every((t) => t.marks === undefined),
    ).toBe(true);
    expect(texts[hostile.length].marks).toEqual([
      { type: 'link', attrs: { href: 'https://portal.example.org/help/a' } },
    ]);
    expect(out.report.droppedAttributes).toHaveLength(hostile.length);
  });

  it('drops SVG, MathML, embedding and unknown nodes and every non-allowlisted attribute', () => {
    const input = {
      type: 'doc',
      attrs: { onload: 'alert(1)' },
      content: [
        { type: 'svg', content: [{ type: 'script', text: 'alert(1)' }] },
        { type: 'math', content: [{ type: 'text', text: 'x' }] },
        { type: 'iframe', attrs: { src: 'javascript:alert(1)' } },
        { type: 'image', attrs: { src: 'x', onerror: 'alert(1)' } },
        { type: 'html_block', text: '<img src=x onerror=alert(1)>' },
        {
          type: 'paragraph',
          attrs: { style: 'x', onclick: 'alert(1)' },
          content: [
            {
              type: 'text',
              text: '<img src=x onerror=alert(1)>',
              marks: [{ type: 'bold', attrs: { href: 'javascript:alert(1)' } }],
            },
            { type: 'hard_break', content: [{ type: 'script' }] },
          ],
        },
      ],
    };
    const out = sanitizeRichText(input, OPTS);
    if (!out.ok) throw new Error('expected ok');
    expect(
      types(out.doc).every((t) => RICH_TEXT_POLICY.allowedNodes.includes(t)),
    ).toBe(true);
    expect([...allKeys(out.doc)].sort()).toEqual([
      'content',
      'marks',
      'text',
      'type',
    ]);
    // Markup inside a text node stays text; the render context encodes it.
    expect(out.doc.content).toEqual([
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: '<img src=x onerror=alert(1)>',
            marks: [{ type: 'bold' }],
          },
          { type: 'hard_break' },
        ],
      },
    ]);
    expect(out.report.droppedNodes).toEqual([
      'svg',
      'math',
      'iframe',
      'image',
      'html_block',
    ]);
  });

  it('refuses a document nested past the depth bound instead of walking it', () => {
    let node: RichTextNode = { type: 'text', text: 'x' };
    for (let i = 0; i <= RICH_TEXT_POLICY.maxDepth; i += 1)
      node = { type: 'paragraph', content: [node] };
    expect(sanitizeRichText({ type: 'doc', content: [node] }, OPTS)).toEqual({
      ok: false,
      policyVersion: RICH_TEXT_POLICY.version,
      reason: 'too_deep',
    });
  });
});
