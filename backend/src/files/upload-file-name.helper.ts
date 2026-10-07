/**
 * INV-STORAGE-007 — a client file name is display metadata, never a storage or
 * transport token.
 *
 * The reservation accepts any name a real file carries (any script, spaces,
 * ordinary punctuation). The server chooses the storage key itself; the only
 * client-derived part of that key is an extension, and only when it is 1–16
 * ASCII letters or digits. The persisted display name keeps what the user
 * sees, minus characters that can hide or reorder it. A download disposition
 * is derived separately because the storage client cannot transport most
 * characters intact (see downloadDispositionName).
 */

/** Longest display name kept (matches RequestUploadUrlDto's MaxLength). */
export const UPLOAD_FILE_NAME_MAX_LENGTH = 255;

/**
 * What no real file name carries: C0/C1 control characters and DEL, and the
 * path separators an OS never puts inside a single name. Everything else is
 * admissible — rejecting a script or punctuation would refuse real files.
 */
export const UPLOAD_FILE_NAME_PATTERN = /^[^\p{Cc}/\\]+$/u;

/** Used when nothing readable is left of a client name. */
const FALLBACK_BASE_NAME = 'file';

const CONTROL_CHARACTERS = /\p{Cc}/gu;

/**
 * Invisible formatting characters that can reorder or hide what a name shows
 * (bidirectional embeddings, overrides, isolates and marks, the Arabic letter
 * mark, zero-width space, word joiner, byte-order mark). Zero-width joiner and
 * non-joiner are kept: several scripts need them to spell words.
 */
const INVISIBLE_FORMATTING =
  /[\u061C\u200B\u200E\u200F\u202A-\u202E\u2060\u2066-\u2069\uFEFF]/gu;

const WHITESPACE_RUN = /\s+/gu;
/** Something a person can read or recognize: a letter, digit or symbol. */
const READABLE = /[\p{L}\p{N}\p{S}]/u;
const ASCII_READABLE = /[A-Za-z0-9]/;
const STORAGE_EXTENSION = /^[A-Za-z0-9]{1,16}$/;

/** The 1–16 ASCII-alphanumeric extension of a name, case kept, or ''. */
function alphanumericExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  if (dot === -1) return '';
  const extension = name.slice(dot + 1);
  return STORAGE_EXTENSION.test(extension) ? extension : '';
}

function withoutExtension(name: string, extension: string): string {
  return extension ? name.slice(0, name.length - extension.length - 1) : name;
}

/** Cut a name to `max` code points, keeping a valid extension intact. */
function boundName(name: string, max: number): string {
  const chars = Array.from(name);
  if (chars.length <= max) return name;
  const extension = alphanumericExtension(name);
  const suffix = extension ? `.${extension}` : '';
  const base = Array.from(withoutExtension(name, extension));
  const kept = base
    .slice(0, max - suffix.length)
    .join('')
    .trimEnd();
  return `${kept}${suffix}`;
}

/**
 * The extension that may appear in a server-chosen storage key, lowercased,
 * or '' when the client name has none or one that is not 1–16 ASCII letters
 * or digits. Nothing else from the client name may enter the key.
 */
export function storageExtension(fileName: string): string {
  return alphanumericExtension(fileName).toLowerCase();
}

/**
 * Normalize a client file name into the display name that is persisted: NFC,
 * control and invisible formatting characters removed, whitespace runs
 * collapsed to one space, trimmed and bounded. When nothing readable is left
 * before the extension, the name is `file` (keeping a valid extension).
 */
export function normalizeUploadDisplayName(raw: string): string {
  const cleaned = raw
    .normalize('NFC')
    .replace(CONTROL_CHARACTERS, '')
    .replace(INVISIBLE_FORMATTING, '')
    .replace(WHITESPACE_RUN, ' ')
    .trim();
  const extension = alphanumericExtension(cleaned);
  if (!READABLE.test(withoutExtension(cleaned, extension))) {
    return extension
      ? `${FALLBACK_BASE_NAME}.${extension}`
      : FALLBACK_BASE_NAME;
  }
  return boundName(cleaned, UPLOAD_FILE_NAME_MAX_LENGTH);
}

/**
 * The only characters storage-js (2.111.0) carries intact in a signed URL's
 * `download` parameter: it serializes the value with URLSearchParams and then
 * runs encodeURI over the whole URL, so every character URLSearchParams
 * percent-encodes reaches the provider double-encoded (`Essay (1).pdf` would
 * be saved as `Essay %281%29.pdf`). A space survives as `+`.
 */
const DISPOSITION_UNSAFE_RUN = /[^A-Za-z0-9 ._-]+/g;
const COMBINING_MARKS = /\p{M}/gu;
const DISPOSITION_MAX_LENGTH = 200;

/**
 * A download name built only from characters that reach the provider intact:
 * accents are folded (`Résumé` → `Resume`) and any other run of unsafe
 * characters becomes one `_`. When no ASCII letter or digit is left before
 * the extension (a name written entirely in another script), the name is
 * `file` plus a valid extension, or undefined so the provider uses the
 * object's own name. The persisted display name is never altered by this.
 */
export function downloadDispositionName(
  displayName: string | null | undefined,
): string | undefined {
  if (typeof displayName !== 'string') return undefined;
  const folded = displayName
    .normalize('NFKD')
    .replace(COMBINING_MARKS, '')
    .replace(DISPOSITION_UNSAFE_RUN, '_')
    .replace(/ +/g, ' ')
    .trim();
  const extension = alphanumericExtension(folded);
  if (!ASCII_READABLE.test(withoutExtension(folded, extension))) {
    return extension ? `${FALLBACK_BASE_NAME}.${extension}` : undefined;
  }
  return boundName(folded, DISPOSITION_MAX_LENGTH);
}
