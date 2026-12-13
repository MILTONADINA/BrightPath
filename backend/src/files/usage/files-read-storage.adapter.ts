import { Injectable } from '@nestjs/common';
import { SupabaseService } from '../../supabase/supabase.service';
import { FILE_QUARANTINE_BUCKET } from '../lifecycle/file-lifecycle-policy';
import { signedReadLifetime } from '../../storage/signed-url-lifetime.helper';

/**
 * Provider boundary for private-object reads (FR-010). The service depends on
 * this interface only, so a sandbox adapter can replace the provider in tests
 * and no provider call is made anywhere else on the read path.
 */
export interface FileReadStorage {
  /** Short-lived download capability for one exact server path, or null. */
  sign(serverPath: string, ttlSeconds: number): Promise<string | null>;
  /**
   * Read exactly `[start, endInclusive]` of one object. Throws on any provider
   * failure or short read: a partial chunk is never served as complete.
   */
  readRange(
    serverPath: string,
    start: number,
    endInclusive: number,
  ): Promise<Buffer>;
}

export const FILES_READ_STORAGE = Symbol('FILES_READ_STORAGE');

/** Provider fetch timeout for one proxied chunk. */
export const PROXY_FETCH_TIMEOUT_MS = 10_000;

/** TTL of the internal capability used only to fetch one proxied chunk. */
const PROXY_INTERNAL_SIGN_TTL_SECONDS = 30;

/**
 * Supabase Storage implementation. Objects live in the private quarantine
 * bucket g3 writes server-assigned keys into (write-once, `upsert: false`);
 * promotion to a separate immutable address is not specified yet (open
 * question), so reads come from that bucket. supabase-js resolves `{ error }` and never
 * throws, so every result is checked explicitly.
 */
@Injectable()
export class SupabaseFileReadStorage implements FileReadStorage {
  constructor(private readonly supabase: SupabaseService) {}

  async sign(serverPath: string, ttlSeconds: number): Promise<string | null> {
    const { data, error } = await this.supabase
      .getClient()
      .storage.from(FILE_QUARANTINE_BUCKET)
      // `download: true` forces an attachment disposition: hostile names or
      // executable content are never rendered inline (BP-BLUEPRINT-0404-R01).
      .createSignedUrl(serverPath, signedReadLifetime(ttlSeconds), {
        download: true,
      });
    if (error || !data?.signedUrl) return null;
    return data.signedUrl;
  }

  async readRange(
    serverPath: string,
    start: number,
    endInclusive: number,
  ): Promise<Buffer> {
    const url = await this.sign(serverPath, PROXY_INTERNAL_SIGN_TTL_SECONDS);
    if (!url) throw new Error('provider refused to sign the chunk read');
    const response = await fetch(url, {
      headers: { Range: `bytes=${start}-${endInclusive}` },
      signal: AbortSignal.timeout(PROXY_FETCH_TIMEOUT_MS),
    });
    const expected = endInclusive - start + 1;
    // 206 is the provider's range answer; a 200 is acceptable only when the
    // requested range is the whole object starting at 0 and lengths match.
    if (response.status !== 206 && !(response.status === 200 && start === 0)) {
      throw new Error(`provider range read failed: HTTP ${response.status}`);
    }
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length !== expected) {
      throw new Error(
        `provider returned ${body.length} bytes for a ${expected}-byte chunk`,
      );
    }
    return body;
  }
}
