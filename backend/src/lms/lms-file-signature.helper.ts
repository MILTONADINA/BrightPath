import { LMS_FILE_CATEGORIES } from './lms-assignment-policy.helper';

/**
 * FR-003 / US-65.3: magic-byte signatures for the dormant D3-FILE categories. The sniffed
 * signature, not the filename or declared type, decides the family.
 */
export type LmsFileCategory = (typeof LMS_FILE_CATEGORIES)[number];

export type LmsFileFamily =
  'pdf' | 'jpeg' | 'png' | 'gif' | 'webp' | 'ole2' | 'ooxml';

export const LMS_FILE_FAMILY_OF: Record<LmsFileCategory, LmsFileFamily> = {
  pdf: 'pdf',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
  doc: 'ole2',
  docx: 'ooxml',
  xlsx: 'ooxml',
  pptx: 'ooxml',
};

export const LMS_EXTENSION_CATEGORY: Record<string, LmsFileCategory> = {
  pdf: 'pdf',
  jpg: 'jpeg',
  jpeg: 'jpeg',
  png: 'png',
  webp: 'webp',
  gif: 'gif',
  doc: 'doc',
  docx: 'docx',
  xlsx: 'xlsx',
  pptx: 'pptx',
};

const OOXML = 'application/vnd.openxmlformats-officedocument';
export const LMS_MIME_CATEGORY: Record<string, LmsFileCategory> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpeg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'application/msword': 'doc',
  [`${OOXML}.wordprocessingml.document`]: 'docx',
  [`${OOXML}.spreadsheetml.sheet`]: 'xlsx',
  [`${OOXML}.presentationml.presentation`]: 'pptx',
};

const startsWith = (b: Uint8Array, sig: number[], at = 0) =>
  b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

/** MZ (PE/DOS), ELF, Mach-O (both endians, 32/64, fat) and a #! script. */
export function isExecutableSignature(b: Uint8Array): boolean {
  return [
    [0x4d, 0x5a],
    [0x7f, 0x45, 0x4c, 0x46],
    [0xfe, 0xed, 0xfa, 0xce],
    [0xfe, 0xed, 0xfa, 0xcf],
    [0xce, 0xfa, 0xed, 0xfe],
    [0xcf, 0xfa, 0xed, 0xfe],
    [0xca, 0xfe, 0xba, 0xbe],
    [0x23, 0x21],
  ].some((sig) => startsWith(b, sig));
}

/** The signature family sniffed from the leading bytes, or null when none is approved. */
export function sniffFileFamily(b: Uint8Array): LmsFileFamily | null {
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return 'pdf';
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'jpeg';
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    return 'png';
  if (
    startsWith(b, [0x47, 0x49, 0x46, 0x38, 0x37, 0x61]) ||
    startsWith(b, [0x47, 0x49, 0x46, 0x38, 0x39, 0x61])
  )
    return 'gif';
  if (
    startsWith(b, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)
  )
    return 'webp';
  if (startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]))
    return 'ole2';
  // A zip container; the separate scan step inspects its parts before acceptance.
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04])) return 'ooxml';
  return null;
}

/** The category both the declared extension and the declared type agree on, or null. */
export function declaredFileCategory(
  name: string,
  mime: string,
): LmsFileCategory | null {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
  const byExt = LMS_EXTENSION_CATEGORY[ext];
  const byMime = LMS_MIME_CATEGORY[mime.trim().toLowerCase()];
  return byExt && byMime && byExt === byMime ? byExt : null;
}
