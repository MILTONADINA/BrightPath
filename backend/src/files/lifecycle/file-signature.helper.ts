/**
 * Magic-byte signature check for FR-009 confirmation. The declared
 * content type is never trusted: the stored bytes must open with the
 * signature of the reserved type. A type with no known signature is refused
 * (deny by default) rather than accepted on the client's word.
 */
type Signature = { offset: number; bytes: readonly number[] };

const ZIP: Signature[] = [{ offset: 0, bytes: [0x50, 0x4b, 0x03, 0x04] }];
const OLE: Signature[] = [
  { offset: 0, bytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] },
];

/** Each entry: every listed signature of one alternative must match. */
const SIGNATURES: Readonly<Record<string, readonly Signature[][]>> =
  Object.freeze({
    'application/pdf': [[{ offset: 0, bytes: [0x25, 0x50, 0x44, 0x46, 0x2d] }]],
    'image/jpeg': [[{ offset: 0, bytes: [0xff, 0xd8, 0xff] }]],
    'image/png': [
      [{ offset: 0, bytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] }],
    ],
    'image/gif': [
      [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38, 0x37, 0x61] }],
      [{ offset: 0, bytes: [0x47, 0x49, 0x46, 0x38, 0x39, 0x61] }],
    ],
    'image/webp': [
      [
        { offset: 0, bytes: [0x52, 0x49, 0x46, 0x46] },
        { offset: 8, bytes: [0x57, 0x45, 0x42, 0x50] },
      ],
    ],
    'application/msword': [OLE],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [
      ZIP,
    ],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [ZIP],
    'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      [ZIP],
  });

/** Bytes of the object head the check needs (largest offset + length). */
export const FILE_SIGNATURE_HEAD_BYTES = 16;

export function hasKnownFileSignature(contentType: string): boolean {
  return Object.prototype.hasOwnProperty.call(SIGNATURES, contentType);
}

export function matchesFileSignature(
  contentType: string,
  head: Uint8Array,
): boolean {
  if (!hasKnownFileSignature(contentType)) return false;
  return SIGNATURES[contentType].some((alternative) =>
    alternative.every(({ offset, bytes }) =>
      bytes.every((byte, index) => head[offset + index] === byte),
    ),
  );
}
