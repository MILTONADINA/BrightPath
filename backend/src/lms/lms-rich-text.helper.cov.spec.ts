import {
  RICH_TEXT_MAX_BYTES,
  RICH_TEXT_MAX_DEPTH,
  assertRichTextSize,
  parseRichText,
  plainText,
  renderRichText,
} from './lms-rich-text.helper';

const p = (text: string, marks?: { type: string }[]) => ({
  type: 'paragraph',
  content: [marks ? { type: 'text', text, marks } : { type: 'text', text }],
});
const doc = (...content: unknown[]) => ({ type: 'doc', content });

describe('lms-rich-text.helper (strict allowlist)', () => {
  it('refuses a non-serializable document', () => {
    const cyc: Record<string, unknown> = {};
    cyc.self = cyc;
    expect(() => assertRichTextSize(cyc)).toThrow(
      'Document is not serializable',
    );
  });

  it('refuses undefined (no serialization) and oversized documents', () => {
    expect(() => assertRichTextSize(undefined)).toThrow('size bound');
    expect(() => assertRichTextSize('x'.repeat(RICH_TEXT_MAX_BYTES))).toThrow(
      'size bound',
    );
  });

  it('returns the serialized form when within bound', () => {
    expect(assertRichTextSize({ a: 1 })).toBe('{"a":1}');
  });

  it.each([
    [
      'too deep',
      () => {
        let n: unknown = p('x');
        for (let i = 0; i < RICH_TEXT_MAX_DEPTH + 1; i++)
          n = { type: 'list_item', content: [n] };
        return doc(n);
      },
      'nests too deeply',
    ],
    [
      'too many nodes',
      () => doc(...Array.from({ length: 201 }, () => p('a'))),
      'too many nodes',
    ],
    ['non-object node', () => doc('x'), 'Invalid node'],
    ['array node', () => doc([]), 'Invalid node'],
    [
      'unknown attribute',
      () => doc({ ...p('a'), attrs: {} }),
      'Unknown attribute',
    ],
    ['missing type', () => doc({ content: [] }), 'Node type missing'],
    [
      'empty text',
      () => doc({ type: 'paragraph', content: [{ type: 'text', text: '' }] }),
      'Empty text',
    ],
    [
      'text with content',
      () =>
        doc({
          type: 'paragraph',
          content: [{ type: 'text', text: 'a', content: [] }],
        }),
      'cannot contain nodes',
    ],
    [
      'invalid marks',
      () =>
        doc({
          type: 'paragraph',
          content: [{ type: 'text', text: 'a', marks: 'b' }],
        }),
      'Invalid marks',
    ],
    [
      'null mark',
      () =>
        doc({
          type: 'paragraph',
          content: [{ type: 'text', text: 'a', marks: [null] }],
        }),
      'Invalid mark',
    ],
    [
      'mark with extra key',
      () =>
        doc({
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a', marks: [{ type: 'bold', href: 'x' }] },
          ],
        }),
      'Invalid mark',
    ],
    ['link mark', () => doc(p('a', [{ type: 'link' }])), 'Mark not allowed'],
    [
      'text on container',
      () => doc({ type: 'paragraph', text: 'a' }),
      'Unexpected text',
    ],
    [
      'leaf with content',
      () =>
        doc({
          type: 'paragraph',
          content: [{ type: 'hard_break', content: [] }],
        }),
      'Leaf cannot contain nodes',
    ],
    [
      'unknown node type',
      () => doc({ type: 'image' }),
      'Node type not allowed',
    ],
    [
      'nested document',
      () => doc({ type: 'doc', content: [] }),
      'Nested document',
    ],
    [
      'non-array content',
      () => doc({ type: 'paragraph', content: 'x' }),
      'Invalid content',
    ],
    ['non-doc root', () => p('a'), 'Root must be a document'],
    ['blank document', () => doc(p('   ')), 'Document is empty'],
  ])('refuses %s', (_n, build, msg) => {
    expect(() => parseRichText(build())).toThrow(msg as string);
  });

  it('canonicalises marks and defaults missing content', () => {
    const out = parseRichText(
      doc(
        p('hi', [{ type: 'bold' }]),
        { type: 'paragraph' },
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'z', marks: [] },
            { type: 'hard_break' },
          ],
        },
      ),
    );
    expect(out.content?.[0].content?.[0]).toEqual({
      type: 'text',
      text: 'hi',
      marks: [{ type: 'bold' }],
    });
    expect(out.content?.[1]).toEqual({ type: 'paragraph', content: [] });
    expect(out.content?.[2].content).toEqual([
      { type: 'text', text: 'z' },
      { type: 'hard_break' },
    ]);
  });

  it('computes plain text with line breaks', () => {
    const d = parseRichText(
      doc(
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'a' },
            { type: 'hard_break' },
            { type: 'text', text: 'b' },
          ],
        },
        p('c'),
      ),
    );
    expect(plainText(d)).toBe('a\nb\nc');
    expect(plainText({ type: 'text' })).toBe('');
    expect(plainText({ type: 'paragraph' })).toBe('');
  });

  it('renders inert HTML with escaping, marks, lists and breaks', () => {
    const html = renderRichText(
      doc(
        p('<b>&', [{ type: 'bold' }, { type: 'italic' }]),
        {
          type: 'bullet_list',
          content: [{ type: 'list_item', content: [p('x')] }],
        },
        {
          type: 'ordered_list',
          content: [
            {
              type: 'list_item',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'y' },
                    { type: 'hard_break' },
                  ],
                },
              ],
            },
          ],
        },
      ),
    );
    expect(html).toContain('<p><em><strong>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('&lt;b&gt;');
    expect(html).toContain('<ul><li><p>x</p></li></ul>');
    expect(html).toContain('<ol><li><p>y<br></p></li></ol>');
  });

  it('re-validates on render so stored data cannot bypass the allowlist', () => {
    expect(() => renderRichText(doc({ type: 'image' }))).toThrow(
      'Node type not allowed',
    );
  });
});
