import { ConflictException } from '@nestjs/common';
import { dedupeOrCreateAssessment } from './assessment-tenant-guard';

/**
 * Adjudication repro (INV-CONC-006 falsifier: "acknowledging an unequal
 * natural-key collision as replayed"; cycle-1 r1, cycle-2 r1/r4).
 * A POST whose natural key matches an existing row but whose max_marks differs
 * is answered with the existing row (201), so the caller's 50-mark request is
 * silently recorded as the 100-mark assessment.
 */
describe('create natural-key collision with an unequal payload (repro)', () => {
  it('rejects with a typed conflict instead of returning the prior row', async () => {
    const existing = {
      id: 'a1',
      tenant_id: 't1',
      name: 'Midterm',
      subject_id: 's1',
      class_section_id: 'c1',
      term_id: 'term1',
      max_marks: 100,
    };
    const tx = {
      assessments: {
        findFirst: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
          'id' in where ? { ...existing } : { id: 'a1' },
        ),
        create: jest.fn(),
      },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $executeRaw: jest.fn().mockResolvedValue(0),
    };
    const prisma = {
      $transaction: jest.fn(async (cb: (client: unknown) => unknown) => cb(tx)),
    } as never;

    await expect(
      dedupeOrCreateAssessment(prisma, 't1', 'c1', {
        name: 'Midterm',
        subject_id: 's1',
        term_id: 'term1',
        max_marks: 50,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(tx.assessments.create).not.toHaveBeenCalled();
  });
});
