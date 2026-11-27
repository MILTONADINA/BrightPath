/**
 * Feature 79 FR-006 - server-side allowlisted, versioned rich-text sanitiser.
 *
 * Decision O-68-3: minimal node allowlist (paragraph, text, bold, italic,
 * ordered and bulleted lists, line break, link only to registry-approved
 * destinations); unknown nodes are DROPPED with a diff report; bounds 64 KiB,
 * depth 8, 200 nodes, enforced server-side. Decision O-79-5: DOMPurify on the
 * client render path plus this equivalent server-side allowlist.
 *
 * Input is a structured document tree (never an HTML string: the server does
 * not parse HTML, and plain text is encoded by its output context). Over-bound
 * documents are REFUSED, never truncated. Stored content records
 * `RICH_TEXT_POLICY.version`. Pure: no I/O.
 */
import {
  RedirectAllowlistEntry,
  RedirectSurface,
  matchRedirectTarget,
} from './redirect-allowlist.helper';

export const RICH_TEXT_POLICY = Object.freeze({
  version: 'f79-rich-text-1',
  allowedNodes: Object.freeze([
    'doc',
    'paragraph',
    'text',
    'ordered_list',
    'bullet_list',
    'list_item',
    'hard_break',
  ]),
  allowedMarks: Object.freeze(['bold', 'italic', 'link']),
  maxBytes: 64 * 1024,
  maxDepth: 8,
  maxNodes: 200,
});

export interface RichTextNode {
  type: string;
  text?: string;
  content?: RichTextNode[];
  marks?: { type: string; attrs?: { href?: string } }[];
}

export interface SanitizeReport {
  droppedNodes: string[];
  droppedMarks: string[];
  droppedAttributes: string[];
}

export type SanitizeResult =
  | {
      ok: true;
      policyVersion: string;
      doc: RichTextNode;
      report: SanitizeReport;
    }
  | {
      ok: false;
      policyVersion: string;
      reason: 'too_large' | 'too_deep' | 'too_many_nodes' | 'not_a_document';
    };

export interface SanitizeOptions {
  linkSurface: RedirectSurface;
  /** Registry-approved link destinations (exact origin + path). */
  linkDestinations: readonly RedirectAllowlistEntry[];
}

// eslint-disable-next-line no-control-regex
const TEXT_CONTROLS =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g;

function measure(
  node: unknown,
  depth: number,
  acc: { nodes: number; depth: number },
): void {
  if (!node || typeof node !== 'object') return;
  acc.nodes += 1;
  acc.depth = Math.max(acc.depth, depth);
  const content = (node as RichTextNode).content;
  if (Array.isArray(content)) {
    for (const child of content) {
      measure(child, depth + 1, acc);
      if (
        acc.nodes > RICH_TEXT_POLICY.maxNodes ||
        acc.depth > RICH_TEXT_POLICY.maxDepth
      )
        return;
    }
  }
}

function cleanMarks(
  marks: RichTextNode['marks'],
  opts: SanitizeOptions,
  report: SanitizeReport,
): RichTextNode['marks'] {
  const out: NonNullable<RichTextNode['marks']> = [];
  for (const mark of Array.isArray(marks) ? marks : []) {
    const type = typeof mark?.type === 'string' ? mark.type : '?';
    if (!RICH_TEXT_POLICY.allowedMarks.includes(type)) {
      report.droppedMarks.push(type);
      continue;
    }
    if (type !== 'link') {
      out.push({ type });
      continue;
    }
    const href = mark.attrs?.href;
    const decision =
      typeof href === 'string'
        ? matchRedirectTarget(href, opts.linkSurface, opts.linkDestinations)
        : null;
    if (decision?.allowed) out.push({ type, attrs: { href: decision.url } });
    else report.droppedAttributes.push('link.href');
  }
  return out.length > 0 ? out : undefined;
}

function cleanNode(
  node: unknown,
  opts: SanitizeOptions,
  report: SanitizeReport,
): RichTextNode | null {
  if (!node || typeof node !== 'object') return null;
  const n = node as RichTextNode;
  const type = typeof n.type === 'string' ? n.type : '?';
  if (!RICH_TEXT_POLICY.allowedNodes.includes(type)) {
    report.droppedNodes.push(type);
    return null;
  }
  if (type === 'text') {
    const text =
      typeof n.text === 'string' ? n.text.replace(TEXT_CONTROLS, '') : '';
    const marks = cleanMarks(n.marks, opts, report);
    return marks ? { type, text, marks } : { type, text };
  }
  if (type === 'hard_break') return { type };
  const content = (Array.isArray(n.content) ? n.content : [])
    .map((c) => cleanNode(c, opts, report))
    .filter((c): c is RichTextNode => c !== null);
  return { type, content };
}

/** Sanitise one rich-text document under the versioned allowlist policy. */
export function sanitizeRichText(
  input: unknown,
  opts: SanitizeOptions,
): SanitizeResult {
  const policyVersion = RICH_TEXT_POLICY.version;
  if (
    !input ||
    typeof input !== 'object' ||
    (input as RichTextNode).type !== 'doc'
  ) {
    return { ok: false, policyVersion, reason: 'not_a_document' };
  }
  let serialized: string;
  try {
    serialized = JSON.stringify(input);
  } catch {
    return { ok: false, policyVersion, reason: 'not_a_document' };
  }
  if (Buffer.byteLength(serialized, 'utf8') > RICH_TEXT_POLICY.maxBytes) {
    return { ok: false, policyVersion, reason: 'too_large' };
  }
  const acc = { nodes: 0, depth: 0 };
  measure(input, 1, acc);
  if (acc.depth > RICH_TEXT_POLICY.maxDepth) {
    return { ok: false, policyVersion, reason: 'too_deep' };
  }
  if (acc.nodes > RICH_TEXT_POLICY.maxNodes) {
    return { ok: false, policyVersion, reason: 'too_many_nodes' };
  }
  const report: SanitizeReport = {
    droppedNodes: [],
    droppedMarks: [],
    droppedAttributes: [],
  };
  const doc = cleanNode(input, opts, report) as RichTextNode;
  return { ok: true, policyVersion, doc, report };
}
