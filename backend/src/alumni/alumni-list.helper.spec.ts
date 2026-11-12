import {
  assertPrecisionAllowed as f49AssertPrecisionAllowed,
  projectGeography as f49ProjectGeography,
} from '../alumni-outcomes/alumni-geography.helper';
import { totalDisclosable as f49TotalDisclosable } from '../alumni-outcomes/alumni-outcome-suppression.helper';
import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { listAlumniPage } from './alumni-list.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };

describe('listAlumniPage', () => {
  const findMany = jest.fn();
  const prisma = { alumni: { findMany } } as unknown as PrismaService;

  beforeEach(() => jest.clearAllMocks());

  it('returns an advancing cursor instead of silently dropping row 101', async () => {
    findMany.mockResolvedValue([
      { id: 'id-z-tag', graduation_year: 2026 },
      { id: 'id-y-tag', graduation_year: 2026 },
      { id: 'id-x-overflow-tag', graduation_year: 2025 },
    ]);

    const first = await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
    });

    expect(first.data).not.toHaveLength(0);
    expect(first.data.map((row) => row.id)).toEqual(['id-z-tag', 'id-y-tag']);
    expect(first.meta).toMatchObject({ limit: 2, hasMore: true });
    expect(first.meta.nextCursor).toEqual(expect.any(String));
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: 'tenant-tag' },
        orderBy: [{ graduation_year: 'desc' }, { id: 'desc' }],
        take: 3,
      }),
    );

    findMany.mockResolvedValueOnce([]);
    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
      after: first.meta.nextCursor!,
    });
    expect(findMany.mock.calls[1][0].where.AND).toEqual([
      {
        OR: [
          { graduation_year: { lt: 2026 } },
          { graduation_year: 2026, id: { lt: 'id-y-tag' } },
        ],
      },
    ]);
  });

  it('preserves a complete final page with explicit terminal metadata', async () => {
    findMany.mockResolvedValue([
      { id: 'first-legitimate-tag', graduation_year: 2024 },
      { id: 'second-legitimate-tag', graduation_year: 2023 },
    ]);

    const page = await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      limit: 2,
    });

    expect(page.data).not.toHaveLength(0);
    expect(page.data.map((row) => row.id)).toEqual([
      'first-legitimate-tag',
      'second-legitimate-tag',
    ]);
    expect(page.meta).toEqual({
      limit: 2,
      hasMore: false,
      nextCursor: null,
    });
    expect(findMany.mock.calls[0][0].take).toBe(3);
  });

  it('rejects malformed cursors rather than repeating the first page', async () => {
    await expect(
      listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
        after: 'not-a-cursor',
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(findMany).not.toHaveBeenCalled();
  });

  it('searches the displayed student identity, including a full name', async () => {
    findMany.mockResolvedValue([]);

    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      search: 'John Doe',
    });

    const where = findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('tenant-tag');
    expect(where.AND).toHaveLength(2);
    expect(where.AND[0]).toEqual({
      OR: [
        {
          students: {
            is: {
              OR: [
                { first_name: { contains: 'John', mode: 'insensitive' } },
                { last_name: { contains: 'John', mode: 'insensitive' } },
                {
                  admission_number: {
                    contains: 'John',
                    mode: 'insensitive',
                  },
                },
              ],
            },
          },
        },
      ],
    });
    expect(where.AND[1].OR[0].students.is.OR[0].first_name.contains).toBe(
      'Doe',
    );
  });

  it('graph-alumni-directory-mentorship FR-002 never matches a contact point (current_email)', async () => {
    findMany.mockResolvedValue([]);

    await listAlumniPage(prisma, 'tenant-tag', TENANT_WIDE, {
      search: 'grad@example.com',
    });

    const where = findMany.mock.calls[0][0].where;
    expect(JSON.stringify(where)).not.toContain('current_email');
    expect(JSON.stringify(where)).not.toContain('current_phone');
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0728-AC-001 refuses a precise person map from consented country data and applies minimum cohort controls including intersecting filters', () => {
    // A precise person map, a city map or a region answer from country-only consent is refused.
    for (const [level, consent] of [
      ['PRECISE', 'COUNTRY'],
      ['PRECISE', 'PRECISE'],
      ['CITY', 'CITY'],
      ['REGION', 'COUNTRY'],
    ] as const) {
      expect(() => f49AssertPrecisionAllowed(level, consent)).toThrow(
        expect.objectContaining({ code: 'ALUMNI.GEOGRAPHY.PRECISION_REFUSED' }),
      );
    }
    expect(() => f49AssertPrecisionAllowed('COUNTRY', 'COUNTRY')).not.toThrow();
    expect(() => f49AssertPrecisionAllowed('COUNTRY', null)).toThrow();

    // Each single filter is large, but the intersection (country x industry) is small.
    expect(f49TotalDisclosable(40)).toBe(true);
    const intersected = f49ProjectGeography('COUNTRY', null, [
      { region_code: 'KE', count: 5 },
      { region_code: 'UG', count: 2 },
    ]);
    expect(intersected).toEqual({ level: 'COUNTRY', as_of: null, regions: [], total: null, person_markers: [] });
    const partial = f49ProjectGeography('COUNTRY', null, [
      { region_code: 'KE', count: 25 },
      { region_code: 'RW', count: 1 },
      { region_code: 'UG', count: 12 },
    ]);
    expect(partial.regions.filter((r) => r.suppressed).map((r) => r.key).sort()).toEqual(['RW', 'UG']);
    expect(partial.person_markers).toEqual([]);
  });
});
