/**
 * Picker-side mirror of the backend upload allow-list for the `assignment`
 * category (backend/src/files/dto/upload-url.dto.ts: ALLOWED_MIME_TYPES and
 * FILE_SIZE_LIMITS). It exists only so a file picker never offers a file the
 * backend will refuse after the student has already submitted; the backend
 * stays authoritative. uploadPolicy.test.ts fails when this copy drifts.
 *
 * The format list itself is a pending OWNER-FILE-001 decision; widen it in
 * the backend first, never here alone.
 */
export const ASSIGNMENT_UPLOAD_ACCEPT: Readonly<Record<string, readonly string[]>> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
  'image/gif': ['.gif'],
  'application/msword': ['.doc'],
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': ['.docx'],
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': ['.pptx'],
};

/** The backend's per-file ceiling for the `assignment` category. */
export const ASSIGNMENT_UPLOAD_MAX_BYTES = 50 * 1024 * 1024;

const MIME_BY_EXTENSION: ReadonlyMap<string, string> = new Map(
  Object.entries(ASSIGNMENT_UPLOAD_ACCEPT).flatMap(([mime, extensions]) =>
    extensions.map((extension) => [extension, mime] as const),
  ),
);

/**
 * react-dropzone `accept` for an assignment: the teacher's allowed extensions
 * that the backend also admits, or the backend's whole list when the
 * assignment names none it admits (an empty `accept` would admit everything).
 */
export function assignmentDropzoneAccept(
  allowedExtensions?: readonly string[] | null,
): Record<string, string[]> {
  const accept: Record<string, string[]> = {};
  for (const raw of allowedExtensions ?? []) {
    const extension = `.${String(raw).trim().replace(/^\.+/, '').toLowerCase()}`;
    const mime = MIME_BY_EXTENSION.get(extension);
    if (!mime) continue;
    const listed = (accept[mime] ??= []);
    if (!listed.includes(extension)) listed.push(extension);
  }
  if (Object.keys(accept).length > 0) return accept;
  return Object.fromEntries(
    Object.entries(ASSIGNMENT_UPLOAD_ACCEPT).map(([mime, extensions]) => [mime, [...extensions]]),
  );
}
