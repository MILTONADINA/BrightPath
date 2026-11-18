// Moved from backend/src/auth/web-credentials/fr-008-unsafe-cookie-request-policy.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/auth/web-credentials");
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
it('the SQL contract consumes once, checks expiry and the principal epoch', () => {
    const sql = readFileSync(join(__dirname, '..', '..', '..', '..', 'supabase', 'migrations', '20260906020000_durable_bff_sessions.sql'), 'utf8');
    const create = sql.slice(sql.indexOf('CREATE FUNCTION public.bff_create_session'), sql.indexOf('CREATE FUNCTION public.bff_read_session'));
    expect(create).toMatch(/consumed_at IS NULL/);
    expect(create).toMatch(/expires_at > clock_timestamp\(\)/);
    expect(create).toMatch(/epoch = current_epoch/);
    expect(create).toMatch(/SET consumed_at = clock_timestamp\(\)/);
});
