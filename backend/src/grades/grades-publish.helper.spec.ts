import { publishGradeCas, publishGradesBulkCas } from './grades-publish.helper';
import { AuditService } from '../audit/audit.service';

// R44: publish must not overwrite verification provenance of an already-verified
// grade — the verified_at:null CAS makes a re-publish a no-op that preserves the
// original verifier/timestamp.
describe('grades-publish.helper (R44 — verification provenance immutability)', () => {
  const audit = { log: jest.fn() } as unknown as AuditService;
  afterEach(() => jest.clearAllMocks());

  describe('publishGradeCas', () => {
    it('sets verified_by/at with a verified_at:null CAS and audits on first publish', async () => {
      const prisma = {
        grades: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      } as never;
      await publishGradeCas(prisma, audit, 'g1', 't1', 'teacher1');
      const call = (prisma as any).grades.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({
        id: 'g1',
        tenant_id: 't1',
        deleted_at: null,
        verified_at: null,
      });
      expect(call.data.verified_by).toBe('teacher1');
      expect(audit.log).toHaveBeenCalledTimes(1);
    });

    it('is an idempotent no-op (no audit) when the grade is already verified (count 0)', async () => {
      const prisma = {
        grades: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      } as never;
      await publishGradeCas(prisma, audit, 'g1', 't1', 'other');
      expect(audit.log).not.toHaveBeenCalled();
    });
  });

  describe('publishGradesBulkCas', () => {
    it('skips already-verified grades via verified_at:null in the WHERE', async () => {
      const prisma = {
        grades: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      } as never;
      await publishGradesBulkCas(prisma, audit, ['a', 'b'], 't1', 'teacher1');
      const call = (prisma as any).grades.updateMany.mock.calls[0][0];
      expect(call.where.verified_at).toBeNull();
      expect(call.where.id).toEqual({ in: ['a', 'b'] });
    });
  });

  // Moved from grades-convergence.repro.spec.ts; assertions unchanged.
  // Clause: INV-CONC-044 (a state-change audit is written only after the change commits).
  describe('grades-publish.helper.ts:48 publish-bulk audits only a committed CAS', () => {
    it('writes no publish audit when the compare-and-set throws', async () => {
      const prisma = {
        grades: {
          updateMany: jest.fn().mockRejectedValue(new Error('db down')),
        },
      } as never;
      await expect(
        publishGradesBulkCas(prisma, audit, ['g1'], 't1', 'u1'),
      ).rejects.toThrow('db down');
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('writes no publish audit when the compare-and-set changes zero rows', async () => {
      const prisma = {
        grades: { updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
      } as never;
      await publishGradesBulkCas(prisma, audit, ['g1'], 't1', 'u1');
      expect(audit.log).not.toHaveBeenCalled();
    });

    it('control: a compare-and-set that changes rows writes one publish audit', async () => {
      const prisma = {
        grades: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
      } as never;
      await publishGradesBulkCas(prisma, audit, ['g1', 'g2'], 't1', 'u1');
      expect(audit.log).toHaveBeenCalledTimes(1);
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'UPDATE',
          resourceId: 'bulk',
          userId: 'u1',
        }),
      );
    });
  });
});
