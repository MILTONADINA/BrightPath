/** Complete Edge-delivered ZIPs stay below this uncompressed byte budget. */
export const SUBMISSION_ARCHIVE_MAX_BYTES = 20 * 1024 * 1024;
export const SUBMISSION_ARCHIVE_MAX_FILES = 2_000;

export class SubmissionArchiveTooLargeError extends Error {
  constructor() {
    super("Submission archive exceeds the delivery byte limit");
    this.name = "SubmissionArchiveTooLargeError";
  }
}

/** A single path segment: never empty, absolute, or a dot traversal segment. */
export function sanitizeArchiveSegment(value: unknown): string {
  const sanitized = String(value ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]/g, "_")
    .replace(/\s+/g, "_")
    .replace(/^[. ]+|[. ]+$/g, "")
    .slice(0, 80);
  return sanitized === "" || sanitized === "." || sanitized === ".."
    ? "untitled"
    : sanitized;
}

/** Stable row identity prevents duplicate and generated-name overwrites. */
export function archiveAttachmentName(
  file: { id: string; file_name: string },
): string {
  return `${sanitizeArchiveSegment(file.id)}_${
    sanitizeArchiveSegment(file.file_name)
  }`;
}

export class ArchiveByteBudget {
  #used = 0;

  reserve(bytes: number): void {
    if (!Number.isSafeInteger(bytes) || bytes < 0) {
      throw new SubmissionArchiveTooLargeError();
    }
    this.#used += bytes;
    if (this.#used > SUBMISSION_ARCHIVE_MAX_BYTES) {
      throw new SubmissionArchiveTooLargeError();
    }
  }
}

export function assertDeclaredArchiveSize(
  files: Iterable<{ file_size: number | null }>,
): void {
  const budget = new ArchiveByteBudget();
  let count = 0;
  for (const file of files) {
    count += 1;
    if (count > SUBMISSION_ARCHIVE_MAX_FILES) {
      throw new SubmissionArchiveTooLargeError();
    }
    if (file.file_size !== null) budget.reserve(file.file_size);
  }
}
