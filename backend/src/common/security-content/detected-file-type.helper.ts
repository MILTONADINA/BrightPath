/**
 * Feature 79 FR-004 - detected type (magic bytes), not the client label.
 *
 * `classifyUpload` decides from the first bytes of the object:
 * - executables (PE, ELF, Mach-O, shebang scripts, wasm) are REJECTED whatever
 *   their label: a mislabeled executable is never stored, interpreted or
 *   published;
 * - script-capable markup (HTML, SVG, XML) is ACCEPTED ONLY AS the
 *   non-rendering `application/octet-stream` (Edge Cases: "neutralized to a
 *   non-rendering type and served as attachment");
 * - a label that disagrees with the detected type is REJECTED (Edge Cases:
 *   "mismatches are rejected or quarantined"; no quarantine store exists yet);
 * - content no signature recognises is REJECTED (fail-closed; whether unknown
 *   binary may be quarantined instead is an open question for feature 73);
 * - a label that agrees with the detected type keeps the detected type.
 * Quarantine and scanning (reserved -> quarantined -> scanned_usable) belong
 * to feature 73; the lifecycle vocabulary is exported so that integration and
 * the upload services share it. Pure: no I/O.
 */

export type FileLifecycleState =
  'reserved' | 'quarantined' | 'scanned_usable' | 'rejected';

export type UploadRejectReason =
  'executable_content' | 'type_mismatch' | 'unknown_type' | 'empty';
export type UploadNeutralizeReason = 'script_capable_markup';

export type UploadDisposition =
  | {
      disposition: 'accept';
      detectedMime: string;
      storedMime: string;
      neutralized?: UploadNeutralizeReason;
    }
  | { disposition: 'reject'; detectedMime: string; reason: UploadRejectReason };

const NON_RENDERING = 'application/octet-stream';

interface Signature {
  mime: string;
  test: (b: Buffer) => boolean;
}

const starts = (b: Buffer, bytes: number[], offset = 0) =>
  b.length >= offset + bytes.length &&
  bytes.every((x, i) => b[offset + i] === x);
const ascii = (b: Buffer, text: string, offset = 0) =>
  b.length >= offset + text.length &&
  b.toString('latin1', offset, offset + text.length) === text;

const EXECUTABLES: Signature[] = [
  { mime: 'application/x-msdownload', test: (b) => ascii(b, 'MZ') },
  {
    mime: 'application/x-elf',
    test: (b) => starts(b, [0x7f, 0x45, 0x4c, 0x46]),
  },
  {
    mime: 'application/x-mach-binary',
    test: (b) =>
      [
        [0xfe, 0xed, 0xfa, 0xce],
        [0xfe, 0xed, 0xfa, 0xcf],
        [0xce, 0xfa, 0xed, 0xfe],
        [0xcf, 0xfa, 0xed, 0xfe],
        [0xca, 0xfe, 0xba, 0xbe],
      ].some((s) => starts(b, s)),
  },
  { mime: 'text/x-shellscript', test: (b) => ascii(b, '#!') },
  {
    mime: 'application/wasm',
    test: (b) => starts(b, [0x00, 0x61, 0x73, 0x6d]),
  },
];

