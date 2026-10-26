import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { Logger } from '@nestjs/common';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pool } from 'pg';
import type { PrismaService } from '../prisma/prisma.service';
import {
  preflightFileConfirmation,
  registerConfirmedFile,
} from './file-confirmation.helper';
import { FileCategory } from './dto';
import {
  FILE_SCAN_MAX_ATTEMPTS,
  FILE_SCAN_STALE_MS,
  FileIngestState,
  LEGACY_PREINSPECTION_POLICY_VERSION,
  LEGACY_UNSCANNED_POLICY_VERSION,
} from './file-ingest-state';
import {
  claimFileForScan,
  runFileScan,
  ScanDeps,
  ScanRecord,
  settleScan,
} from './file-scan.helper';
import { purgeExpiredFileObjects } from './files-storage-gc.helper';
import { durableMessageAttachments } from '../messages/messages-attachment.helper';
import {
  bindFileToEntity,
  FileBindingType,
  requireAttachableOwnedFile,
  retireBoundEvidence,
} from './file-binding.helper';
import { resolveEvidenceLinks } from './file-evidence-links.helper';
import { attachSubmissionEvidence } from '../assignments/assignment-evidence.helper';
import {
  createMaterialWithFile,
  removeMaterialEvidence,
} from '../lms/material-evidence.helper';

// PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
// PENDING-MIGRATION-COVERAGE: file_records.ingest_state @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.object_etag @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_attempts @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_started_at @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scanned_at @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_policy_version @ 20261018060000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.rejection_reason @ 20261018060000_file_ingest_lifecycle.sql

/**
 * INV-STORAGE-004 real-PostgreSQL proof. The lifecycle migration is applied
 * VERBATIM on top of the applied file_records / file_upload_intents DDL, so
 * this suite proves the migration SQL, the CHECK vocabulary, the backfill,
 * the atomic claim, and every helper's predicates against a real database —
 * not a mock. Storage is stubbed at the client boundary (no provider here).
 */

function ownedDatabaseUrl(): string {
  const raw = process.env.R124_FILE_LIFECYCLE_POSTGRES_URL;
  if (!raw) throw new Error('R124_FILE_LIFECYCLE_POSTGRES_URL is required');
  const url = new URL(raw);
  if (
    !['localhost', '127.0.0.1', '::1'].includes(url.hostname) ||
    !/^brightpath_r124_file_lifecycle_[a-z0-9_]+$/.test(url.pathname.slice(1))
  )
    throw new Error(
      'File lifecycle proof requires its dedicated local database',
    );
  return raw;
}

if (!process.env.R124_FILE_LIFECYCLE_POSTGRES_URL) {
  describe('file lifecycle PostgreSQL harness admission', () => {
    it('requires an explicitly owned database without ambient fallback', () => {
      expect(ownedDatabaseUrl).toThrow(
        'R124_FILE_LIFECYCLE_POSTGRES_URL is required',
      );
    });
  });
}
const describePg = process.env.R124_FILE_LIFECYCLE_POSTGRES_URL
  ? describe
  : (_name: string, _suite: () => void): void => undefined;

const TENANT = '20000000-0000-4000-8000-000000000001';
const OTHER_TENANT = '20000000-0000-4000-8000-000000000002';
const UPLOADER = '10000000-0000-4000-8000-000000000001';
const OTHER_USER = '10000000-0000-4000-8000-000000000002';
const PDF = Uint8Array.from(Buffer.from('%PDF-1.7 proof bytes', 'utf8'));
const SVG = Uint8Array.from(Buffer.from('<svg onload=alert(1)>', 'utf8'));

const APPLIED_DDL = `
CREATE TABLE IF NOT EXISTS public.tenants (id uuid PRIMARY KEY);
CREATE TABLE IF NOT EXISTS public.file_records (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  path        text NOT NULL,
  file_name   text NOT NULL,
  mime_type   text NOT NULL DEFAULT 'application/octet-stream',
  size_bytes  bigint NOT NULL DEFAULT 0,
  category    text,
  url         text,
  entity_type text,
  entity_id   uuid,
  uploaded_by uuid,
  deleted_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_records_tenant_path_uniq UNIQUE (tenant_id, path)
);
CREATE TABLE IF NOT EXISTS public.file_upload_intents (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id    uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  path         text NOT NULL,
  requested_by uuid NOT NULL,
  category     text NOT NULL,
  file_name    text NOT NULL,
  mime_type    text NOT NULL,
  size_bytes   bigint NOT NULL CHECK (size_bytes >= 0),
  expires_at   timestamptz NOT NULL,
  consumed_at  timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT file_upload_intents_tenant_path_uniq UNIQUE (tenant_id, path)
);`;

/**
 * INV-STORAGE-006 proof fixture: a minimal business table standing in for
 * the domain rows that reference a canonical record by its stored key. It is
 * deliberately unconstrained on (resource, key) — the binding's row lock, not
 * a uniqueness constraint, must be what prevents a duplicate business row.
 */
