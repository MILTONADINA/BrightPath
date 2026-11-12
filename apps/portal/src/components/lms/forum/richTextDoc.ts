/**
 * Forum rich text (BPB-LMS-FORUM-MODEL, spec 68): the client half of the one
 * allowlist pipeline. The server (lms-rich-text.helper.ts) is authoritative;
 * this file only builds documents from the composer and measures them so the
 * UI can show a size counter and refuse obviously oversized input early.
 *
 * Allowlist: doc, paragraph, text (marks bold, italic), bullet_list,
 * ordered_list, list_item, hard_break. Links are NOT enabled (no destination
 * registry exists yet, O-68-LINK-REGISTRY).
 */

export interface RichTextMark {
  type: string;
}

export interface RichTextNode {
  type: string;
  content?: RichTextNode[];
  text?: string;
  marks?: RichTextMark[];
}

/**
 * PROVISIONAL bounds copied from spec 68 (64 KiB serialized, depth 8, 200
 * nodes; an OPEN item until the release profile sets measured values). The
 * server enforces its own copy; these only drive the counter and early refusal.
 */
export const FORUM_RICH_TEXT_LIMITS = {
  maxBytes: 64 * 1024,
  maxDepth: 8,
  maxNodes: 200,
} as const;

export const FORUM_CONTAINER_TYPES = new Set([
  'doc',
  'paragraph',
  'bullet_list',
  'ordered_list',
  'list_item',
]);
export const FORUM_MARK_TYPES = new Set(['bold', 'italic']);

/** UTF-8 byte length of the serialized document (what the server bounds). */
export function forumDocBytes(doc: RichTextNode): number {
  return new TextEncoder().encode(JSON.stringify(doc)).length;
}

/** Depth and node count, measured the same way the server walks. */
export function forumDocShape(doc: RichTextNode): { depth: number; nodes: number } {
  let nodes = 0;
  let maxDepth = 0;
  const walk = (node: RichTextNode, depth: number) => {
    nodes += 1;
    maxDepth = Math.max(maxDepth, depth);
    for (const child of node.content ?? []) walk(child, depth + 1);
  };
  walk(doc, 0);
  return { depth: maxDepth, nodes };
}

export type ForumDocCheck = { ok: true } | { ok: false; reason: string };

/** Early client check; the server stays authoritative. */
export function checkForumDoc(doc: RichTextNode): ForumDocCheck {
  if (forumDocBytes(doc) > FORUM_RICH_TEXT_LIMITS.maxBytes) {
    return { ok: false, reason: 'The text is too long.' };
  }
  const shape = forumDocShape(doc);
  if (shape.depth > FORUM_RICH_TEXT_LIMITS.maxDepth) {
    return { ok: false, reason: 'The lists are nested too deeply.' };
  }
  if (shape.nodes > FORUM_RICH_TEXT_LIMITS.maxNodes) {
    return { ok: false, reason: 'The text has too many parts. Shorten it.' };
  }
  if (!(doc.content ?? []).length) return { ok: false, reason: 'Write something first.' };
  return { ok: true };
}

const INLINE = /(\*\*[^*\n]+\*\*|_[^_\n]+_)/g;

/** Inline markers: **bold** and _italic_. Everything else is literal text. */
function inlineNodes(line: string): RichTextNode[] {
  const out: RichTextNode[] = [];
  for (const part of line.split(INLINE)) {
    if (!part) continue;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      out.push({ type: 'text', text: part.slice(2, -2), marks: [{ type: 'bold' }] });
    } else if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      out.push({ type: 'text', text: part.slice(1, -1), marks: [{ type: 'italic' }] });
    } else {
      out.push({ type: 'text', text: part });
    }
  }
  return out;
}

const BULLET = /^\s*-\s+/;
const ORDERED = /^\s*\d+\.\s+/;

/**
 * Build an allowlist document from composer text. A blank line separates
 * paragraphs; a single line break is a hard break; lines starting "- " form
 * a bulleted list and lines starting "1. " a numbered list.
 */
export function textToForumDoc(text: string): RichTextNode {
  const blocks: RichTextNode[] = [];
  let paragraph: string[] = [];
  let list: { type: 'bullet_list' | 'ordered_list'; items: string[] } | null = null;
  const flushParagraph = () => {
    const content: RichTextNode[] = [];
    paragraph.forEach((line, i) => {
      if (i > 0) content.push({ type: 'hard_break' });
      content.push(...inlineNodes(line));
    });
    if (content.some((n) => n.type === 'text')) blocks.push({ type: 'paragraph', content });
    paragraph = [];
  };
  const flushList = () => {
    if (!list) return;
    const items = list.items
      .map((item) => inlineNodes(item))
      .filter((nodes) => nodes.length)
      .map((nodes) => ({ type: 'list_item', content: [{ type: 'paragraph', content: nodes }] }));
    if (items.length) blocks.push({ type: list.type, content: items });
    list = null;
  };
  for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
    const kind = BULLET.test(raw) ? 'bullet_list' : ORDERED.test(raw) ? 'ordered_list' : null;
    if (kind) {
      flushParagraph();
      if (list && list.type !== kind) flushList();
      if (!list) list = { type: kind, items: [] };
      list.items.push(raw.replace(kind === 'bullet_list' ? BULLET : ORDERED, ''));
    } else if (!raw.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(raw);
    }
  }
  flushParagraph();
  flushList();
  return { type: 'doc', content: blocks };
}

const TAG_TO_TYPE: Record<string, string> = {
  P: 'paragraph',
  UL: 'bullet_list',
  OL: 'ordered_list',
  LI: 'list_item',
};

/**
 * Fallback for a server that returns only body_html: read the inert markup
 * with DOMParser (which never runs scripts) and keep ONLY allowlisted tags and
 * text. Unknown elements are dropped with their subtree, never re-emitted.
 */
export function htmlToForumDoc(html: string): RichTextNode {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  const walk = (node: Node, marks: RichTextMark[]): RichTextNode[] => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent ?? '';
      if (!text) return [];
      return [marks.length ? { type: 'text', text, marks } : { type: 'text', text }];
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return [];
    const tag = (node as Element).tagName;
    const children = (nextMarks: RichTextMark[]) =>
      Array.from(node.childNodes).flatMap((child) => walk(child, nextMarks));
    if (tag === 'BR') return [{ type: 'hard_break' }];
    if (tag === 'STRONG') return children([...marks, { type: 'bold' }]);
    if (tag === 'EM') return children([...marks, { type: 'italic' }]);
    const type = TAG_TO_TYPE[tag];
    return type ? [{ type, content: children(marks) }] : [];
  };
  return {
    type: 'doc',
    content: Array.from(parsed.body.childNodes).flatMap((n) => walk(n, [])),
  };
}
