import { ConflictException, PayloadTooLargeException } from '@nestjs/common';
import { TvetLogbookService } from './tvet-logbook.service';
import { LOGBOOK_ENTRIES_MAX } from './tvet-logbook-read.helper';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Two defects on the industry-attachment logbook, both about telling the truth
 * about state the system holds:
 *
 *  - INV-CONC-001 — approval rebuilt the whole `supervisor_comments` column
 *    from a snapshot and wrote it back keyed on `{ id }` alone, so a
 *    supervisor's written assessment saved in the meantime was destroyed.
 *  - INV-TRUTH-004 — the logbook read was capped at 100 rows newest-first and
 *    the only consumer sums/counts it as the whole logbook.
 */
describe('TVET logbook integrity', () => {
  const tenantId = 'tenant-a';
  let prisma: {
    attachment_logbooks: {
      findFirst: jest.Mock;
      findMany: jest.Mock;
      update: jest.Mock;
    };
  };
  let service: TvetLogbookService;

  /** Prisma's "no row matched the where" — here it means the CAS lost. */
  const casMiss = () =>
    Object.assign(new Error('no row matched'), {
      code: 'P2025',
    });

  beforeEach(() => {
    prisma = {
      attachment_logbooks: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
      },
    };
    service = new TvetLogbookService(prisma as unknown as PrismaService);
  });

  describe('approveLogbookEntry — INV-CONC-001 compare-and-set', () => {
    it('keys the UPDATE on the prose it read, not on the id alone', async () => {
      const prior = 'Week 3: strong lathe technique, PPE discipline improving.';
      prisma.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: prior,
      });
      prisma.attachment_logbooks.update.mockResolvedValue({ id: 'lb-1' });

      await service.approveLogbookEntry('lb-1', 'approver-1', tenantId);

      // Only the database may serialize: the write must not match a row whose
      // supervisor_comments moved since the read.
      expect(prisma.attachment_logbooks.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'lb-1',
            tenant_id: tenantId,
            supervisor_comments: prior,
          },
        }),
      );
    });

    it('compare-and-sets an unapproved entry on IS NULL', async () => {
      prisma.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: null,
      });
      prisma.attachment_logbooks.update.mockResolvedValue({ id: 'lb-1' });

      await service.approveLogbookEntry('lb-1', 'approver-1', tenantId);

      const where = prisma.attachment_logbooks.update.mock.calls[0][0].where;
      expect(where.supervisor_comments).toBeNull();
    });

    // THE DATA-LOSS TRIGGER: a supervisor PATCHes their assessment onto the
    // entry while an approver POSTs Approve. The approver's snapshot is stale.
    it('never writes back prose that was superseded mid-approval', async () => {
      const stale = '';
      const justSaved =
        'Week 3 assessment: competent on the lathe, must improve PPE discipline.';
      prisma.attachment_logbooks.findFirst
        .mockResolvedValueOnce({ id: 'lb-1', supervisor_comments: stale })
        .mockResolvedValueOnce({ id: 'lb-1', supervisor_comments: justSaved });
      prisma.attachment_logbooks.update
        .mockRejectedValueOnce(casMiss())
        .mockResolvedValueOnce({ id: 'lb-1' });

      await service.approveLogbookEntry('lb-1', 'approver-1', tenantId);

      expect(prisma.attachment_logbooks.update).toHaveBeenCalledTimes(2);
      const written =
        prisma.attachment_logbooks.update.mock.calls[1][0].data
          .supervisor_comments;
      // The assessment survives, under the approval stamp the portal reads.
      expect(written).toBe(`Approved by approver-1\n\n${justSaved}`);
      expect(written.startsWith('Approved by approver-1')).toBe(true);
    });

    it('fails closed with 409 when the row keeps moving under the write', async () => {
      prisma.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: 'in flux',
      });
      prisma.attachment_logbooks.update.mockRejectedValue(casMiss());

      await expect(
        service.approveLogbookEntry('lb-1', 'approver-1', tenantId),
      ).rejects.toBeInstanceOf(ConflictException);
      // Bounded: it retries once and then reports, never spins.
      expect(prisma.attachment_logbooks.update).toHaveBeenCalledTimes(2);
    });

    it('propagates a non-CAS database failure instead of swallowing it', async () => {
      prisma.attachment_logbooks.findFirst.mockResolvedValue({
        id: 'lb-1',
        supervisor_comments: null,
      });
      prisma.attachment_logbooks.update.mockRejectedValue(
        new Error('connection reset'),
      );

      await expect(
        service.approveLogbookEntry('lb-1', 'approver-1', tenantId),
      ).rejects.toThrow('connection reset');
      expect(prisma.attachment_logbooks.update).toHaveBeenCalledTimes(1);
    });
  });

  describe('findLogbookEntries — INV-TRUTH-004 completeness', () => {
    /** A DB that HONOURS `take`, so a cap really does truncate the answer. */
    const seedEntries = (count: number) => {
      const rows = Array.from({ length: count }, (_, i) => ({
        id: `lb-${i}`,
        hours_worked: 8,
        supervisor_comments: 'Approved by supervisor-1',
      }));
      prisma.attachment_logbooks.findMany.mockImplementation(
        ({ take }: { take: number }) => Promise.resolve(rows.slice(0, take)),
      );
      return rows;
    };

    it('returns the whole logbook, so the derived totals are the real ones', async () => {
      // A year-long industrial attachment: ~250 daily entries at 8h each.
      seedEntries(250);

      const entries = await service.findLogbookEntries('att-1', tenantId);

      expect(entries).toHaveLength(250);
      // The four figures the portal derives from this array.
      const totalHours = entries.reduce(
        (sum, entry) =>
          sum + ((entry as { hours_worked: number }).hours_worked ?? 0),
        0,
      );
      expect(totalHours).toBe(2000);
      expect(
        prisma.attachment_logbooks.findMany.mock.calls[0][0].take,
      ).toBeGreaterThan(250);
    });

    it('keeps the tenant scope while lifting the cap', async () => {
      seedEntries(1);

      await service.findLogbookEntries('att-b', tenantId);

      expect(prisma.attachment_logbooks.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { attachment_id: 'att-b', tenant_id: tenantId },
        }),
      );
    });

    it('fails closed past the ceiling rather than truncating in silence', async () => {
      seedEntries(LOGBOOK_ENTRIES_MAX + 1);

      await expect(
        service.findLogbookEntries('att-1', tenantId),
      ).rejects.toBeInstanceOf(PayloadTooLargeException);
    });

    it('returns exactly the ceiling without complaint', async () => {
      seedEntries(LOGBOOK_ENTRIES_MAX);

      await expect(
        service.findLogbookEntries('att-1', tenantId),
      ).resolves.toHaveLength(LOGBOOK_ENTRIES_MAX);
    });
  });
});
