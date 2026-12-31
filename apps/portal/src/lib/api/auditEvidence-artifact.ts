/**
 * Feature 78 FR-005: the NDJSON artifact is complete only when its last line is
 * the `end` line. The server ends a download it had to stop with a `stopped`
 * line, and a broken connection leaves no trailer at all.
 */

/** Far longer than a trailer line, so only the tail is read. */
const TRAILER_BYTES = 4096;

export class AuditIncompleteDownloadError extends Error {
  constructor() {
    super('Audit export download is incomplete');
    this.name = 'AuditIncompleteDownloadError';
  }
}

function isEndLine(line: string): boolean {
  try {
    const parsed: unknown = JSON.parse(line);
    return typeof parsed === 'object' && parsed !== null && 'type' in parsed && parsed.type === 'end';
  } catch {
    return false;
  }
}

function readText(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new AuditIncompleteDownloadError());
    reader.readAsText(blob);
  });
}

export async function assertCompleteAuditArtifact(artifact: Blob): Promise<void> {
  const tail = await readText(artifact.slice(-TRAILER_BYTES));
  // Every line the server writes ends with a newline; without it the last one was cut.
  const lines = tail.split('\n');
  if (lines.pop() !== '' || !isEndLine(lines.pop() ?? '')) {
    throw new AuditIncompleteDownloadError();
  }
}
