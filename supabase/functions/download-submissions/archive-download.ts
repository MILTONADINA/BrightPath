export class SubmissionArchiveDownloadError extends Error {
  constructor(fileId: string, cause?: unknown) {
    super(`Submission archive attachment ${fileId} could not be downloaded`, {
      cause,
    });
    this.name = "SubmissionArchiveDownloadError";
  }
}

/** A successful archive must contain every attachment declared by the DB. */
export function requireSubmissionArchiveFile<T>(
  result: { data?: T | null; error?: unknown },
  fileId: string,
): T {
  if (result.error || result.data === null || result.data === undefined) {
    throw new SubmissionArchiveDownloadError(fileId, result.error);
  }
  return result.data;
}
