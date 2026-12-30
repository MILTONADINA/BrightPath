import { NotFoundException } from '@nestjs/common';
import { assertTimetableFksInTenant } from './timetable-tenant-guard';

describe('assertTimetableFksInTenant', () => {
  const years = { findFirst: jest.fn() };
  const terms = { findFirst: jest.fn() };
  const prisma = { academic_years: years, terms } as never;
  beforeEach(() => {
    jest.resetAllMocks();
    years.findFirst.mockResolvedValue({ id: 'ay' });
    terms.findFirst.mockResolvedValue({ id: 'tm' });
  });

  it('checks both foreign keys against the tenant', async () => {
    await expect(
      assertTimetableFksInTenant(prisma, 't1', {
        academic_year_id: 'ay',
        term_id: 'tm',
      }),
    ).resolves.toBeUndefined();
    expect(years.findFirst).toHaveBeenCalledWith({
      where: { id: 'ay', tenant_id: 't1' },
      select: { id: true },
    });
    expect(terms.findFirst).toHaveBeenCalledWith({
      where: { id: 'tm', tenant_id: 't1' },
      select: { id: true },
    });
  });

  it('accepts update-style { set } operations and skips unset or null fields', async () => {
    await assertTimetableFksInTenant(prisma, 't1', {
      academic_year_id: { set: 'ay2' },
      term_id: undefined,
    });
    expect(years.findFirst.mock.calls[0][0].where.id).toBe('ay2');
    expect(terms.findFirst).not.toHaveBeenCalled();
    await assertTimetableFksInTenant(prisma, 't1', {
      term_id: { set: 5 as never },
    });
    expect(years.findFirst).toHaveBeenCalledTimes(1);
    expect(terms.findFirst).not.toHaveBeenCalled();
  });

  it('404s a foreign academic year', async () => {
    years.findFirst.mockResolvedValue(null);
    await expect(
      assertTimetableFksInTenant(prisma, 't1', { academic_year_id: 'ay' }),
    ).rejects.toThrow(new NotFoundException('Academic year not found'));
  });

  it('404s a foreign term', async () => {
    terms.findFirst.mockResolvedValue(null);
    await expect(
      assertTimetableFksInTenant(prisma, 't1', { term_id: 'tm' }),
    ).rejects.toThrow(new NotFoundException('Term not found'));
  });
});
