// Moved from backend/src/auth/web-credentials/fr-012-refresh-cas-terminal-fence.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/auth/web-credentials");
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
const MIGRATIONS = join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations');
it('no migration returns a REFRESHING row to ACTIVE except exact-attempt finalize', () => {
    const entries = readdirSync(MIGRATIONS);
    // INV-VERIFY-002: an empty or renamed migrations tree must fail here, not
    // pass the "no unsafe reactivation" assertion over zero files.
    if (entries.length === 0) throw new Error(`scanned only 0 migrations in ${MIGRATIONS}`);
    const files = entries.filter((f) => f.endsWith('.sql'));
    const reactivations = [];
    for (const file of files) {
        const sql = readFileSync(join(MIGRATIONS, file), 'utf8');
        if (!sql.includes('bff_sessions'))
            continue;
        const re = /UPDATE public\.bff_sessions SET state = 'ACTIVE'[\s\S]*?;/g;
        for (const match of sql.match(re) ?? [])
            reactivations.push(match);
    }
    expect(reactivations).toHaveLength(1);
    expect(reactivations[0]).toMatch(/refresh_attempt = p_attempt/);
    expect(reactivations[0]).toMatch(/generation = p_generation/);
    expect(reactivations[0]).toMatch(/refresh_deadline > clock_timestamp\(\)/);
    const durable = readFileSync(join(MIGRATIONS, '20260906020000_durable_bff_sessions.sql'), 'utf8');
    const claim = durable.slice(durable.indexOf('CREATE FUNCTION public.bff_claim_refresh'), durable.indexOf('CREATE FUNCTION public.bff_finish_refresh'));
    expect(claim).toMatch(/state = 'ACTIVE'/);
    expect(claim).not.toMatch(/state = 'REFRESHING' AND refresh_deadline/);
});
