import { Logger, NotFoundException } from '@nestjs/common';
import {
  materialDownloadUrl,
  materialFileFields,
  materialLegacyPrefix,
  removeMaterialEvidence,
} from './material-evidence.helper';

/**
 * INV-STORAGE-006 for course materials: reads say only whether a file
 * exists, downloads mint only for the bound usable record (or a legacy key
 * of the retired writer), and deletes never purge another object.
 */
describe('material-evidence.helper', () => {
  const T = 't1';
  const material = (over: Record<string, unknown> = {}) => ({
    id: 'm1',
    tenant_id: T,
    title: 'Slides',
    file_url: 't1/document/2026/0f0e.pdf',
    external_url: null,
    uploaded_by: 'teacher-1',
    ...over,
  });

  describe('materialFileFields', () => {
    it('reports a stored key or uploads URL as has_file without returning it', () => {
      for (const file_url of [
        't1/document/2026/0f0e.pdf',
        'https://p.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/uuid-a.pdf',
      ]) {
        expect(materialFileFields({ file_url, external_url: null })).toEqual({
          file_url: null,
          has_file: true,
          external_url: null,
        });
      }
    });

    it('surfaces a foreign URL stored in file_url as the hyperlink it is', () => {
      expect(
        materialFileFields({
          file_url: 'https://www.youtube.com/watch?v=x',
          external_url: null,
        }),
      ).toEqual({
        file_url: null,
        has_file: false,
        external_url: 'https://www.youtube.com/watch?v=x',
      });
      // An explicit external_url wins over the misfiled one.
      expect(
        materialFileFields({
          file_url: 'https://cdn.example/x.pdf',
          external_url: 'https://kept.example',
        }).external_url,
      ).toBe('https://kept.example');
    });

    it('reports no file for an empty locator', () => {
      for (const file_url of [null, '', '   ']) {
        expect(materialFileFields({ file_url, external_url: null })).toEqual({
          file_url: null,
          has_file: false,
          external_url: null,
        });
      }
    });
  });

  describe('materialDownloadUrl', () => {
    const sign = jest.fn(async (key: string) => `https://signed/${key}`);
    const prismaWith = (rows: unknown[]) => ({
      file_records: { findMany: jest.fn().mockResolvedValue(rows) },
    });
    afterEach(() => sign.mockClear());

    it("admits the uploader's unbound pre-binding record", async () => {
      const prisma = prismaWith([
        {
          id: 'f1',
          path: 't1/document/2026/0f0e.pdf',
          file_name: 'slides.pdf',
          category: 'document',
          ingest_state: 'usable',
          entity_type: 'course',
          entity_id: null,
          uploaded_by: 'teacher-1',
          deleted_at: null,
        },
      ]);
      await expect(
        materialDownloadUrl(prisma as never, sign, material()),
      ).resolves.toBe('https://signed/t1/document/2026/0f0e.pdf');
    });

    it('refuses an unbound record of a different uploader', async () => {
      const prisma = prismaWith([
        {
          id: 'f1',
          path: 't1/document/2026/0f0e.pdf',
          file_name: 'x.pdf',
          category: 'document',
          ingest_state: 'usable',
          entity_type: null,
          entity_id: null,
          uploaded_by: 'someone-else',
          deleted_at: null,
        },
      ]);
      await expect(
        materialDownloadUrl(prisma as never, sign, material()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(sign).not.toHaveBeenCalled();
    });

    it('uses the exact tenant-scoped legacy writer prefix', () => {
      expect(materialLegacyPrefix(T)).toBe('t1/lms-materials/');
    });
  });

  describe('removeMaterialEvidence', () => {
    const logger = new Logger('material-evidence-spec');
    beforeEach(() => {
      jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
      jest.spyOn(logger, 'log').mockImplementation(() => undefined);
      jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    });
    afterEach(() => jest.restoreAllMocks());

    function harness(
      over: {
        retired?: number;
        record?: unknown;
        otherMaterial?: unknown;
      } = {},
    ) {
      const remove = jest.fn().mockResolvedValue({ error: null });
      return {
        remove,
        tx: {
          file_records: {
            updateMany: jest
              .fn()
              .mockResolvedValue({ count: over.retired ?? 0 }),
            findFirst: jest.fn().mockResolvedValue(over.record ?? null),
          },
          course_materials: {
            findFirst: jest.fn().mockResolvedValue(over.otherMaterial ?? null),
          },
        },
        deps: { client: { storage: { from: () => ({ remove }) } }, logger },
      };
    }

    /** The other-reference probe a legacy purge must pass first. */
    const otherMaterialProbe = (segment: string) => ({
      where: {
        tenant_id: T,
        id: { not: 'm1' },
        file_url: { contains: segment },
      },
      select: { id: true },
    });

    it('retires the bound record (or the uploader pre-binding one) without touching storage', async () => {
      const h = harness({ retired: 1 });
      await expect(
        removeMaterialEvidence(h.tx as never, h.deps, material()),
      ).resolves.toBe('retired');
      expect(h.tx.file_records.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [
              { entity_type: 'course_material', entity_id: 'm1' },
              { entity_id: null, uploaded_by: 'teacher-1' },
            ],
          }),
        }),
      );
      expect(h.remove).not.toHaveBeenCalled();
    });

    it('purges only a record-less key of the retired writer shape (URL or bare key)', async () => {
      const h = harness();
      await expect(
        removeMaterialEvidence(
          h.tx as never,
          h.deps,
          material({
            file_url:
              'https://p.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/uuid-a.pdf',
          }),
        ),
      ).resolves.toBe('purge-legacy');
      expect(h.remove).toHaveBeenCalledWith(['t1/lms-materials/uuid-a.pdf']);
      // Only after proving no other material of the tenant points at it.
      expect(h.tx.course_materials.findFirst).toHaveBeenCalledWith(
        otherMaterialProbe('uuid-a.pdf'),
      );
    });

    it.each([
      ['as a bare key', 't1/lms-materials/uuid-a.pdf'],
      [
        'as an uploads URL',
        'https://p.supabase.co/storage/v1/object/public/uploads/t1/lms-materials/uuid-a.pdf',
      ],
    ])(
      'keeps a legacy object another material still references (%s)',
      async (_label, file_url) => {
        const h = harness({ otherMaterial: { id: 'm2' } });
        await expect(
          removeMaterialEvidence(h.tx as never, h.deps, material({ file_url })),
        ).resolves.toBe('keep-bytes');
        expect(h.tx.course_materials.findFirst).toHaveBeenCalledWith(
          otherMaterialProbe('uuid-a.pdf'),
        );
        expect(h.remove).not.toHaveBeenCalled();
        expect(logger.warn).toHaveBeenCalledWith(
          expect.stringContaining('MATERIAL_BYTES_KEPT id="m1"'),
        );
      },
    );

    it.each([
      ['another object of the tenant', 't1/documents/uuid-medical.pdf'],
      ['a nested key under the legacy prefix', 't1/lms-materials/a/b.pdf'],
      ['another tenant', 't2/lms-materials/uuid-a.pdf'],
      ['a hyperlink', 'https://www.youtube.com/watch?v=x'],
    ])('keeps the bytes behind %s', async (_label, file_url) => {
      const h = harness();
      await expect(
        removeMaterialEvidence(h.tx as never, h.deps, material({ file_url })),
      ).resolves.toBe('keep-bytes');
      expect(h.remove).not.toHaveBeenCalled();
      // Not a legacy object: nothing to probe, nothing to purge.
      expect(h.tx.course_materials.findFirst).not.toHaveBeenCalled();
    });

    it('keeps bytes another canonical record owns', async () => {
      const h = harness({ record: { id: 'other' } });
      await expect(
        removeMaterialEvidence(
          h.tx as never,
          h.deps,
          material({ file_url: 't1/lms-materials/uuid-a.pdf' }),
        ),
      ).resolves.toBe('keep-bytes');
      expect(h.remove).not.toHaveBeenCalled();
    });
  });
});
