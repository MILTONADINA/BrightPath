import { FileCategory } from './dto';
import { FileBindingType } from './file-binding.helper';
import {
  EvidenceRef,
  isLegacyEvidenceKey,
  resolveEvidenceLinks,
  uploadsObjectKey,
} from './file-evidence-links.helper';
import {
  FileIngestState,
  LEGACY_PREINSPECTION_POLICY_VERSION,
  LEGACY_UNSCANNED_POLICY_VERSION,
} from './file-ingest-state';

/**
 * INV-STORAGE-006 read side: a domain read that already authorized its
 * resource may reach only the usable record bound to that resource (or its
 * uploader's pre-binding record) or a record-less key of the retired writer's
 * exact legacy shape. Nothing else is minted, and no path is ever returned.
 */
describe('file-evidence-links.helper', () => {
  const T = 'tenant-1';
  const SUB = 'sub-1';
  const binding = {
    entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
    entityId: SUB,
  };
  const ref = (over: Partial<EvidenceRef> = {}): EvidenceRef => ({
    locator: `${T}/assignment/2026/a.pdf`,
    binding,
    category: FileCategory.ASSIGNMENT,
    fileName: 'a.pdf',
    legacyPrefix: `${T}/submissions/${SUB}/`,
    ...over,
  });
  const record = (over: Record<string, unknown> = {}) => ({
    id: 'file-1',
    path: `${T}/assignment/2026/a.pdf`,
    file_name: 'a.pdf',
    category: 'assignment',
    ingest_state: FileIngestState.USABLE,
    entity_type: FileBindingType.ASSIGNMENT_SUBMISSION,
    entity_id: SUB,
    uploaded_by: 'student-user',
    deleted_at: null,
    ...over,
  });
  const prismaWith = (rows: unknown[]) => ({
    file_records: { findMany: jest.fn().mockResolvedValue(rows) },
  });
  const signer = () =>
    jest.fn(async (key: string) => `https://signed.example/${key}?token=t`);

  describe('uploadsObjectKey', () => {
    it('keeps a bare key and extracts the key from every uploads URL shape', () => {
      expect(uploadsObjectKey(`${T}/a b.pdf`)).toBe(`${T}/a b.pdf`);
      for (const shape of ['public/', 'sign/', '']) {
        expect(
          uploadsObjectKey(
            `https://p.supabase.co/storage/v1/object/${shape}uploads/${T}/documents/x%20y.pdf?token=1#f`,
          ),
        ).toBe(`${T}/documents/x y.pdf`);
      }
    });

    it('yields null for empty input, a foreign host/bucket URL and undecodable keys', () => {
      expect(uploadsObjectKey(null)).toBeNull();
      expect(uploadsObjectKey('   ')).toBeNull();
      expect(uploadsObjectKey('https://cdn.example.com/x.pdf')).toBeNull();
      expect(
        uploadsObjectKey(
          'https://p.supabase.co/storage/v1/object/public/other/t/x.pdf',
        ),
      ).toBeNull();
      expect(
        uploadsObjectKey(
          'https://p.supabase.co/storage/v1/object/public/uploads/%E0%A4%A',
        ),
      ).toBeNull();
      expect(
        uploadsObjectKey(
          'https://p.supabase.co/storage/v1/object/public/uploads/',
        ),
      ).toBeNull();
    });
  });

  describe('isLegacyEvidenceKey', () => {
    const prefix = `${T}/submissions/${SUB}/`;
    it('accepts exactly one name segment under the tenant-scoped writer prefix', () => {
      expect(isLegacyEvidenceKey(`${prefix}uuid-essay.pdf`, T, prefix)).toBe(
        true,
      );
    });

    it('refuses other resources, nested names, traversal, other tenants and malformed prefixes', () => {
      expect(
        isLegacyEvidenceKey(`${T}/submissions/sub-2/x.pdf`, T, prefix),
      ).toBe(false);
      expect(isLegacyEvidenceKey(`${prefix}a/b.pdf`, T, prefix)).toBe(false);
      expect(isLegacyEvidenceKey(prefix, T, prefix)).toBe(false);
      expect(isLegacyEvidenceKey(`${prefix}../x.pdf`, T, prefix)).toBe(false);
      expect(
        isLegacyEvidenceKey(`tenant-2/submissions/${SUB}/x.pdf`, T, prefix),
      ).toBe(false);
      expect(
        isLegacyEvidenceKey(`${prefix}x.pdf`, T, `tenant-2/submissions/`),
      ).toBe(false);
      expect(
        isLegacyEvidenceKey(`${prefix}x.pdf`, T, `${T}/submissions/${SUB}`),
      ).toBe(false);
      expect(isLegacyEvidenceKey(`${prefix}x.pdf`, T, null)).toBe(false);
      expect(isLegacyEvidenceKey(null, T, prefix)).toBe(false);
      expect(isLegacyEvidenceKey(`${prefix}x.pdf`, '', prefix)).toBe(false);
    });
  });

  describe('resolveEvidenceLinks', () => {
    it('mints for the usable record bound to this resource and never returns its path', async () => {
      const prisma = prismaWith([record()]);
      const sign = signer();
      const [link] = await resolveEvidenceLinks(prisma as never, sign, T, [
        ref(),
      ]);
      expect(link).toEqual({
        fileId: 'file-1',
        url: `https://signed.example/${T}/assignment/2026/a.pdf?token=t`,
        ingestState: FileIngestState.USABLE,
      });
      expect(Object.keys(link)).not.toContain('path');
      expect(sign).toHaveBeenCalledWith(
        `${T}/assignment/2026/a.pdf`,
        'a.pdf',
        'assignment',
      );
      expect(prisma.file_records.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: T, path: { in: [`${T}/assignment/2026/a.pdf`] } },
        }),
      );
    });

    it('never mints for a quarantined, scan-pending or rejected record', async () => {
      for (const state of [
        FileIngestState.QUARANTINED,
        FileIngestState.SCAN_PENDING,
        FileIngestState.REJECTED,
      ]) {
        const sign = signer();
        const [link] = await resolveEvidenceLinks(
          prismaWith([record({ ingest_state: state })]) as never,
          sign,
          T,
          [ref()],
        );
        expect(link).toEqual({
          fileId: 'file-1',
          url: null,
          ingestState: state,
        });
        expect(sign).not.toHaveBeenCalled();
      }
    });

    it('R-LL4: a pre-lifecycle row (legacy-preinspection, no scanned_at) is not served until a scan marks it usable', async () => {
      const legacy = (over: Record<string, unknown>) =>
        record({
          scan_policy_version: LEGACY_PREINSPECTION_POLICY_VERSION,
          scanned_at: null,
          ...over,
        });
      const sign = signer();
      const [queued] = await resolveEvidenceLinks(
        prismaWith([
          legacy({ ingest_state: FileIngestState.SCAN_PENDING }),
        ]) as never,
        sign,
        T,
        [ref()],
      );
      expect(queued).toEqual({
        fileId: 'file-1',
        url: null,
        ingestState: FileIngestState.SCAN_PENDING,
      });
      const [claimed] = await resolveEvidenceLinks(
        prismaWith([
          legacy({ ingest_state: FileIngestState.QUARANTINED }),
        ]) as never,
        sign,
        T,
        [ref()],
      );
      expect(claimed.url).toBeNull();
      expect(sign).not.toHaveBeenCalled();

      const [settled] = await resolveEvidenceLinks(
        prismaWith([
          legacy({
            ingest_state: FileIngestState.USABLE,
            scanned_at: new Date('2026-10-20T00:00:00Z'),
          }),
        ]) as never,
        sign,
        T,
        [ref()],
      );
      expect(settled.ingestState).toBe(FileIngestState.USABLE);
      expect(settled.url).toContain('https://signed.example/');
      expect(sign).toHaveBeenCalledTimes(1);
    });

    it('refuses a record bound to another resource, deleted, or unbound by someone else', async () => {
      const cases = [
        record({ entity_id: 'sub-OTHER' }),
        record({ entity_type: FileBindingType.ASSIGNMENT }),
        record({ deleted_at: new Date() }),
        record({ entity_type: null, entity_id: null }),
      ];
      for (const candidate of cases) {
        const sign = signer();
        const [link] = await resolveEvidenceLinks(
          prismaWith([candidate]) as never,
          sign,
          T,
          [ref({ uploaderId: 'teacher-user' })],
        );
        expect(link).toEqual({
          fileId: null,
          url: null,
          ingestState: 'unavailable',
        });
        expect(sign).not.toHaveBeenCalled();
      }
    });

    it("admits an unbound record confirmed by the business row's own uploader", async () => {
      const [link] = await resolveEvidenceLinks(
        prismaWith([
          record({
            entity_type: 'course',
            entity_id: null,
            uploaded_by: 'teacher-user',
          }),
        ]) as never,
        signer(),
        T,
        [ref({ uploaderId: 'teacher-user' })],
      );
      expect(link.ingestState).toBe(FileIngestState.USABLE);
      expect(link.url).toContain('signed.example');
    });

    it('serves a record-less key of the exact legacy shape, tagged with the legacy policy', async () => {
      const key = `${T}/submissions/${SUB}/uuid-old.pdf`;
      const sign = signer();
      const [link] = await resolveEvidenceLinks(
        prismaWith([]) as never,
        sign,
        T,
        [ref({ locator: key, fileName: 'old.pdf' })],
      );
      expect(link).toEqual({
        fileId: null,
        url: `https://signed.example/${key}?token=t`,
        ingestState: LEGACY_UNSCANNED_POLICY_VERSION,
      });
      expect(sign).toHaveBeenCalledWith(
        key,
        'old.pdf',
        FileCategory.ASSIGNMENT,
      );
    });

    it('refuses a record-less key outside the legacy shape, a foreign URL and an empty locator', async () => {
      const sign = signer();
      const links = await resolveEvidenceLinks(
        prismaWith([]) as never,
        sign,
        T,
        [
          ref({ locator: `${T}/chat_attachment/2026/someone-else.pdf` }),
          ref({ locator: `${T}/submissions/sub-OTHER/x.pdf` }),
          ref({ locator: 'https://evil.example/x.pdf' }),
          ref({ locator: null }),
          ref({ locator: `${T}/submissions/${SUB}/x.pdf`, legacyPrefix: null }),
        ],
      );
      for (const link of links) {
        expect(link).toEqual({
          fileId: null,
          url: null,
          ingestState: 'unavailable',
        });
      }
      expect(sign).not.toHaveBeenCalled();
    });

    it('never treats a key that HAS a record as legacy, even under the legacy prefix', async () => {
      const key = `${T}/submissions/${SUB}/uuid-old.pdf`;
      const sign = signer();
      const [link] = await resolveEvidenceLinks(
        prismaWith([
          record({ path: key, entity_id: 'sub-OTHER', ingest_state: 'usable' }),
        ]) as never,
        sign,
        T,
        [ref({ locator: key })],
      );
      expect(link.ingestState).toBe('unavailable');
      expect(sign).not.toHaveBeenCalled();
    });

    it('reports a null url when the provider cannot sign a usable object', async () => {
      const [link] = await resolveEvidenceLinks(
        prismaWith([record()]) as never,
        jest.fn().mockResolvedValue(undefined),
        T,
        [ref()],
      );
      expect(link).toEqual({
        fileId: 'file-1',
        url: null,
        ingestState: FileIngestState.USABLE,
      });
    });

    it('skips the lookup entirely when there are no keys or no tenant', async () => {
      const prisma = prismaWith([]);
      await resolveEvidenceLinks(prisma as never, signer(), T, [
        ref({ locator: null }),
      ]);
      await resolveEvidenceLinks(prisma as never, signer(), '', [ref()]);
      expect(prisma.file_records.findMany).not.toHaveBeenCalled();
    });
  });
});
