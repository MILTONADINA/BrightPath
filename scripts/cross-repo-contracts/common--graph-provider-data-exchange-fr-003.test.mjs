// Moved from backend/src/common/graph-provider-data-exchange-fr-003.spec.ts (INV-VERIFY-010): these assertions read
// repository files outside backend/, which the canonical backend receipt never
// mounts. Assertions are verbatim (TypeScript types stripped); __dirname is
// pinned to the original spec directory so every relative path resolves unchanged.
import { join as __join } from 'node:path';
import { REPO as __REPO } from './repo.mjs';
import { describe, expect, it, test } from './jest-compat.mjs';
const __dirname = __join(__REPO, "backend/src/common");
import { readFileSync } from 'fs';
import { join } from 'path';
it('the migration makes receipts append-only and links corrections to the original submission', () => {
    const sql = readFileSync(join(__dirname, '../../../supabase/migrations/20261110124404_74_provider_data_exchange.sql'), 'utf8');
    expect(sql).toMatch(/CREATE TRIGGER exchange_receipts_append_only\s+BEFORE UPDATE OR DELETE ON public\.exchange_receipts/);
    expect(sql).toMatch(/exchange_submissions_corrects_fk FOREIGN KEY \(corrects_submission_id, tenant_id, organization_id\)/);
    expect(sql).toMatch(/exchange_receipts_intent_key UNIQUE \(tenant_id, intent_id\)/);
});
