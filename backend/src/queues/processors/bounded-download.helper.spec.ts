import { InternalServerErrorException } from '@nestjs/common';
import {
  MAX_IMPORT_FILE_BYTES,
  readBoundedText,
} from './bounded-download.helper';

/** Build a Response-shaped stub whose body yields the given chunks. */
const makeResponse = (
  chunks: Uint8Array[],
  contentLength?: string | null,
  onCancel?: () => void,
) => {
  let i = 0;
  return {
    headers: { get: () => contentLength ?? null },
    body: {
      getReader: () => ({
        read: () =>
          Promise.resolve(
            i < chunks.length
              ? { done: false, value: chunks[i++] }
              : { done: true, value: undefined },
          ),
        cancel: () => {
          onCancel?.();
          return Promise.resolve();
        },
      }),
    },
  };
};

const bytes = (n: number) => new Uint8Array(n).fill(0x61); // 'a'

describe('readBoundedText', () => {
  it('returns the full body when it is within the cap', async () => {
    const enc = new TextEncoder().encode('name,age\nAmina,7\n');
    const res = makeResponse([enc], String(enc.byteLength));
    await expect(readBoundedText(res)).resolves.toBe('name,age\nAmina,7\n');
  });

  it('reassembles a body split across multiple chunks', async () => {
    const res = makeResponse([
      new TextEncoder().encode('name,'),
      new TextEncoder().encode('age\n'),
      new TextEncoder().encode('Amina,7'),
    ]);
    await expect(readBoundedText(res)).resolves.toBe('name,age\nAmina,7');
  });

  // Cheap rejection: refuse before pulling a single byte.
  it('rejects on a Content-Length over the cap without reading the body', async () => {
    let read = false;
    const res = {
      headers: { get: () => String(MAX_IMPORT_FILE_BYTES + 1) },
      body: {
        getReader: () => {
          read = true;
          return {
            read: () => Promise.resolve({ done: true }),
            cancel: () => Promise.resolve(),
          };
        },
      },
    };
    await expect(readBoundedText(res)).rejects.toThrow(
      InternalServerErrorException,
    );
    expect(read).toBe(false);
  });

  // Content-Length is advisory — absent on chunked transfers and trivially
  // falsifiable. The streaming bound is what actually holds.
  it('still caps when Content-Length is ABSENT', async () => {
    const res = makeResponse([bytes(600), bytes(600)], null);
    await expect(readBoundedText(res, 1000)).rejects.toThrow(
      /exceeds the 1000-byte limit/,
    );
  });

  it('still caps when Content-Length LIES about the size', async () => {
    const res = makeResponse([bytes(5000)], '10');
    await expect(readBoundedText(res, 1000)).rejects.toThrow(
      /exceeds the 1000-byte limit/,
    );
  });

  // Finishing the download and then complaining would defeat the purpose: the
  // file would already be resident in memory.
  it('cancels the stream instead of draining it', async () => {
    let cancelled = false;
    const res = makeResponse(
      [bytes(600), bytes(600), bytes(600)],
      null,
      () => {
        cancelled = true;
      },
    );
    await expect(readBoundedText(res, 1000)).rejects.toThrow();
    expect(cancelled).toBe(true);
  });

  it('accepts a body exactly at the cap (boundary is inclusive)', async () => {
    const res = makeResponse([bytes(1000)], null);
    await expect(readBoundedText(res, 1000)).resolves.toHaveLength(1000);
  });

  // Returning "" would make the import loop see a zero-row file, complete, and
  // report SUCCESS — telling the admin the import worked while nothing was
  // imported. An unreadable body is a download failure.
  it('throws (does not return empty) for a response with no readable body', async () => {
    const res = { headers: { get: () => null }, body: null };
    await expect(readBoundedText(res)).rejects.toThrow(
      InternalServerErrorException,
    );
  });

  it('caps at 16 MiB by default', () => {
    expect(MAX_IMPORT_FILE_BYTES).toBe(16 * 1024 * 1024);
  });
});