const PROOF_BUSINESS_DDL = `
CREATE TABLE public.proof_evidence_rows (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id   uuid NOT NULL,
  resource_id uuid NOT NULL,
  file_path   text NOT NULL
);
-- Verbatim from backend/prisma/migrations/0_baseline/migration.sql: the real
-- submission attachment table, with NO uniqueness on (submission, key).
CREATE TABLE "public"."submission_files" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "submission_id" UUID NOT NULL,
    "file_name" TEXT NOT NULL,
    "file_path" TEXT NOT NULL,
    "file_size" INTEGER,
    "mime_type" TEXT,
    "uploaded_at" TIMESTAMPTZ(6) DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "submission_files_pkey" PRIMARY KEY ("id")
);
-- Verbatim CREATE TABLE from the baseline (its FKs are separate ALTERs).
CREATE TABLE "public"."course_materials" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "organization_id" UUID NOT NULL,
    "course_id" UUID,
    "subject_id" UUID,
    "class_id" UUID,
    "material_type" VARCHAR(50) NOT NULL,
    "title" VARCHAR(500) NOT NULL,
    "description" TEXT,
    "file_url" TEXT,
    "external_url" TEXT,
    "file_size_bytes" BIGINT,
    "duration_seconds" INTEGER,
    "uploaded_by" UUID NOT NULL,
    "visibility" VARCHAR(50) DEFAULT 'students_only',
    "display_order" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "course_materials_pkey" PRIMARY KEY ("id")
);`;

