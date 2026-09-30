/**
 * INV-STORAGE-004 `sig-v1` inspection: does the stored object's leading byte
 * signature match the MIME type storage recorded for it, and is it free of
 * browser-executable markup? Pure and deterministic so every verdict is a
 * unit-testable fact. This is content-type confusion defence, not malware
 * detection (OWNER-FILE-001 reserves that policy decision).
 */

export type InspectionVerdict =
  { verdict: 'clean' } | { verdict: 'rejected'; reason: InspectionRejection };

export type InspectionRejection =
  | 'empty-object'
  | 'unsupported-type'
  | 'signature-mismatch'
  | 'script-bearing-content';

type SignatureMatcher = (bytes: Uint8Array) => boolean;

function startsWith(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  return prefix.every((value, index) => bytes[offset + index] === value);
}

const ascii = (text: string): number[] => [...text].map((c) => c.charCodeAt(0));

const isZip: SignatureMatcher = (b) => startsWith(b, [0x50, 0x4b, 0x03, 0x04]);
const isOle: SignatureMatcher = (b) =>
  startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);

/** Leading-byte signatures for every MIME type the upload allow-list admits. */
const SIGNATURES: Readonly<Record<string, SignatureMatcher>> = {
  'application/pdf': (b) => startsWith(b, ascii('%PDF-')),
  'image/jpeg': (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  'image/png': (b) =>
    startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  'image/gif': (b) =>
    startsWith(b, ascii('GIF87a')) || startsWith(b, ascii('GIF89a')),
  'image/webp': (b) =>
    startsWith(b, ascii('RIFF')) && startsWith(b, ascii('WEBP'), 8),
  'application/msword': isOle,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
    isZip,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': isZip,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation':
    isZip,
};

/** Markup a browser would execute or render as a document if served inline. */
const SCRIPT_BEARING_PREFIXES = [
  '<?xml',
  '<svg',
  '<!doctype',
  '<html',
  '<script',
  '<body',
  '<iframe',
];

function leadingText(bytes: Uint8Array): string {
  let start = 0;
  // UTF-8 BOM, then ASCII whitespace, are not content.
  if (startsWith(bytes, [0xef, 0xbb, 0xbf])) start = 3;
  while (
    start < bytes.length &&
    [0x20, 0x09, 0x0a, 0x0d].includes(bytes[start])
  )
    start++;
  const slice = bytes.subarray(start, Math.min(bytes.length, start + 32));
  return String.fromCharCode(...slice).toLowerCase();
}

export function isScriptBearing(bytes: Uint8Array): boolean {
  const text = leadingText(bytes);
  return SCRIPT_BEARING_PREFIXES.some((prefix) => text.startsWith(prefix));
}

/** Verdict for the leading bytes of one object against its stored MIME type. */
export function inspectObjectBytes(
  bytes: Uint8Array,
  storedMime: string,
): InspectionVerdict {
  if (bytes.length === 0)
    return { verdict: 'rejected', reason: 'empty-object' };
  if (isScriptBearing(bytes)) {
    return { verdict: 'rejected', reason: 'script-bearing-content' };
  }
  const matcher = SIGNATURES[storedMime.toLowerCase()];
  if (!matcher) return { verdict: 'rejected', reason: 'unsupported-type' };
  if (!matcher(bytes)) {
    return { verdict: 'rejected', reason: 'signature-mismatch' };
  }
  return { verdict: 'clean' };
}
