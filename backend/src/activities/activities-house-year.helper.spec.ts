import { NotFoundException } from '@nestjs/common';
import { housePointsYearWhere } from './activities-house-year.helper';
import { PrismaService } from '../prisma/prisma.service';

type PointRow = {
  id: string;
  academic_year_id: string | null;
  awarded_date: Date;
};
type Clause = {
  academic_year_id?: string | null;
  awarded_date?: { gte: Date; lte: Date };
};

const D = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const YEAR = {
  id: 'y1',
  start_date: D('2026-01-05'),
  end_date: D('2026-12-10'),
};

/** Evaluates the OR clauses the helper emits against in-memory rows. */
function matches(row: PointRow, clauses: Clause[]): boolean {
  return clauses.some((c) => {
    if (
      c.academic_year_id !== undefined &&
      row.academic_year_id !== c.academic_year_id
    ) {
      return false;
    }
    if (c.awarded_date) {
      const t = row.awarded_date.getTime();
      if (t < c.awarded_date.gte.getTime()) return false;
      if (t > c.awarded_date.lte.getTime()) return false;
    }
    return true;
  });
}

describe('housePointsYearWhere (ruling 3: awarded_date fallback)', () => {
  const findFirst = jest.fn();
  const prisma = { academic_years: { findFirst } } as unknown as PrismaService;

  beforeEach(() => findFirst.mockReset());

  it('counts stamped rows by id and unstamped rows by inclusive date window', async () => {
    findFirst.mockResolvedValue(YEAR);
    const where = await housePointsYearWhere(prisma, 't1', 'y1');
    const clauses = where.OR as Clause[];
    const rows: PointRow[] = [
      {
        id: 'stamped-in',
        academic_year_id: 'y1',
        awarded_date: D('2026-06-01'),
      },
      // Stamped for another year: never counted, even with an in-window date.
      {
        id: 'stamped-other',
        academic_year_id: 'y0',
        awarded_date: D('2026-06-01'),
      },
      {
        id: 'unstamped-start',
        academic_year_id: null,
        awarded_date: D('2026-01-05'),
      },
      {
        id: 'unstamped-end',
        academic_year_id: null,
        awarded_date: D('2026-12-10'),
      },
      {
        id: 'unstamped-before',
        academic_year_id: null,
        awarded_date: D('2026-01-04'),
      },
      {
        id: 'unstamped-after',
        academic_year_id: null,
        awarded_date: D('2026-12-11'),
      },
    ];
    expect(rows.filter((r) => matches(r, clauses)).map((r) => r.id)).toEqual([
      'stamped-in',
      'unstamped-start',
      'unstamped-end',
    ]);
  });

  it('looks the year up inside the tenant and 404s a foreign year', async () => {
    findFirst.mockResolvedValue(null);
    await expect(housePointsYearWhere(prisma, 't1', 'y9')).rejects.toThrow(
      NotFoundException,
    );
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'y9', tenant_id: 't1' },
      select: { id: true, start_date: true, end_date: true },
    });
  });

  it('adds no restriction without an academic year (all-time)', async () => {
    expect(await housePointsYearWhere(prisma, 't1')).toEqual({});
    expect(findFirst).not.toHaveBeenCalled();
  });
});