const KNOWN: Signature[] = [
  {
    mime: 'image/png',
    test: (b) => starts(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  { mime: 'image/jpeg', test: (b) => starts(b, [0xff, 0xd8, 0xff]) },
  { mime: 'image/gif', test: (b) => ascii(b, 'GIF87a') || ascii(b, 'GIF89a') },
  { mime: 'image/webp', test: (b) => ascii(b, 'RIFF') && ascii(b, 'WEBP', 8) },
  { mime: 'application/pdf', test: (b) => ascii(b, '%PDF-') },
  { mime: 'application/zip', test: (b) => starts(b, [0x50, 0x4b, 0x03, 0x04]) },
  {
    mime: 'application/x-ole-storage',
    test: (b) => starts(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  },
  { mime: 'video/mp4', test: (b) => ascii(b, 'ftyp', 4) },
  {
    mime: 'audio/mpeg',
    test: (b) =>
      ascii(b, 'ID3') ||
      starts(b, [0xff, 0xfb]) ||
      starts(b, [0xff, 0xf3]) ||
      starts(b, [0xff, 0xf2]),
  },
  { mime: 'audio/wav', test: (b) => ascii(b, 'RIFF') && ascii(b, 'WAVE', 8) },
  { mime: 'audio/ogg', test: (b) => ascii(b, 'OggS') },
  { mime: 'video/webm', test: (b) => starts(b, [0x1a, 0x45, 0xdf, 0xa3]) },
];

const MARKUP =
  /^\s*(<\?xml|<!doctype\s+html|<html|<svg|<script|<iframe|<object|<embed|<body|<head)/i;

/** Labels each detected container may legitimately carry. */
const COMPATIBLE_LABELS: Readonly<Record<string, (label: string) => boolean>> =
  {
    'application/zip': (l) =>
      l === 'application/zip' ||
      l.startsWith('application/vnd.openxmlformats-officedocument.') ||
      l.startsWith('application/vnd.oasis.opendocument.') ||
      l === 'application/x-zip-compressed',
    'application/x-ole-storage': (l) =>
      [
        'application/msword',
        'application/vnd.ms-excel',
        'application/vnd.ms-powerpoint',
      ].includes(l),
    'text/plain': (l) =>
      (l.startsWith('text/') && !/(html|xml|javascript|ecmascript)/.test(l)) ||
      l === 'application/json',
    'video/mp4': (l) =>
      l === 'video/mp4' ||
      l === 'audio/mp4' ||
      l === 'video/quicktime' ||
      l === 'audio/x-m4a',
    'audio/wav': (l) =>
      l === 'audio/wav' || l === 'audio/x-wav' || l === 'audio/wave',
  };

/**
 * C0 controls that never occur in text: NUL..BS, SO..SUB and FS..US. Tab, line
 * feed, vertical tab, form feed, carriage return and ESC are allowed.
 */
function isBinaryControlByte(byte: number): boolean {
  return (
    byte <= 0x08 ||
    (byte >= 0x0e && byte <= 0x1a) ||
    (byte >= 0x1c && byte <= 0x1f)
  );
}

function isUtf8Text(b: Buffer): boolean {
  const sample = b.subarray(0, 4096);
  if (sample.some(isBinaryControlByte)) return false;
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(
      sample.length === 4096 ? sample.subarray(0, 4092) : sample,
    );
    return true;
  } catch {
    return false;
  }
}

/** Detect the content type of an object from its leading bytes. */
export function detectContentType(bytes: Buffer): string {
  for (const s of EXECUTABLES) if (s.test(bytes)) return s.mime;
  for (const s of KNOWN) if (s.test(bytes)) return s.mime;
  const head = bytes
    .subarray(0, 1024)
    .toString('utf8')
    .replace(/^\ufeff/, '');
  if (MARKUP.test(head)) return 'text/html';
  if (bytes.length > 0 && isUtf8Text(bytes)) return 'text/plain';
  return 'application/octet-stream';
}

function labelMatches(detected: string, label: string): boolean {
  const l = (label || '').split(';')[0].trim().toLowerCase();
  const compatible = COMPATIBLE_LABELS[detected];
  if (compatible) return compatible(l);
  if (detected === 'audio/mpeg') return l === 'audio/mpeg' || l === 'audio/mp3';
  return l === detected || (detected === 'image/jpeg' && l === 'image/jpg');
}

/** Decide what happens to an upload: reject it, or the type it is stored under. */
export function classifyUpload(
  label: string | undefined,
  bytes: Buffer | undefined,
): UploadDisposition {
  if (!bytes || bytes.length === 0) {
    return {
      disposition: 'reject',
      detectedMime: NON_RENDERING,
      reason: 'empty',
    };
  }
  const detectedMime = detectContentType(bytes);
  if (EXECUTABLES.some((s) => s.mime === detectedMime)) {
    return {
      disposition: 'reject',
      detectedMime,
      reason: 'executable_content',
    };
  }
  const neutral = (neutralized: UploadNeutralizeReason): UploadDisposition => ({
    disposition: 'accept',
    detectedMime,
    storedMime: NON_RENDERING,
    neutralized,
  });
  if (detectedMime === 'text/html') return neutral('script_capable_markup');
  if (detectedMime === NON_RENDERING) {
    return { disposition: 'reject', detectedMime, reason: 'unknown_type' };
  }
  if (!labelMatches(detectedMime, label ?? '')) {
    return { disposition: 'reject', detectedMime, reason: 'type_mismatch' };
  }
  return { disposition: 'accept', detectedMime, storedMime: detectedMime };
}
