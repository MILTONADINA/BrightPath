import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { escapeHtml } from '../common/escape-html';

/**
 * The one safe rich-text pipeline for forum topics and replies (O-68-3):
 * parse -> validate -> render. Allowlist: doc, paragraph, text (marks bold,
 * italic), bullet_list, ordered_list, list_item, hard_break. Links are NOT in
 * the enabled set: O-68-3 admits links only to registry-approved destinations
 * and no such registry exists yet (open question O-68-LINK-REGISTRY), so a
 * link node or mark is refused. Bounds: 64 KiB serialized, depth 8, 200 nodes.
 * Strict on input: an unknown node, mark or attribute is refused, never kept.
 */
export const RICH_TEXT_MAX_BYTES = 64 * 1024;
export const RICH_TEXT_MAX_DEPTH = 8;
export const RICH_TEXT_MAX_NODES = 200;

const CONTAINERS = new Set([
  'doc',
  'paragraph',
  'bullet_list',
  'ordered_list',
  'list_item',
]);
const LEAVES = new Set(['text', 'hard_break']);
const MARKS = new Set(['bold', 'italic']);
const NODE_KEYS = new Set(['type', 'content', 'text', 'marks']);

export interface RichTextNode {
  type: string;
  content?: RichTextNode[];
  text?: string;
  marks?: { type: string }[];
}

function refuse(reason: string): never {
  throw new DomainException(ErrorCode.RICH_TEXT_INVALID, reason);
}

/** Byte bound checked before any structural walk (cheap rejection first). */
export function assertRichTextSize(doc: unknown): string {
  let serialized: string;
  try {
    serialized = JSON.stringify(doc);
  } catch {
    return refuse('Document is not serializable');
  }
  if (
    !serialized ||
    Buffer.byteLength(serialized, 'utf8') > RICH_TEXT_MAX_BYTES
  ) {
    return refuse('Document exceeds the size bound');
  }
  return serialized;
}

/** Validate against the allowlist and bounds; returns a canonical copy. */
export function parseRichText(input: unknown): RichTextNode {
  assertRichTextSize(input);
  let count = 0;
  const walk = (raw: unknown, depth: number): RichTextNode => {
    if (depth > RICH_TEXT_MAX_DEPTH) refuse('Document nests too deeply');
    if (++count > RICH_TEXT_MAX_NODES) refuse('Document has too many nodes');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
      refuse('Invalid node');
    const node = raw as Record<string, unknown>;
    if (Object.keys(node).some((k) => !NODE_KEYS.has(k)))
      refuse('Unknown attribute');
    const type = node.type;
    if (typeof type !== 'string') refuse('Node type missing');
    if (type === 'text') {
      if (typeof node.text !== 'string' || node.text.length === 0)
        refuse('Empty text');
      if (node.content !== undefined) refuse('Text cannot contain nodes');
      const marks = node.marks === undefined ? [] : node.marks;
      if (!Array.isArray(marks)) refuse('Invalid marks');
      const clean = marks.map((m) => {
        const mark = m as Record<string, unknown>;
        if (!mark || Object.keys(mark).some((k) => k !== 'type'))
          refuse('Invalid mark');
        if (typeof mark.type !== 'string' || !MARKS.has(mark.type))
          refuse('Mark not allowed');
        return { type: mark.type as string };
      });
      return clean.length
        ? { type, text: node.text, marks: clean }
        : { type, text: node.text };
    }
    if (node.text !== undefined || node.marks !== undefined)
      refuse('Unexpected text');
    if (LEAVES.has(type)) {
      if (node.content !== undefined) refuse('Leaf cannot contain nodes');
      return { type };
    }
    if (!CONTAINERS.has(type)) refuse('Node type not allowed');
    if (type === 'doc' && depth !== 0) refuse('Nested document');
    const content = node.content === undefined ? [] : node.content;
    if (!Array.isArray(content)) refuse('Invalid content');
    return { type, content: content.map((c) => walk(c, depth + 1)) };
  };
  const root = walk(input, 0);
  if (root.type !== 'doc') refuse('Root must be a document');
  if (!plainText(root).trim()) refuse('Document is empty');
  return root;
}

/** Plain text of a document (search/preview); never markup. */
export function plainText(node: RichTextNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hard_break') return '\n';
  return (node.content ?? [])
    .map(plainText)
    .join(node.type === 'doc' ? '\n' : '');
}

const TAG: Record<string, string> = {
  paragraph: 'p',
  bullet_list: 'ul',
  ordered_list: 'ol',
  list_item: 'li',
};

/**
 * Render a validated document to inert HTML: only fixed tags, no attributes,
 * every text escaped. Re-validates first so stored data can never bypass it.
 */
export function renderRichText(doc: unknown): string {
  const render = (node: RichTextNode): string => {
    if (node.type === 'text') {
      let out = escapeHtml(node.text ?? '');
      for (const mark of node.marks ?? []) {
        out =
          mark.type === 'bold' ? `<strong>${out}</strong>` : `<em>${out}</em>`;
      }
      return out;
    }
    if (node.type === 'hard_break') return '<br>';
    const inner = (node.content ?? []).map(render).join('');
    const tag = TAG[node.type];
    return tag ? `<${tag}>${inner}</${tag}>` : inner;
  };
  return render(parseRichText(doc));
}
