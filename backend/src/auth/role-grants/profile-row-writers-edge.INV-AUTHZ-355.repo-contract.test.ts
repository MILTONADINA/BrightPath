// INV-VERIFY-024-CLASS: Enumerates every Edge Function source and asserts the closed list of profile-row writers among them.
// Reason: that no unlisted Edge Function writes a profile row is a fact about
// the source that no behavioural case can prove; backend jest cannot run Deno.
// Ledger BM-248; review file
// merge-receipts/verifier-own-profile-read-delta-de62d60135.json;
// supervisor ruling 2026-12-23, owner confirms before main
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const FUNCTIONS = resolve(__dirname, '../../../../supabase/functions');
const PROFILE_WRITE =
  /from\(\s*['"]profiles['"]\s*\)\s*\.\s*(insert|upsert)\b|INSERT\s+INTO\s+(public\.)?"?profiles\b/gi;

describe('INV-AUTHZ-355 every Edge Function writer of a profile row', () => {
  it('is in the closed list, the stated number of times', () => {
    const found = readdirSync(FUNCTIONS, { recursive: true, encoding: 'utf8' })
      .filter((file) => /\.ts$/.test(file) && !/test\.ts$/.test(file))
      .map((file) => [
        file,
        readFileSync(resolve(FUNCTIONS, file), 'utf8').match(PROFILE_WRITE)
          ?.length ?? 0,
      ])
      .filter(([, writes]) => writes !== 0);
    // Tenant: the caller's own, required of the caller's profile. The account is
    // the one this attempt made, so no earlier grant names it.
    expect(found).toEqual([['bulk-create-users/index.ts', 1]]);
  });
});
