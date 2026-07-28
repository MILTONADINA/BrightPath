import { InternalServerErrorException } from '@nestjs/common';

/**
 * Hard ceiling on an imported file, in bytes.
 *
 * A CSV row for the widest supported entity is a few hundred bytes, so 16 MiB
 * comfortably exceeds any legitimate roster while staying far below the memory
 * a worker can lose without dying. The point is not to be generous — it is that
 * SOME finite number must exist.
 */
export const MAX_IMPORT_FILE_BYTES = 16 * 1024 * 1024;

/**
 * Read a fetch Response body into a string, refusing anything over the cap.
 *
 * `await response.text()` buffers the entire remote file into memory with no
 * bound. The import queue runs in the same process as every other job, so one
 * oversized (or hostile, or simply wrong) URL does not fail just its own
 * import — it OOM-kills the worker and takes every other queued job down with
 * it, and the crash gives no indication which job was responsible.
 *
 * Two checks, because either alone is insufficient:
 *  - Content-Length is advisory. It lets us reject a huge file before reading a
 *    single byte, but it can be absent (chunked transfer) or simply wrong.
 *  - So the stream is also read incrementally and aborted the moment the
 *    accumulated size crosses the cap. That bound holds even when the header
 *    lied or was missing.
 */
export async function readBoundedText(
  response: { headers: { get(name: string): string | null }; body: unknown },
  maxBytes: number = MAX_IMPORT_FILE_BYTES,
): Promise<string> {
  const declared = Number(response.headers.get('content-length') ?? NaN);
  if (Number.isFinite(declared) && declared > maxBytes) {
    throw new InternalServerErrorException(
      `Import file is ${declared} bytes, over the ${maxBytes}-byte limit`,
    );
  }

  const body = response.body as {
    getReader?: () => {
      read(): Promise<{ done: boolean; value?: Uint8Array }>;
      cancel(): Promise<void>;
    };
  } | null;

  // Fail CLOSED on a response with no readable body. Returning "" here would
  // be worse than an error: the import loop treats empty content as a
  // zero-row file, completes, and reports SUCCESS — the admin is told the
  // import worked while nothing was imported. An unreadable body is a
  // download failure and must be surfaced as one.
  if (!body?.getReader) {
    throw new InternalServerErrorException(
      'Import file download returned no readable body',
    );
  }

  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    total += value.byteLength;
    if (total > maxBytes) {
      // Stop pulling bytes immediately rather than finishing the download and
      // then complaining — the whole point is not to hold the file in memory.
      await reader.cancel();
      throw new InternalServerErrorException(
        `Import file exceeds the ${maxBytes}-byte limit`,
      );
    }
    chunks.push(value);
  }

  const joined = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    joined.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(joined);
}