describePg(
  'INV-STORAGE-004 file ingest lifecycle on PostgreSQL [PENDING MIGRATION — NOT DEPLOYED: file_records.ingest_state]',
  () => {
    let pool: Pool;
    let prisma: PrismaClient;
    const logger = new Logger('file-lifecycle-proof');
    let n = 0;
    const nextPath = () =>
      `${TENANT}/chat_attachment/2026/${String(++n).padStart(4, '0')}.pdf`;

    beforeAll(async () => {
      pool = new Pool({ connectionString: ownedDatabaseUrl(), max: 5 });
      prisma = new PrismaClient({
        adapter: new PrismaPg(pool, { schema: 'public' }),
      });
      await pool.query(
        'DROP TABLE IF EXISTS public.course_materials, public.submission_files, public.proof_evidence_rows, public.file_upload_intents, public.file_records, public.tenants CASCADE',
      );
      await pool.query(APPLIED_DDL);
      // Mirror the PostgREST grant of 20260420140000_grant_postgrest_access.sql
      // so the migration's REVOKE has something to take away.
      await pool.query(`
        DO $$
        BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            CREATE ROLE authenticated NOLOGIN;
          END IF;
          IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            CREATE ROLE anon NOLOGIN;
          END IF;
        END $$;
        GRANT USAGE ON SCHEMA public TO authenticated, anon;
        GRANT SELECT, INSERT, UPDATE, DELETE ON public.file_records
          TO authenticated, anon;`);
      await pool.query('INSERT INTO public.tenants (id) VALUES ($1), ($2)', [
        TENANT,
        OTHER_TENANT,
      ]);
      // A pre-lifecycle row exists BEFORE the migration runs (backfill proof).
      await pool.query(
        `INSERT INTO public.file_records (tenant_id, path, file_name, category, uploaded_by)
       VALUES ($1, 'legacy/avatar.png', 'avatar.png', 'avatar', $2)`,
        [TENANT, UPLOADER],
      );
      const migration = await readFile(
        join(
          __dirname,
          '../../../supabase/migrations/20261018060000_file_ingest_lifecycle.sql',
        ),
        'utf8',
      );
      await pool.query(migration);
      await pool.query(PROOF_BUSINESS_DDL);
    });

    afterAll(async () => {
      await pool?.query(
        'DROP TABLE IF EXISTS public.course_materials, public.submission_files, public.proof_evidence_rows, public.file_upload_intents, public.file_records, public.tenants CASCADE',
      );
      await prisma?.$disconnect();
      await pool?.end();
    });

    async function issueIntent(
      path: string,
      requestedBy = UPLOADER,
      category: FileCategory = FileCategory.CHAT_ATTACHMENT,
    ) {
      await pool.query(
        `INSERT INTO public.file_upload_intents
         (tenant_id, path, requested_by, category, file_name, mime_type, size_bytes, expires_at)
       VALUES ($1, $2, $3, $4, 'obj.pdf', 'application/pdf', 20, now() + interval '10 minutes')`,
        [TENANT, path, requestedBy, category],
      );
    }

    async function confirm(
      path: string,
      etag = '"etag-1"',
      category: FileCategory = FileCategory.CHAT_ATTACHMENT,
      requestedBy = UPLOADER,
    ) {
      await issueIntent(path, requestedBy, category);
      return registerConfirmedFile(prisma as unknown as PrismaService, {
        tenantId: TENANT,
        path,
        requestedBy,
        category,
        resolvedMime: 'application/pdf',
        resolvedSize: PDF.length,
        resolvedEtag: etag,
      });
    }

    async function state(id: string) {
      const row = await prisma.file_records.findUniqueOrThrow({
        where: { id },
      });
      return row;
    }

    function deps(
      over: {
        etag?: string;
        bytes?: Uint8Array;
        fetchFails?: boolean;
        listFails?: boolean;
        remove?: jest.Mock;
      } = {},
    ): ScanDeps & { remove: jest.Mock; fetchImpl: jest.Mock } {
      const remove =
        over.remove ?? jest.fn().mockResolvedValue({ error: null });
      const fetchImpl = jest.fn(async () => {
        if (over.fetchFails) throw new Error('provider timeout');
        return {
          status: 206,
          body: new ReadableStream<Uint8Array>({
            start(c) {
              c.enqueue(over.bytes ?? PDF);
              c.close();
            },
          }),
        };
      });
      return {
        prisma: prisma as unknown as PrismaService,
        client: {
          storage: {
            from: () => ({
              list: async (_prefix: string, opts: { search: string }) =>
                over.listFails
                  ? { data: null, error: { message: 'down' } }
                  : {
                      data: [
                        {
                          name: opts.search,
                          metadata: {
                            eTag: over.etag ?? '"etag-1"',
                            size: PDF.length,
                          },
                        },
                      ],
                      error: null,
                    },
              createSignedUrl: async () => ({
                data: { signedUrl: 'https://stub/signed' },
                error: null,
              }),
              remove,
            }),
          },
        },
        bucket: 'uploads',
        logger,
        fetchImpl,
        remove,
      };
    }

    it('keeps the scan fields server-owned: a client role cannot write file_records', async () => {
      const client = await pool.connect();
      try {
        await client.query('SET ROLE authenticated');
        await expect(
          client.query(
            `UPDATE public.file_records SET ingest_state = 'usable', scanned_at = now() WHERE path = 'legacy/avatar.png'`,
          ),
        ).rejects.toThrow(/permission denied for table file_records/);
        await expect(
          client.query(
            `INSERT INTO public.file_records (tenant_id, path, file_name, ingest_state, scanned_at)
             VALUES ($1, 'client/insert.pdf', 'x', 'usable', now())`,
            [TENANT],
          ),
        ).rejects.toThrow(/permission denied for table file_records/);
        await expect(
          client.query(`DELETE FROM public.file_records`),
        ).rejects.toThrow(/permission denied for table file_records/);
        await client.query('RESET ROLE');
        await client.query('SET ROLE anon');
        await expect(
          client.query(`SELECT 1 FROM public.file_records`),
        ).rejects.toThrow(/permission denied for table file_records/);
      } finally {
        await client.query('RESET ROLE');
        client.release();
      }
      const row = await pool.query(
        `SELECT ingest_state FROM public.file_records WHERE path = 'legacy/avatar.png'`,
      );
      expect(row.rows[0].ingest_state).toBe('scan_pending');
    });

    it('refuses a usable or rejected row with no scanned_at', async () => {
      await pool.query(
        `INSERT INTO public.file_records (tenant_id, path, file_name) VALUES ($1, 'ddl/settled.pdf', 'x')`,
        [TENANT],
      );
      for (const state of ['usable', 'rejected']) {
        await expect(
          pool.query(
            `UPDATE public.file_records SET ingest_state = $1 WHERE path = 'ddl/settled.pdf'`,
            [state],
          ),
        ).rejects.toThrow(/file_records_settled_scanned_at_check/);
      }
      await pool.query(
        `UPDATE public.file_records SET ingest_state = 'usable', scanned_at = now() WHERE path = 'ddl/settled.pdf'`,
      );
      await pool.query(
        `DELETE FROM public.file_records WHERE path = 'ddl/settled.pdf'`,
      );
    });

    it('applies the migration verbatim: CHECK vocabulary, quarantined default, legacy backfill', async () => {
      const legacy = await pool.query(
        `SELECT ingest_state, scan_policy_version, scanned_at FROM public.file_records WHERE path = 'legacy/avatar.png'`,
      );
      expect(legacy.rows[0]).toMatchObject({
        ingest_state: 'scan_pending',
        scan_policy_version: LEGACY_PREINSPECTION_POLICY_VERSION,
        scanned_at: null,
      });

      const fresh = await pool.query(
        `INSERT INTO public.file_records (tenant_id, path, file_name) VALUES ($1, 'ddl/default.pdf', 'x')
       RETURNING ingest_state, scan_attempts, object_etag`,
        [TENANT],
      );
      expect(fresh.rows[0]).toEqual({
        ingest_state: 'quarantined',
        scan_attempts: 0,
        object_etag: null,
      });
      await expect(
        pool.query(
          `UPDATE public.file_records SET ingest_state = 'clean' WHERE path = 'ddl/default.pdf'`,
        ),
      ).rejects.toThrow(/file_records_ingest_state_check/);
      await expect(
        pool.query(
          `UPDATE public.file_records SET scan_attempts = -1 WHERE path = 'ddl/default.pdf'`,
        ),
      ).rejects.toThrow(/file_records_scan_attempts_check/);
    });

    it('R-LL4: a pre-lifecycle row is never served until a scan marks it usable', async () => {
      const seeded = await prisma.file_records.findFirstOrThrow({
        where: { tenant_id: TENANT, path: 'legacy/avatar.png' },
      });
      const legacyPath = `${TENANT}/legacy/avatar.pdf`;
      const sign = jest.fn(async (key: string) => `https://stub/signed/${key}`);
      const binding = {
        entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
        entityId: '30000000-0000-4000-8000-0000000000ff',
      };
      await pool.query(
        `UPDATE public.file_records
         SET entity_type = $2, entity_id = $3, mime_type = 'application/pdf', size_bytes = $4,
             path = $5
         WHERE id = $1`,
        [
          seeded.id,
          binding.entityType,
          binding.entityId,
          PDF.length,
          legacyPath,
        ],
      );
      const legacy = await state(seeded.id);
      const read = () =>
        resolveEvidenceLinks(prisma as never, sign, TENANT, [
          {
            locator: legacy.path,
            binding,
            category: FileCategory.ASSIGNMENT,
            uploaderId: UPLOADER,
          },
        ]);
      const [before] = await read();
      expect(before).toMatchObject({ url: null, ingestState: 'scan_pending' });
      expect(sign).not.toHaveBeenCalled();

      await expect(
        runFileScan(deps(), (await state(legacy.id)) as ScanRecord),
      ).resolves.toBe(FileIngestState.USABLE);
      const [after] = await read();
      expect(after.ingestState).toBe('usable');
      expect(after.url).toBe(`https://stub/signed/${legacy.path}`);
      const settled = await state(legacy.id);
      expect(settled.scan_policy_version).toBe('sig-v1');
      expect(settled.scanned_at).toBeInstanceOf(Date);
    });

    it('confirms into QUARANTINED with the object identity, idempotently, consuming the intent once', async () => {
      const path = nextPath();
      const first = await confirm(path);
      expect(first.ingest_state).toBe('quarantined');
      expect(first.object_etag).toBe('"etag-1"');
      // Replay: the intent is consumed, the row exists — the same typed row.
      const replay = await preflightFileConfirmation(
        prisma as unknown as PrismaService,
        {
          tenantId: TENANT,
          path,
          requestedBy: UPLOADER,
          category: FileCategory.CHAT_ATTACHMENT,
        },
      );
      expect(replay?.id).toBe(first.id);
      expect(replay?.ingest_state).toBe('quarantined');
      const intents = await pool.query(
        'SELECT consumed_at FROM public.file_upload_intents WHERE path = $1',
        [path],
      );
      expect(intents.rows[0].consumed_at).toBeInstanceOf(Date);
      const rows = await pool.query(
        'SELECT count(*)::int AS c FROM public.file_records WHERE path = $1',
        [path],
      );
      expect(rows.rows[0].c).toBe(1);
    });

    it('refuses another caller and another tenant for the same reservation', async () => {
      const path = nextPath();
      await confirm(path);
      await expect(
        preflightFileConfirmation(prisma as unknown as PrismaService, {
          tenantId: TENANT,
          path,
          requestedBy: OTHER_USER,
          category: FileCategory.CHAT_ATTACHMENT,
        }),
      ).rejects.toThrow(/another uploader/);
      await expect(
        preflightFileConfirmation(prisma as unknown as PrismaService, {
          tenantId: OTHER_TENANT,
          path,
          requestedBy: UPLOADER,
          category: FileCategory.CHAT_ATTACHMENT,
        }),
      ).rejects.toThrow(/No active upload intent/);
    });

    it('lets exactly one concurrent claimant win, and refuses a fresh claim while one is held', async () => {
      const row = await confirm(nextPath());
      const now = new Date();
      const results = await Promise.all(
        Array.from({ length: 4 }, () =>
          claimFileForScan(prisma as unknown as PrismaService, row, now),
        ),
      );
      expect(results.filter(Boolean)).toHaveLength(1);
      const claimed = await state(row.id);
      expect(claimed.ingest_state).toBe('scan_pending');
      expect(claimed.scan_attempts).toBe(1);
      await expect(
        claimFileForScan(prisma as unknown as PrismaService, row, new Date()),
      ).resolves.toBe(false);
    });

    it('reclaims only an abandoned SCAN_PENDING claim', async () => {
      const row = await confirm(nextPath());
      await claimFileForScan(
        prisma as unknown as PrismaService,
        row,
        new Date(),
      );
      const stale = new Date(Date.now() - FILE_SCAN_STALE_MS - 60_000);
      await pool.query(
        'UPDATE public.file_records SET scan_started_at = $2 WHERE id = $1',
        [row.id, stale],
      );
      await expect(
        claimFileForScan(prisma as unknown as PrismaService, row, new Date()),
      ).resolves.toBe(true);
      expect((await state(row.id)).scan_attempts).toBe(2);
    });

    it('promotes to USABLE only the exact object with clean bytes, and never re-inspects it', async () => {
      const row = await confirm(nextPath());
      const d = deps();
      await expect(runFileScan(d, row as ScanRecord)).resolves.toBe(
        FileIngestState.USABLE,
      );
      const after = await state(row.id);
      expect(after).toMatchObject({
        ingest_state: 'usable',
        scan_policy_version: 'sig-v1',
        scan_attempts: 1,
      });
      expect(after.scanned_at).toBeInstanceOf(Date);
      d.fetchImpl.mockClear();
      await expect(runFileScan(d, after as ScanRecord)).resolves.toBe(
        FileIngestState.USABLE,
      );
      expect(d.fetchImpl).not.toHaveBeenCalled();
    });

    it('never promotes a substituted object; it is rejected and its bytes are removed', async () => {
      const row = await confirm(nextPath(), '"confirmed-etag"');
      const d = deps({ etag: '"someone-overwrote-it"' });
      await expect(runFileScan(d, row as ScanRecord)).resolves.toBe(
        FileIngestState.REJECTED,
      );
      expect(d.remove).toHaveBeenCalledWith([row.path]);
      expect(d.fetchImpl).not.toHaveBeenCalled();
      expect(await state(row.id)).toMatchObject({
        ingest_state: 'rejected',
        rejection_reason: 'object-substituted',
      });
    });

    it('rejects script-bearing content under sig-v1', async () => {
      const row = await confirm(nextPath());
      const d = deps({ bytes: SVG });
      await expect(runFileScan(d, row as ScanRecord)).resolves.toBe(
        FileIngestState.REJECTED,
      );
      expect(await state(row.id)).toMatchObject({
        ingest_state: 'rejected',
        rejection_reason: 'script-bearing-content',
      });
    });

    it('holds an object QUARANTINED through provider outages, then settles it REJECTED at the cap', async () => {
      const row = await confirm(nextPath());
      const d = deps({ fetchFails: true });
      for (let attempt = 1; attempt <= FILE_SCAN_MAX_ATTEMPTS; attempt++) {
        const current = (await state(row.id)) as ScanRecord;
        await expect(runFileScan(d, current)).resolves.toBe(
          FileIngestState.QUARANTINED,
        );
        expect((await state(row.id)).scan_attempts).toBe(attempt);
      }
      const capped = (await state(row.id)) as ScanRecord;
      d.fetchImpl.mockClear();
      // At the cap no further inspection happens: the row is settled to a
      // terminal REJECTED (its bytes reaped) rather than left FILE_NOT_READY.
      await expect(runFileScan(d, capped)).resolves.toBe(
        FileIngestState.REJECTED,
      );
      expect(d.fetchImpl).not.toHaveBeenCalled();
      expect(await state(row.id)).toMatchObject({
        ingest_state: 'rejected',
        rejection_reason: 'scan-attempts-exhausted',
        scan_attempts: FILE_SCAN_MAX_ATTEMPTS,
      });
      // A listing outage is equally inconclusive.
      const other = await confirm(nextPath());
      await expect(
        runFileScan(deps({ listFails: true }), other as ScanRecord),
      ).resolves.toBe(FileIngestState.QUARANTINED);
    });

    it('cannot settle a claim it no longer holds', async () => {
      const row = await confirm(nextPath());
      await claimFileForScan(
        prisma as unknown as PrismaService,
        row,
        new Date(),
      );
      // Another attempt released the row (e.g. a stale reclaim that timed out).
      await pool.query(
        `UPDATE public.file_records SET ingest_state = 'quarantined' WHERE id = $1`,
        [row.id],
      );
      await expect(
        settleScan(deps(), row as ScanRecord, { kind: 'usable' }),
      ).resolves.toBe(FileIngestState.QUARANTINED);
      expect((await state(row.id)).ingest_state).toBe('quarantined');
    });

    it('attaches only a USABLE sender-owned file; quarantined and rejected objects are never evidence', async () => {
      const usable = await confirm(nextPath());
      await runFileScan(deps(), usable as ScanRecord);
      const quarantined = await confirm(nextPath());
      const rejected = await confirm(nextPath());
      await runFileScan(deps({ bytes: SVG }), rejected as ScanRecord);

      await expect(
        durableMessageAttachments(
          prisma as unknown as PrismaService,
          { attachmentFileId: usable.id },
          'client-1',
          TENANT,
          UPLOADER,
        ),
      ).resolves.toEqual({
        clientMessageId: 'client-1',
        fileId: usable.id,
        path: usable.path,
      });
      for (const blocked of [quarantined.id, rejected.id]) {
        await expect(
          durableMessageAttachments(
            prisma as unknown as PrismaService,
            { attachmentFileId: blocked },
            'client-1',
            TENANT,
            UPLOADER,
          ),
        ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
      }
      // Not the sender, not the tenant: the usable file is still not attachable.
      await expect(
        durableMessageAttachments(
          prisma as unknown as PrismaService,
          { attachmentFileId: usable.id },
          'client-1',
          TENANT,
          OTHER_USER,
        ),
      ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
    });

    it('reaps rejected rows past retention while keeping fresh ones and a live row on the same path', async () => {
      const old = await confirm(nextPath());
      await runFileScan(deps({ bytes: SVG }), old as ScanRecord);
      await pool.query(
        `UPDATE public.file_records SET scanned_at = now() - interval '31 days' WHERE id = $1`,
        [old.id],
      );
      const fresh = await confirm(nextPath());
      await runFileScan(deps({ bytes: SVG }), fresh as ScanRecord);
      const remove = jest.fn().mockResolvedValue({ error: null });
      const result = await purgeExpiredFileObjects({
        prisma: prisma as unknown as PrismaService,
        client: { storage: { from: () => ({ remove }) } },
        logger,
        bucket: 'uploads',
      });
      expect(result.purged).toBeGreaterThanOrEqual(1);
      expect(result.failed).toBe(0);
      await expect(
        prisma.file_records.findUnique({ where: { id: old.id } }),
      ).resolves.toBeNull();
      expect((await state(fresh.id)).ingest_state).toBe('rejected');
    });

    // ── INV-STORAGE-006: business evidence binding on a real database ──

    const SUBMISSION_A = '30000000-0000-4000-8000-00000000000a';
    const SUBMISSION_B = '30000000-0000-4000-8000-00000000000b';
    const assignmentPath = () =>
      `${TENANT}/assignment/2026/${String(++n).padStart(4, '0')}.pdf`;
    const ownedReq = (fileId: string, callerId = UPLOADER) => ({
      fileId,
      tenantId: TENANT,
      callerId,
      category: FileCategory.ASSIGNMENT,
    });

    async function usableAssignmentFile(uploader = UPLOADER) {
      const row = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
        uploader,
      );
      await expect(runFileScan(deps(), row as ScanRecord)).resolves.toBe(
        FileIngestState.USABLE,
      );
      return row;
    }

    /** The domain attach shape: bind (row lock) then find-or-create, one tx. */
    function attachInTx(
      fileId: string,
      resourceId: string,
      path: string,
      beforeCreate?: () => Promise<void>,
    ): Promise<string> {
      return prisma.$transaction(
        async (tx) => {
          await bindFileToEntity(tx as never, ownedReq(fileId), {
            entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
            entityId: resourceId,
          });
          const existing = await tx.$queryRaw<{ id: string }[]>`
            SELECT id FROM public.proof_evidence_rows
            WHERE tenant_id = ${TENANT}::uuid
              AND resource_id = ${resourceId}::uuid
              AND file_path = ${path}`;
          if (existing.length > 0) return existing[0].id;
          if (beforeCreate) await beforeCreate();
          const created = await tx.$queryRaw<{ id: string }[]>`
            INSERT INTO public.proof_evidence_rows (tenant_id, resource_id, file_path)
            VALUES (${TENANT}::uuid, ${resourceId}::uuid, ${path})
            RETURNING id`;
          return created[0].id;
        },
        { timeout: 20_000 },
      );
    }

    async function businessRows(resourceId: string): Promise<number> {
      const r = await pool.query(
        'SELECT count(*)::int AS c FROM public.proof_evidence_rows WHERE resource_id = $1',
        [resourceId],
      );
      return r.rows[0].c;
    }

    async function waitForLockWaiter(): Promise<void> {
      for (let i = 0; i < 400; i++) {
        const r = await pool.query(
          `SELECT count(*)::int AS c FROM pg_stat_activity
           WHERE datname = current_database() AND wait_event_type = 'Lock'`,
        );
        if (r.rows[0].c >= 1) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error('the second attach never waited on the binding row lock');
    }

    it('INV-STORAGE-006: attach resolution inspects a quarantined upload once and types every non-usable outcome', async () => {
      const reconciler = (d: ScanDeps) => ({
        reconcileFile: async (id: string) =>
          runFileScan(d, (await state(id)) as ScanRecord),
      });
      const fresh = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
      );
      await expect(
        requireAttachableOwnedFile(
          prisma as never,
          reconciler(deps()),
          ownedReq(fresh.id),
        ),
      ).resolves.toMatchObject({ id: fresh.id, path: fresh.path });
      expect((await state(fresh.id)).ingest_state).toBe('usable');

      const outage = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
      );
      await expect(
        requireAttachableOwnedFile(
          prisma as never,
          reconciler(deps({ fetchFails: true })),
          ownedReq(outage.id),
        ),
      ).rejects.toMatchObject({ code: 'FILE.NOT_READY' });
      expect(await state(outage.id)).toMatchObject({
        ingest_state: 'quarantined',
        scan_attempts: 1,
      });

      const hostile = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
      );
      await expect(
        requireAttachableOwnedFile(
          prisma as never,
          reconciler(deps({ bytes: SVG })),
          ownedReq(hostile.id),
        ),
      ).rejects.toMatchObject({ code: 'FILE.REJECTED' });

      for (const foreign of [
        ownedReq(fresh.id, OTHER_USER),
        { ...ownedReq(fresh.id), category: FileCategory.CHAT_ATTACHMENT },
        { ...ownedReq(fresh.id), tenantId: OTHER_TENANT },
      ]) {
        await expect(
          requireAttachableOwnedFile(
            prisma as never,
            reconciler(deps()),
            foreign,
          ),
        ).rejects.toMatchObject({ code: 'FILE.NOT_FOUND' });
      }
    });

    it('INV-STORAGE-006: concurrent attaches of one file serialize on the binding row lock and the replay returns the one business row', async () => {
      const file = await usableAssignmentFile();
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      let markHolding!: () => void;
      const holding = new Promise<void>((resolve) => (markHolding = resolve));
      const first = attachInTx(file.id, SUBMISSION_A, file.path, async () => {
        markHolding();
        await gate;
      });
      await holding; // the first attach holds the bound row, uncommitted
      const second = attachInTx(file.id, SUBMISSION_A, file.path);
      await waitForLockWaiter(); // the second is BLOCKED on that row lock
      release();
      const [a, b] = await Promise.all([first, second]);
      expect(b).toBe(a);
      expect(await businessRows(SUBMISSION_A)).toBe(1);
      expect(await state(file.id)).toMatchObject({
        entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
        entity_id: SUBMISSION_A,
      });
    });

    it('INV-STORAGE-006: a bound file is refused for a second resource; quarantined and foreign files are never bound', async () => {
      const file = await usableAssignmentFile();
      const before = await businessRows(SUBMISSION_B);
      await attachInTx(file.id, SUBMISSION_A, file.path);
      await expect(
        attachInTx(file.id, SUBMISSION_B, file.path),
      ).rejects.toMatchObject({ code: 'FILE.ALREADY_ATTACHED' });
      const quarantined = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
      );
      await expect(
        attachInTx(quarantined.id, SUBMISSION_B, quarantined.path),
      ).rejects.toMatchObject({ code: 'FILE.ALREADY_ATTACHED' });
      const foreign = await usableAssignmentFile(OTHER_USER);
      await expect(
        attachInTx(foreign.id, SUBMISSION_B, foreign.path),
      ).rejects.toMatchObject({ code: 'FILE.ALREADY_ATTACHED' });
      expect(await businessRows(SUBMISSION_B)).toBe(before);
      expect(await state(file.id)).toMatchObject({ entity_id: SUBMISSION_A });
      expect(await state(quarantined.id)).toMatchObject({ entity_id: null });
      expect(await state(foreign.id)).toMatchObject({ entity_id: null });
    });

    it('INV-STORAGE-006: reads mint only the usable record bound to the resource; a delete retires exactly that record', async () => {
      const bound = await usableAssignmentFile();
      await attachInTx(bound.id, SUBMISSION_A, bound.path);
      const elsewhere = await usableAssignmentFile();
      await attachInTx(elsewhere.id, SUBMISSION_B, elsewhere.path);
      const pending = await confirm(
        assignmentPath(),
        '"etag-1"',
        FileCategory.ASSIGNMENT,
      );
      await pool.query(
        'UPDATE public.file_records SET entity_type = $2, entity_id = $3 WHERE id = $1',
        [pending.id, FileBindingType.ASSIGNMENT_SUBMISSION, SUBMISSION_A],
      );
      const legacyKey = `${TENANT}/submissions/${SUBMISSION_A}/uuid-old.pdf`;
      const sign = jest.fn(async (key: string) => `https://stub/signed/${key}`);
      const binding = {
        entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
        entityId: SUBMISSION_A,
      };
      const ref = (locator: string) => ({
        locator,
        binding,
        category: FileCategory.ASSIGNMENT,
        legacyPrefix: `${TENANT}/submissions/${SUBMISSION_A}/`,
      });
      const links = await resolveEvidenceLinks(prisma as never, sign, TENANT, [
        ref(bound.path),
        ref(elsewhere.path),
        ref(pending.path),
        ref(legacyKey),
      ]);
      expect(links.map((link) => link.ingestState)).toEqual([
        'usable',
        'unavailable',
        'quarantined',
        LEGACY_UNSCANNED_POLICY_VERSION,
      ]);
      expect(links[0].url).toBe(`https://stub/signed/${bound.path}`);
      expect(links[1].url).toBeNull();
      expect(links[2].url).toBeNull();
      expect(sign).toHaveBeenCalledTimes(2);

      await expect(
        retireBoundEvidence(prisma as never, {
          tenantId: TENANT,
          key: elsewhere.path,
          binding,
        }),
      ).resolves.toBe(false);
      await expect(
        retireBoundEvidence(prisma as never, {
          tenantId: TENANT,
          key: bound.path,
          binding,
        }),
      ).resolves.toBe(true);
      expect((await state(bound.id)).deleted_at).toBeInstanceOf(Date);
      expect((await state(elsewhere.id)).deleted_at).toBeNull();
      // A retired record is no longer served and never falls back to legacy.
      const [after] = await resolveEvidenceLinks(
        prisma as never,
        sign,
        TENANT,
        [ref(bound.path)],
      );
      expect(after).toEqual({
        fileId: null,
        url: null,
        ingestState: 'unavailable',
      });
    });

    it('INV-STORAGE-006: the real submission attach serializes on the binding lock and replays onto one real submission_files row', async () => {
      const SUBMISSION_C = '30000000-0000-4000-8000-00000000000c';
      const file = await usableAssignmentFile();
      const noScan = { reconcileFile: jest.fn() };
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      let markHolding!: () => void;
      const holding = new Promise<void>((resolve) => (markHolding = resolve));
      // The first attach is paused INSIDE its transaction, after the bind and
      // before its business-row lookup — the widest race window there is.
      const gated = new Proxy(prisma, {
        get(target, prop, receiver) {
          if (prop !== '$transaction')
            return Reflect.get(target, prop, receiver);
          return (fn: (tx: unknown) => unknown, opts?: unknown) =>
            target.$transaction(
              async (tx) =>
                fn(
                  new Proxy(tx, {
                    get(t, p, r) {
                      if (p !== 'submission_files') return Reflect.get(t, p, r);
                      return {
                        findFirst: async (args: never) => {
                          markHolding();
                          await gate;
                          return t.submission_files.findFirst(args);
                        },
                        create: (args: never) =>
                          t.submission_files.create(args),
                      };
                    },
                  }),
                ),
              opts as never,
            );
        },
      });
      const input = {
        tenantId: TENANT,
        userId: UPLOADER,
        submissionId: SUBMISSION_C,
        fileId: file.id,
      };
      const first = attachSubmissionEvidence(gated as never, noScan, input);
      await holding;
      const second = attachSubmissionEvidence(prisma as never, noScan, input);
      await waitForLockWaiter();
      release();
      const [a, b] = await Promise.all([first, second]);
      expect(b.id).toBe(a.id);
      const replay = await attachSubmissionEvidence(
        prisma as never,
        noScan,
        input,
      );
      expect(replay.id).toBe(a.id);
      const rows = await pool.query(
        'SELECT file_path, file_name, file_size, mime_type FROM public.submission_files WHERE submission_id = $1',
        [SUBMISSION_C],
      );
      expect(rows.rows).toEqual([
        {
          file_path: file.path,
          file_name: 'obj.pdf',
          file_size: PDF.length,
          mime_type: 'application/pdf',
        },
      ]);
      expect(noScan.reconcileFile).not.toHaveBeenCalled();
      expect(await state(file.id)).toMatchObject({
        entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
        entity_id: SUBMISSION_C,
      });
    });

    it('INV-STORAGE-006: concurrent material creates naming one file leave one material; the loser rolls back with its bind', async () => {
      const ORG = '40000000-0000-4000-8000-000000000001';
      const path = `${TENANT}/document/2026/${String(++n).padStart(4, '0')}.pdf`;
      const upload = await confirm(path, '"etag-1"', FileCategory.DOCUMENT);
      await runFileScan(deps(), upload as ScanRecord);
      const noScan = { reconcileFile: jest.fn() };
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      let markHolding!: () => void;
      const holding = new Promise<void>((resolve) => (markHolding = resolve));
      // The first create is paused INSIDE its transaction right after its
      // bind: its material row and binding exist but are uncommitted.
      const gated = new Proxy(prisma, {
        get(target, prop, receiver) {
          if (prop !== '$transaction')
            return Reflect.get(target, prop, receiver);
          return (fn: (tx: unknown) => unknown, opts?: unknown) =>
            target.$transaction(
              async (tx) =>
                fn(
                  new Proxy(tx, {
                    get(t, p, r) {
                      if (p !== 'file_records') return Reflect.get(t, p, r);
                      return {
                        updateMany: async (args: never) => {
                          const result = await t.file_records.updateMany(args);
                          markHolding();
                          await gate;
                          return result;
                        },
                      };
                    },
                  }),
                ),
              opts as never,
            );
        },
      });
      const input = (title: string) => ({
        tenantId: TENANT,
        userId: UPLOADER,
        fileId: upload.id,
        data: {
          tenant_id: TENANT,
          organization_id: ORG,
          uploaded_by: UPLOADER,
          title,
          material_type: 'document',
        },
      });
      const first = createMaterialWithFile(gated as never, noScan, input('A'));
      await holding;
      const second = createMaterialWithFile(
        prisma as never,
        noScan,
        input('B'),
      );
      await waitForLockWaiter();
      release();
      const [winner, loser] = await Promise.allSettled([first, second]);
      expect(winner.status).toBe('fulfilled');
      expect(loser).toMatchObject({
        status: 'rejected',
        reason: { code: 'FILE.ALREADY_ATTACHED' },
      });
      const won = (winner as PromiseFulfilledResult<{ id: string }>).value;
      const rows = await pool.query(
        'SELECT id, title, file_url FROM public.course_materials WHERE file_url = $1',
        [path],
      );
      expect(rows.rows).toEqual([{ id: won.id, title: 'A', file_url: path }]);
      expect(await state(upload.id)).toMatchObject({
        entity_type: FileBindingType.COURSE_MATERIAL,
        entity_id: won.id,
      });
      // A later replay (lost response) returns the winner, never a second row.
      const replay = await createMaterialWithFile(
        prisma as never,
        noScan,
        input('A-again'),
      );
      expect(replay.id).toBe(won.id);
      const count = await pool.query(
        'SELECT count(*)::int AS c FROM public.course_materials WHERE file_url = $1',
        [path],
      );
      expect(count.rows[0].c).toBe(1);
    });

    it('INV-STORAGE-006: a submission attach never replays onto another submission row that names the same key', async () => {
      const SUBMISSION_X = '30000000-0000-4000-8000-0000000000a1';
      const SUBMISSION_Y = '30000000-0000-4000-8000-0000000000a2';
      const file = await usableAssignmentFile();
      // Crafted legacy state: another submission's row already names the key
      // of this still-unbound upload.
      const foreign = await pool.query(
        `INSERT INTO public.submission_files (tenant_id, submission_id, file_name, file_path)
         VALUES ($1, $2, 'foreign.pdf', $3) RETURNING id`,
        [TENANT, SUBMISSION_X, file.path],
      );
      const view = await attachSubmissionEvidence(
        prisma as never,
        { reconcileFile: jest.fn() },
        {
          tenantId: TENANT,
          userId: UPLOADER,
          submissionId: SUBMISSION_Y,
          fileId: file.id,
        },
      );
      expect(view.id).not.toBe(foreign.rows[0].id);
      const rows = await pool.query(
        'SELECT id, submission_id FROM public.submission_files WHERE file_path = $1 ORDER BY submission_id',
        [file.path],
      );
      expect(rows.rows).toEqual([
        { id: foreign.rows[0].id, submission_id: SUBMISSION_X },
        { id: view.id, submission_id: SUBMISSION_Y },
      ]);
    });

    it('INV-STORAGE-006: a legacy material object is purged only by the delete of the last material that references it', async () => {
      const ORG = '40000000-0000-4000-8000-000000000001';
      // The retired writer's shape; `_` also proves a LIKE wildcard can only
      // widen the reference probe (keep more), never narrow it.
      const key = `${TENANT}/lms-materials/7d6c5b4a-0000-4000-8000-00000000000a-week_1_notes.pdf`;
      const url = `https://p.supabase.co/storage/v1/object/public/uploads/${key}`;
      const insert = async (tenant: string, fileUrl: string) =>
        (
          await pool.query(
            `INSERT INTO public.course_materials
               (tenant_id, organization_id, material_type, title, file_url, uploaded_by)
             VALUES ($1, $2, 'document', 'Week 1', $3, $4)
             RETURNING id, tenant_id, file_url, uploaded_by`,
            [tenant, ORG, fileUrl, UPLOADER],
          )
        ).rows[0] as {
          id: string;
          tenant_id: string;
          file_url: string;
          uploaded_by: string;
        };
      const bareKeyMaterial = await insert(TENANT, key);
      const urlMaterial = await insert(TENANT, url);
      // Another tenant's row naming the same object is not a reference here.
      await insert(OTHER_TENANT, url);
      const remove = jest.fn().mockResolvedValue({ error: null });
      const storage = {
        client: { storage: { from: () => ({ remove }) } },
        logger,
      };
      const deleteMaterial = (material: typeof bareKeyMaterial) =>
        prisma.$transaction(async (tx) => {
          const plan = await removeMaterialEvidence(
            tx as never,
            storage,
            material,
          );
          await tx.course_materials.deleteMany({
            where: { id: material.id, tenant_id: TENANT },
          });
          return plan;
        });

      await expect(deleteMaterial(bareKeyMaterial)).resolves.toBe('keep-bytes');
      expect(remove).not.toHaveBeenCalled();
      await expect(deleteMaterial(urlMaterial)).resolves.toBe('purge-legacy');
      expect(remove).toHaveBeenCalledWith([key]);
    });
  },
);
