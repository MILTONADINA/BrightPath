import {
  RICH_TEXT_POLICY,
  RichTextNode,
  sanitizeRichText,
} from './rich-text-sanitizer.helper';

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
const doc = (...content: unknown[]) => ({ type: 'doc', content });

describe('FR-006 versioned allowlist rich-text sanitiser', () => {
  it('keeps the allowlisted nodes and marks and records the policy version', () => {
    const input = doc(
      {
        type: 'paragraph',
        content: [
          {
            type: 'text',
            text: 'Hi',
            marks: [{ type: 'bold' }, { type: 'italic' }],
          },
          { type: 'hard_break' },
        ],
      },
      {
        type: 'bullet_list',
        content: [
          {
            type: 'list_item',
            content: [
              { type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
            ],
          },
        ],
      },
      { type: 'ordered_list', content: [] },
    );
    const out = sanitizeRichText(input, OPTS);
    expect(out.ok && out.policyVersion).toBe(RICH_TEXT_POLICY.version);
    expect(out.ok && out.doc).toEqual(input);
    expect(out.ok && out.report).toEqual({
      droppedNodes: [],
      droppedMarks: [],
      droppedAttributes: [],
    });
  });

  it('drops script, style, base, meta-refresh, svg and unknown nodes with a diff report', () => {
    const out = sanitizeRichText(
      doc(
        { type: 'script', text: 'alert(1)' },
        { type: 'html', text: '<img onerror=alert(1)>' },
        {
          type: 'paragraph',
          content: [
            { type: 'svg' },
            {
              type: 'text',
              text: 'ok',
              marks: [{ type: 'style' }, { type: 'onclick' }, {}],
            },
          ],
        },
        'not-a-node',
        { notype: true },
      ),
      OPTS,
    );
    expect(out.ok).toBe(true);
    if (!out.ok) return;
    expect(out.doc).toEqual(
      doc({ type: 'paragraph', content: [{ type: 'text', text: 'ok' }] }),
    );
    expect(out.report.droppedNodes).toEqual(['script', 'html', 'svg', '?']);
    expect(out.report.droppedMarks).toEqual(['style', 'onclick', '?']);
  });

  it('keeps links only to registry-approved destinations', () => {
    const link = (href: unknown) => ({
      type: 'text',
      text: 'x',
      marks: [{ type: 'link', attrs: { href } }],
    });
    const out = sanitizeRichText(
      doc({
        type: 'paragraph',
        content: [
          link('https://portal.example.org/help/a'),
          link('javascript:alert(1)'),
          link('https://evil.example/help'),
          link(7),
        ],
      }),
      OPTS,
    );
    if (!out.ok) throw new Error('expected ok');
    const texts = (out.doc.content?.[0].content ?? []) as RichTextNode[];
    expect(texts[0].marks).toEqual([
      { type: 'link', attrs: { href: 'https://portal.example.org/help/a' } },
    ]);
    expect(texts.slice(1).every((t) => t.marks === undefined)).toBe(true);
    expect(out.report.droppedAttributes).toEqual([
      'link.href',
      'link.href',
      'link.href',
    ]);
  });

  it('strips control and bidi characters from text and tolerates missing text', () => {
    const out = sanitizeRichText(
      doc({
        type: 'paragraph',
        content: [
          { type: 'text', text: 'a\u0000b\u202ec\nd' },
          { type: 'text' },
        ],
      }),
      OPTS,
    );
    if (!out.ok) throw new Error('expected ok');
    expect(out.doc.content?.[0].content).toEqual([
      { type: 'text', text: 'abc\nd' },
      { type: 'text', text: '' },
    ]);
  });

  it('refuses over-bound documents instead of truncating (O-68-3 bounds)', () => {
    const big = doc({
      type: 'paragraph',
      content: [{ type: 'text', text: 'x'.repeat(RICH_TEXT_POLICY.maxBytes) }],
    });
    expect(sanitizeRichText(big, OPTS)).toMatchObject({
      ok: false,
      reason: 'too_large',
    });
    let deep: Record<string, unknown> = { type: 'text', text: 'x' };
    for (let i = 0; i < RICH_TEXT_POLICY.maxDepth; i += 1)
      deep = { type: 'paragraph', content: [deep] };
    expect(sanitizeRichText(doc(deep), OPTS)).toMatchObject({
      ok: false,
      reason: 'too_deep',
    });
    const many = doc(
      ...Array.from({ length: RICH_TEXT_POLICY.maxNodes }, () => ({
        type: 'hard_break',
      })),
    );
    expect(sanitizeRichText(many, OPTS)).toMatchObject({
      ok: false,
      reason: 'too_many_nodes',
    });
  });

  it('refuses a non-document and an unserialisable input', () => {
    expect(sanitizeRichText('<p>hi</p>', OPTS)).toMatchObject({
      ok: false,
      reason: 'not_a_document',
    });
    expect(sanitizeRichText({ type: 'paragraph' }, OPTS)).toMatchObject({
      ok: false,
      reason: 'not_a_document',
    });
    const cyclic: Record<string, unknown> = { type: 'doc' };
    cyclic.content = [cyclic];
    expect(sanitizeRichText(cyclic, OPTS)).toMatchObject({
      ok: false,
      reason: 'not_a_document',
    });
  });
});
