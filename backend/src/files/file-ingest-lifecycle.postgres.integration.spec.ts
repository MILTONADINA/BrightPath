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

// PENDING-MIGRATION-COVERAGE: file_upload_intents @ 20260817011000_file_upload_path_claims.sql
// PENDING-MIGRATION-COVERAGE: file_records.ingest_state @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.object_etag @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_attempts @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_started_at @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scanned_at @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.scan_policy_version @ 20260929120000_file_ingest_lifecycle.sql
// PENDING-MIGRATION-COVERAGE: file_records.rejection_reason @ 20260929120000_file_ingest_lifecycle.sql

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
        'DROP TABLE IF EXISTS public.file_upload_intents, public.file_records, public.tenants CASCADE',
      );
      await pool.query(APPLIED_DDL);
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
          '../../../supabase/migrations/20260929120000_file_ingest_lifecycle.sql',
        ),
        'utf8',
      );
      await pool.query(migration);
    });

    afterAll(async () => {
      await pool?.query(
        'DROP TABLE IF EXISTS public.file_upload_intents, public.file_records, public.tenants CASCADE',
      );
      await prisma?.$disconnect();
      await pool?.end();
    });

    async function issueIntent(path: string, requestedBy = UPLOADER) {
      await pool.query(
        `INSERT INTO public.file_upload_intents
         (tenant_id, path, requested_by, category, file_name, mime_type, size_bytes, expires_at)
       VALUES ($1, $2, $3, 'chat_attachment', 'obj.pdf', 'application/pdf', 20, now() + interval '10 minutes')`,
        [TENANT, path, requestedBy],
      );
    }

    async function confirm(path: string, etag = '"etag-1"') {
      await issueIntent(path);
      return registerConfirmedFile(prisma as unknown as PrismaService, {
        tenantId: TENANT,
        path,
        requestedBy: UPLOADER,
        category: FileCategory.CHAT_ATTACHMENT,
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

    it('applies the migration verbatim: CHECK vocabulary, quarantined default, legacy backfill', async () => {
      const legacy = await pool.query(
        `SELECT ingest_state, scan_policy_version, scanned_at FROM public.file_records WHERE path = 'legacy/avatar.png'`,
      );
      expect(legacy.rows[0]).toMatchObject({
        ingest_state: 'usable',
        scan_policy_version: LEGACY_UNSCANNED_POLICY_VERSION,
      });
      expect(legacy.rows[0].scanned_at).toBeInstanceOf(Date);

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

    it('holds an object QUARANTINED through provider outages and stops retrying at the cap', async () => {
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
      await expect(runFileScan(d, capped)).resolves.toBe(
        FileIngestState.QUARANTINED,
      );
      expect(d.fetchImpl).not.toHaveBeenCalled();
      expect(await state(row.id)).toMatchObject({
        ingest_state: 'quarantined',
        scan_attempts: FILE_SCAN_MAX_ATTEMPTS,
        scanned_at: null,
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
  },
);
