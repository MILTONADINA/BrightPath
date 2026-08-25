/**
 * Bulk import — what the PORTAL owns.
 *
 * WHAT USED TO BE IN THIS FILE, AND WHY IT IS GONE (INV-VERIFY-023)
 *
 * Every one of the ~15 tests here read back an answer produced three lines
 * above it. `beforeEach` installed a `supabase.functions.invoke` implementation
 * that re-implemented both edge functions — required-field checks, an email
 * rule (`!r.email.includes('@')`), a phone rule (`r.phone.length < 10`), in-file
 * duplicate detection, an `idempotencyCache`, `failed` counts and an
 * `auditLogId` — and the assertions then described that implementation:
 *
 *   - "Validation (Dry-Run)" (5 tests) asserted `data.errors[0].field`,
 *     `data.duplicates` and `data.warnings` against the mock's own branches.
 *     The deployed function (supabase/functions/bulk-import-validate/index.ts)
 *     returns exactly { valid, totalRows, validRows, invalidRows, errors,
 *     warnings } — it has never returned `duplicates` at all, so three of those
 *     assertions were about a field that does not exist.
 *   - "Idempotency" (2 tests) asserted that the same key returns the same
 *     result — from a `Map` declared at the top of this file.
 *   - "Concurrency Control" (3 tests) asserted an exclusive-lock guarantee
 *     against `supabase.rpc('acquire_import_lock')`. That Postgres function
 *     exists in NO migration, no applied DDL and no product source; the only
 *     implementation of import serialisation in the whole repository was the
 *     `let lockAcquired = false` closure in this file. The suite certified a
 *     safety property that was implemented nowhere.
 *   - "Chunked Processing" asserted `data.totalRows === 1000` — the mock echoing
 *     `rows.length`; the comment "verify chunking happened" verified nothing.
 *   - "Audit Trail" asserted a row from `import_audit_log`, a table that exists
 *     in no migration (the edge function writes `import_logs`), served by a
 *     branch in the global test setup.
 *
 * Deleting both edge functions outright would have left every one of them green.
 *
 * WHERE THOSE PROPERTIES ARE ACTUALLY ENFORCED
 *
 *   - Row validation and the request envelope: supabase/functions/
 *     bulk-import-validate/index.ts, with Deno coverage in
 *     _shared/import-contract_test.ts, import-date_test.ts, import-bounds_test.ts.
 *   - Replay protection: _shared/import-idempotency.ts reserves the key in
 *     public.idempotency_keys and answers a repeat with the stored response, or
 *     409s an in-flight claim (_shared/import-idempotency_test.ts,
 *     bulk-import-execute/index_test.ts).
 *   - Serialisation: there is NO entity-level import lock. Concurrency control is
 *     per idempotency key only, so two imports of the same file under DIFFERENT
 *     keys are not serialised. The portal's own lock helpers fail closed instead
 *     of pretending otherwise — asserted below, because that is portal code.
 *   - The wizard (mapping, dry-run gating, errors-only CSV): covered against the
 *     real hook in src/tests/components/import/useImportWizard.test.tsx and
 *     src/tests/import/buildErrorsCSV.test.ts.
 *
 * WHAT A PORTAL UNIT TEST CAN HONESTLY PROVE — and what is below
 *
 * Two things, both portal code: the envelope the portal puts on the wire is the
 * one the deployed function normalises (asserted against the function's own
 * `normalizeImportEnvelope`, imported from supabase/functions/_shared), and the
 * portal fails closed on both an edge-function error and an import lock it
 * cannot obtain.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

const invoke = vi.fn();

vi.mock('@/lib/auth/supabase-client', () => ({
  supabase: {
    functions: { invoke: (...args: unknown[]) => invoke(...args) },
    auth: { getUser: vi.fn() },
    from: vi.fn(),
    rpc: vi.fn(),
  },
}));

import {
  bulkImportValidate,
  bulkImportExecute,
} from '@/lib/services/edgeFunctionService';
import { acquireImportLock, releaseImportLock } from '@/lib/api/imports';
// The deployed function's OWN normaliser, not a copy of it.
import { normalizeImportEnvelope } from '../../../../../supabase/functions/_shared/import-contract';

const ROWS = [
  { full_name: 'Amina Yusuf', admission_number: 'STU001', email: 'amina@example.com' },
  { full_name: 'Kofi Mensah', admission_number: 'STU002', email: 'kofi@example.com' },
];

describe('bulk import — portal → edge function request contract', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    invoke.mockResolvedValue({ data: { valid: true, totalRows: 2, validRows: 2, invalidRows: 0, errors: [], warnings: [] }, error: null });
  });

  it('sends a dry-run envelope the deployed validator understands', async () => {
    await bulkImportValidate({ entityType: 'students', rows: ROWS, isDryRun: true });

    expect(invoke).toHaveBeenCalledTimes(1);
    const [name, options] = invoke.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(name).toBe('bulk-import-validate');

    // Feed the EXACT body the portal sent through the function's own normaliser.
    const normalized = normalizeImportEnvelope(options.body);
    expect(normalized.type).toBe('students');
    expect(normalized.data).toHaveLength(2);
    expect(normalized.options.dry_run).toBe(true);
  });

  it('sends an execute envelope that keeps BOTH the idempotency key and the mapping', async () => {
    invoke.mockResolvedValue({ data: { success: true, created: 2, updated: 0, failed: 0, errors: [] }, error: null });

    await bulkImportExecute({
      entityType: 'students',
      rows: ROWS,
      idempotencyKey: 'sha256-of-the-uploaded-file',
      mapping: { 'Full Name': 'full_name', 'Adm No': 'admission_number' },
      organizationId: '11111111-1111-4111-8111-111111111111',
    });

    const [name, options] = invoke.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(name).toBe('bulk-import-execute');

    const normalized = normalizeImportEnvelope(options.body);
    expect(normalized.type).toBe('students');
    // The key is the ONLY replay protection the import has; losing it in transit
    // means a retried upload re-creates every row.
    expect(normalized.idempotencyKey).toBe('sha256-of-the-uploaded-file');
    // The mapping is part of the idempotency identity: the same file imported
    // under two different column maps is two different imports.
    expect(normalized.mapping).toEqual({
      'Full Name': 'full_name',
      'Adm No': 'admission_number',
    });
    expect(options.body.organizationId).toBe('11111111-1111-4111-8111-111111111111');
  });
});

describe('bulk import — the portal fails closed', () => {
  beforeEach(() => vi.clearAllMocks());

  it('throws when the validator resolves with an error instead of reading it as "no errors"', async () => {
    // supabase-js RESOLVES with { error }; it never throws. A caller that reads
    // `data` without checking `error` sees null and proceeds as if the file were
    // clean.
    invoke.mockResolvedValue({ data: null, error: new Error('Edge Function returned a non-2xx status code') });

    await expect(
      bulkImportValidate({ entityType: 'students', rows: ROWS, isDryRun: true }),
    ).rejects.toThrow(/non-2xx/);
  });

  it('throws when the executor resolves with an error rather than reporting a silent success', async () => {
    invoke.mockResolvedValue({ data: null, error: new Error('Edge Function returned a non-2xx status code') });

    await expect(
      bulkImportExecute({
        entityType: 'students',
        rows: ROWS,
        idempotencyKey: 'k1',
        mapping: {},
      }),
    ).rejects.toThrow(/non-2xx/);
  });

  it('does not hand out an import lock the platform cannot grant', async () => {
    // There is no imports controller on the backend and no acquire_import_lock
    // Postgres function anywhere in the repo. The helper therefore refuses
    // loudly; it must never resolve `{ success: true }` off an empty promise,
    // which is what the deleted test suite asserted against its own closure.
    // If an entity-level lock is ever implemented, this expectation must be
    // changed deliberately — that is the point of pinning it.
    await expect(acquireImportLock('tenant-1', 'students', 'user-1')).rejects.toThrow(
      /not available/i,
    );
    await expect(releaseImportLock('tenant-1', 'students', 'user-1')).rejects.toThrow(
      /not available/i,
    );
  });
});
