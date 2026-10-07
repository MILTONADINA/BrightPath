import { InternalServerErrorException, Logger } from '@nestjs/common';
import {
  assignmentBinding,
  assignmentLegacyPrefix,
  evidenceFileViews,
  loadSubmissionEvidence,
  planEvidenceRemoval,
  removeAttachmentEvidence,
  submissionBinding,
  submissionEvidenceByParent,
  submissionLegacyPrefix,
} from './assignment-evidence.helper';
import { FileBindingType } from '../files/file-binding.helper';

/**
 * INV-STORAGE-006 for assignment evidence: exact legacy shapes, per-parent
 * read resolution, and the delete plan that never purges foreign bytes.
 */
describe('assignment-evidence.helper', () => {
  const T = 't1';
  const logger = new Logger('evidence-spec');
  beforeEach(() => {
    jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
    jest.spyOn(logger, 'log').mockImplementation(() => undefined);
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('names the exact retired-writer prefixes and bindings', () => {
    expect(assignmentLegacyPrefix(T, 'a1')).toBe('t1/assignments/a1/');
    expect(submissionLegacyPrefix(T, 's1')).toBe('t1/submissions/s1/');
    expect(assignmentBinding('a1')).toEqual({
      entityType: FileBindingType.ASSIGNMENT,
      entityId: 'a1',
    });
    expect(submissionBinding('s1')).toEqual({
      entityType: FileBindingType.ASSIGNMENT_SUBMISSION,
      entityId: 's1',
    });
  });

  describe('reads', () => {
    const sign = jest.fn(async (key: string) => `https://signed/${key}`);
    const prismaWith = (rows: unknown[]) => ({
      file_records: { findMany: jest.fn().mockResolvedValue(rows) },
    });

    it('resolves each submission row against its own submission and groups them', async () => {
      const prisma = prismaWith([]);
      const grouped = await submissionEvidenceByParent(
        prisma as never,
        sign,
        T,
        [
          {
            id: 'f1',
            submission_id: 's1',
            file_name: 'a.pdf',
            file_path: 't1/submissions/s1/uuid-a.pdf',
            file_size: 1,
            mime_type: 'application/pdf',
          },
          {
            id: 'f2',
            submission_id: 's2',
            file_name: 'b.pdf',
            // s1's legacy shape on an s2 row: never served for s2.
            file_path: 't1/submissions/s1/uuid-b.pdf',
            file_size: 2,
            mime_type: null,
          },
          {
            id: 'f3',
            submission_id: 's1',
            file_name: 'c.pdf',
            file_path: 't1/submissions/s1/uuid-c.pdf',
            file_size: null,
            mime_type: 'application/pdf',
          },
        ],
      );
      expect([...grouped.keys()]).toEqual(['s1', 's2']);
      expect(grouped.get('s1')!.map((v) => [v.id, v.ingestState])).toEqual([
        ['f1', 'legacy-preinspection-unscanned'],
        ['f3', 'legacy-preinspection-unscanned'],
      ]);
      expect(grouped.get('s2')).toEqual([
        {
          id: 'f2',
          fileId: null,
          name: 'b.pdf',
          url: null,
          type: '',
          size: 2,
          ingestState: 'unavailable',
        },
      ]);
    });

    it('loads nothing for no submissions', async () => {
      const prisma = {
        submission_files: { findMany: jest.fn() },
        file_records: { findMany: jest.fn() },
      };
      const loaded = await loadSubmissionEvidence(prisma as never, sign, T, []);
      expect(loaded.size).toBe(0);
      expect(prisma.submission_files.findMany).not.toHaveBeenCalled();
      expect(prisma.file_records.findMany).not.toHaveBeenCalled();
    });

    it('resolves assignment rows against the assignment binding', async () => {
      const prisma = prismaWith([
        {
          id: 'rec-1',
          path: 't1/assignment/2026/x.pdf',
          file_name: 'x.pdf',
          category: 'assignment',
          ingest_state: 'usable',
          entity_type: FileBindingType.ASSIGNMENT,
          entity_id: 'a1',
          uploaded_by: 'u1',
          deleted_at: null,
        },
      ]);
      const [view] = await evidenceFileViews(
        prisma as never,
        sign,
        T,
        'assignment',
        [
          {
            id: 'af-1',
            parentId: 'a1',
            file_name: 'x.pdf',
            file_path: 't1/assignment/2026/x.pdf',
            file_size: 5,
            mime_type: 'application/pdf',
          },
        ],
      );
      expect(view).toEqual({
        id: 'af-1',
        fileId: 'rec-1',
        name: 'x.pdf',
        url: 'https://signed/t1/assignment/2026/x.pdf',
        type: 'application/pdf',
        size: 5,
        ingestState: 'usable',
      });
    });
  });

  describe('planEvidenceRemoval', () => {
    const tx = (over: { retired?: number; record?: unknown } = {}) => ({
      file_records: {
        updateMany: jest.fn().mockResolvedValue({ count: over.retired ?? 0 }),
        findFirst: jest.fn().mockResolvedValue(over.record ?? null),
      },
    });
    const input = (key: string | null) => ({
      tenantId: T,
      key,
      binding: submissionBinding('s1'),
      legacyPrefix: submissionLegacyPrefix(T, 's1'),
    });

    it('retires the bound record and reports retired', async () => {
      const client = tx({ retired: 1 });
      await expect(
        planEvidenceRemoval(client as never, input('t1/assignment/2026/x.pdf')),
      ).resolves.toBe('retired');
      expect(client.file_records.findFirst).not.toHaveBeenCalled();
    });

    it('keeps bytes behind a key another record owns', async () => {
      await expect(
        planEvidenceRemoval(
          tx({ record: { id: 'other' } }) as never,
          input('t1/submissions/s1/uuid-x.pdf'),
        ),
      ).resolves.toBe('keep-bytes');
    });

    it('purges only a record-less key of the exact legacy shape', async () => {
      await expect(
        planEvidenceRemoval(
          tx() as never,
          input('t1/submissions/s1/uuid-x.pdf'),
        ),
      ).resolves.toBe('purge-legacy');
      for (const key of [
        't1/submissions/s2/uuid-x.pdf',
        't2/submissions/s1/uuid-x.pdf',
        't1/submissions/s1/nested/x.pdf',
        't1/chat_attachment/2026/x.pdf',
      ]) {
        await expect(
          planEvidenceRemoval(tx() as never, input(key)),
        ).resolves.toBe('keep-bytes');
      }
    });

    it('treats a row with no key as nothing to purge', async () => {
      const client = tx();
      await expect(
        planEvidenceRemoval(client as never, input(null)),
      ).resolves.toBe('keep-bytes');
      expect(client.file_records.findFirst).not.toHaveBeenCalled();
    });

    it('keeps a legacy object another business row still references, asking only right before a purge', async () => {
      const key = 't1/submissions/s1/uuid-x.pdf';
      const referenced = jest.fn().mockResolvedValue(true);
      await expect(
        planEvidenceRemoval(tx() as never, {
          ...input(key),
          referencedElsewhere: referenced,
        }),
      ).resolves.toBe('keep-bytes');
      expect(referenced).toHaveBeenCalledWith(key);

      const unreferenced = jest.fn().mockResolvedValue(false);
      await expect(
        planEvidenceRemoval(tx() as never, {
          ...input(key),
          referencedElsewhere: unreferenced,
        }),
      ).resolves.toBe('purge-legacy');

      // Not the legacy shape, or owned by a record: never asked.
      const notAsked = jest.fn().mockResolvedValue(false);
      await planEvidenceRemoval(tx() as never, {
        ...input('t1/chat_attachment/2026/x.pdf'),
        referencedElsewhere: notAsked,
      });
      await planEvidenceRemoval(tx({ record: { id: 'other' } }) as never, {
        ...input(key),
        referencedElsewhere: notAsked,
      });
      expect(notAsked).not.toHaveBeenCalled();
    });
  });

  describe('removeAttachmentEvidence', () => {
    function harness(over: { retired?: number; removeError?: unknown } = {}) {
      const remove = jest
        .fn()
        .mockResolvedValue({ error: over.removeError ?? null });
      const prisma: any = {
        file_records: {
          updateMany: jest.fn().mockResolvedValue({ count: over.retired ?? 0 }),
          findFirst: jest.fn().mockResolvedValue(null),
        },
        submission_files: { deleteMany: jest.fn() },
        assignment_files: { deleteMany: jest.fn() },
      };
      prisma.$transaction = jest.fn(
        (fn: (tx: unknown) => unknown, _opts?: unknown) => fn(prisma),
      );
      return {
        prisma,
        remove,
        deps: { client: { storage: { from: () => ({ remove }) } }, logger },
      };
    }

    it('retires + deletes in one transaction with no storage call', async () => {
      const h = harness({ retired: 1 });
      await expect(
        removeAttachmentEvidence(h.prisma, h.deps, {
          table: 'submission_files',
          rowId: 'sf1',
          tenantId: T,
          key: 't1/assignment/2026/x.pdf',
          binding: submissionBinding('s1'),
          legacyPrefix: submissionLegacyPrefix(T, 's1'),
        }),
      ).resolves.toBe('retired');
      expect(h.remove).not.toHaveBeenCalled();
      expect(h.prisma.submission_files.deleteMany).toHaveBeenCalledWith({
        where: { id: 'sf1', tenant_id: T },
      });
      expect(h.prisma.$transaction).toHaveBeenCalledTimes(1);
    });

    it('purges a legacy object first and rolls the row delete back when the purge fails', async () => {
      const h = harness({ removeError: { message: 'bucket down' } });
      await expect(
        removeAttachmentEvidence(h.prisma, h.deps, {
          table: 'assignment_files',
          rowId: 'af1',
          tenantId: T,
          key: 't1/assignments/a1/uuid-x.pdf',
          binding: assignmentBinding('a1'),
          legacyPrefix: assignmentLegacyPrefix(T, 'a1'),
        }),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(h.remove).toHaveBeenCalledWith(['t1/assignments/a1/uuid-x.pdf']);
      expect(h.prisma.assignment_files.deleteMany).not.toHaveBeenCalled();
    });

    it('purges a legacy object then deletes the row', async () => {
      const h = harness();
      await expect(
        removeAttachmentEvidence(h.prisma, h.deps, {
          table: 'assignment_files',
          rowId: 'af1',
          tenantId: T,
          key: 't1/assignments/a1/uuid-x.pdf',
          binding: assignmentBinding('a1'),
          legacyPrefix: assignmentLegacyPrefix(T, 'a1'),
        }),
      ).resolves.toBe('purge-legacy');
      expect(h.remove.mock.invocationCallOrder[0]).toBeLessThan(
        h.prisma.assignment_files.deleteMany.mock.invocationCallOrder[0],
      );
    });
  });
});
