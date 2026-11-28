import {
  sanitizeRichContent,
  sanitizeStoredRichContent,
} from './rich-content-allowlist.helper';

const payloads: string[] = [
  '<img src=x onerror=alert(1)>',
  '<img/src=x/onerror=alert(1)>',
  '<IMG SRC=x OnError=alert(1)//',
  '<a href="JaVaScRiPt:alert(1)">x</a>',
  '<a href="java\tscript:alert(1)">x</a>',
  '<a href="java\u0000script:alert(1)">x</a>',
  '<a href=" \u0001javascript:alert(1)">x</a>',
  '<a href="DATA:text/html;base64,PHNjcmlwdD4=">x</a>',
  '<a href="&#106;avascript:alert(1)">x</a>',
  '<a href="&#x6A;avascript&colon;alert(1)">x</a>',
  'javas&#99;ript:alert(1)',
  '<svg onload=alert(1)>',
  '<svg><script>alert(1)</script></svg>',
  '<math><mtext><table><mglyph><style><img src=x onerror=alert(1)>',
  '<style>*{background:url(javascript:alert(1))}</style>',
  '<p style="background:url(javascript:alert(1))">x</p>',
  '<b onmouseover=alert(1)>x</b>',
  '<b\nonmouseover=alert(1)>x</b>',
  '<scr<script>ipt>alert(1)</scr</script>ipt>',
  '<<script>script>alert(1)<</script>/script>',
  '<p><b><i>unclosed',
  '<a target=_blank href=https://evil.test>x</a>',
  '<scr\u0000ipt>alert(1)</scr\u0000ipt>',
  '<!--<img src=x onerror=alert(1)>-->',
  '<![CDATA[<img src=x onerror=alert(1)>]]>',
  '<iframe srcdoc="&lt;script&gt;alert(1)&lt;/script&gt;">',
  '<p>a</p\n onclick=alert(1)>',
  '</p onclick=alert(1)>',
  '<br/onload=alert(1)>',
  '<li\u000conclick=alert(1)>x</li>',
];

/** The only tags that may remain, bare. */
const BARE_TAG = /^<\/?(b|strong|i|em|br|p|ul|ol|li)>$/;

function tagsIn(html: string): string[] {
  return html.match(/<[^>]*>?/g) ?? [];
}

describe('verifier probe: rich-content allowlist', () => {
  for (const surface of ['in_app', 'email'] as const) {
    it.each(payloads)(`${surface}: %j leaves only bare allowed tags`, (p) => {
      const out = sanitizeRichContent(p, surface);
      for (const tag of tagsIn(out)) expect(tag).toMatch(BARE_TAG);
      expect(out).not.toMatch(/javascript\s*:|data\s*:|vbscript\s*:/i);
      // An event handler survives only as inert text: no raw "<" precedes it.
      expect(out).not.toMatch(/<[^>]*\son\w+\s*=/i);
    });
  }

  it.each(payloads)('stored: %j leaves only bare allowed tags', (p) => {
    const out = sanitizeStoredRichContent(p);
    // Unconditional: a payload that leaves no tag at all must still be asserted on.
    expect(tagsIn(out).filter((tag) => !BARE_TAG.test(tag))).toEqual([]);
    expect(out).not.toMatch(/javascript\s*:|data\s*:|vbscript\s*:/i);
  });

  it.each(payloads)('sms: %j has no angle bracket', (p) => {
    expect(sanitizeRichContent(p, 'sms')).not.toMatch(/[<>]/);
  });

  it.each(payloads)('is idempotent on %j', (p) => {
    const once = sanitizeStoredRichContent(p);
    expect(sanitizeStoredRichContent(once)).toBe(once);
  });

  it('is linear on very long hostile input', () => {
    const inputs = [
      '<script>'.repeat(20000),
      '<a '.repeat(30000),
      'javascript'.repeat(10000) + ' '.repeat(50000),
      '<svg'.repeat(20000) + '</svg>'.repeat(20000),
      '<b'.repeat(50000),
    ];
    for (const input of inputs) {
      const start = Date.now();
      const out = sanitizeStoredRichContent(input);
      expect(Date.now() - start).toBeLessThan(2000);
      for (const tag of tagsIn(out)) expect(tag).toMatch(BARE_TAG);
    }
  });
});
