/**
 * Feature 55 GR-13: are a file object's bytes still listed? `null` means the
 * provider gave no trustworthy answer, which is never read as either of the two.
 */
import type { SupabaseService } from '../../supabase/supabase.service';
import { objectPresent } from '../files-storage-gc.helper';
import { FILE_QUARANTINE_BUCKET } from '../lifecycle/file-lifecycle-policy';

/** Inside the publication transaction's default time budget. */
export const BYTES_PROBE_TIMEOUT_MS = 2_000;

export type StoredBytesProbe = (serverPath: string) => Promise<boolean | null>;

export function storedBytesProbe(supabase?: SupabaseService): StoredBytesProbe {
  return async (serverPath) => {
    if (!supabase) return null;
    let timer: NodeJS.Timeout | undefined;
    try {
      return await Promise.race([
        objectPresent(
          supabase.getClient(),
          FILE_QUARANTINE_BUCKET,
          serverPath,
        ),
        new Promise<null>((resolve) => {
          timer = setTimeout(() => resolve(null), BYTES_PROBE_TIMEOUT_MS);
        }),
      ]);
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  };
}
