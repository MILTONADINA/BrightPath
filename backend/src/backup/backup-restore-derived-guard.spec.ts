import { assertNoDerivedRows } from './backup-restore-derived-guard';

const TENANT = '11111111-1111-4111-8111-111111111111';
const holding = (term: unknown, subject: unknown) => ({
  terms: { findFirst: jest.fn().mockResolvedValue(term) },
  subjects: { findFirst: jest.fn().mockResolvedValue(subject) },
});

describe('BM-085 restore refuses to rewrite a derived row', () => {
  it.each([
    ['terms', ['terms'], { id: 't' }, null],
    ['the years its terms hang from', ['academic_years'], { id: 't' }, null],
    ['subjects', ['subjects'], null, { id: 's' }],
  ])('refuses replacing %s', async (_, targets, term, subject) => {
    const tx = holding(term, subject);
    await expect(
      assertNoDerivedRows(tx as never, TENANT, targets),
    ).rejects.toMatchObject({ response: { code: 'ACADEMIC.ROW_DERIVED' } });
  });

  it('reads only the tables the restore rewrites, in the caller tenant', async () => {
    const tx = holding({ id: 't' }, null);
    await expect(
      assertNoDerivedRows(tx as never, TENANT, ['departments', 'subjects']),
    ).resolves.toBeUndefined();
    expect(tx.terms.findFirst).not.toHaveBeenCalled();
    expect(tx.subjects.findFirst).toHaveBeenCalledWith({
      where: { tenant_id: TENANT, source_subject_key: { not: null } },
      select: { id: true },
    });
  });
});
