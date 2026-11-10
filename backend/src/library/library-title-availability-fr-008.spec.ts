import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { LibraryTitlesService } from './library-titles.service';
import { withDerivedAvailability } from './library-title-availability.helper';

const TENANT = 'a0000000-0000-4000-8000-000000000001';
const SCHOOL = 'b0000000-0000-4000-8000-000000000001';
const TITLE_1 = 'c0000000-0000-4000-8000-000000000001';
const TITLE_2 = 'c0000000-0000-4000-8000-000000000002';
const ACTOR = 'd0000000-0000-4000-8000-000000000001';

function prismaWith(queryRaw: jest.Mock): PrismaService {
  // Only the delegates these paths read are present on the stub.
  return Object.assign(Object.create(PrismaService.prototype), {
    $queryRaw: queryRaw,
  });
}

/**
 * FR-008 (BP-LIBRARY-CUSTODY-001). A title's availability is derived from its
 * copies, open loans and active reservations in one scoped read; it is never a
 * typed counter on the title.
 */
describe('FR-008 title availability is derived from copies, loans and reservations', () => {
  it('FR-008 attaches copies_total and copies_available from the derived read and zeros for a title with no copy', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { title_id: TITLE_1, copies_total: 3, copies_available: 1 },
      ]);
    const titles = [
      { id: TITLE_1, organization_id: SCHOOL, title: 'Atlas' },
      { id: TITLE_2, organization_id: SCHOOL, title: 'Biology' },
    ];
    const out = await withDerivedAvailability(
      prismaWith(queryRaw),
      TENANT,
      titles,
    );
    expect(out).toEqual([
      { ...titles[0], copies_total: 3, copies_available: 1 },
      { ...titles[1], copies_total: 0, copies_available: 0 },
    ]);
  });

  it('FR-008 the derivation reads only the caller tenant, only live copies and excludes open loans and unexpired reservations', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await withDerivedAvailability(prismaWith(queryRaw), TENANT, [
      { id: TITLE_1, organization_id: SCHOOL },
    ]);
    const query = queryRaw.mock.calls[0][0] as Prisma.Sql;
    expect(query.values).toEqual(expect.arrayContaining([TENANT, TITLE_1]));
    const text = query.sql.replace(/\s+/g, ' ');
    expect(text).toContain('c.tenant_id = ?::uuid');
    expect(text).toContain('c.retired_at IS NULL');
    expect(text).toContain("c.status = 'available'");
    expect(text).toContain('b.returned_date IS NULL');
    expect(text).toContain("r.status = 'active'");
    expect(text).toContain('r.expiry_date > now()');
    expect(text).toContain('t.organization_id = c.organization_id');
    expect(text).not.toMatch(/available_copies|total_copies/);
  });

  it('FR-008 an empty page reads nothing', async () => {
    const queryRaw = jest.fn();
    await expect(
      withDerivedAvailability(prismaWith(queryRaw), TENANT, []),
    ).resolves.toEqual([]);
    expect(queryRaw).not.toHaveBeenCalled();
  });

  it('FR-008 the title read route returns the derived availability and a foreign title stays absent', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([
        { title_id: TITLE_1, copies_total: 2, copies_available: 2 },
      ]);
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: TITLE_1,
        organization_id: SCHOOL,
        title: 'Atlas',
      })
      .mockResolvedValueOnce(null);
    const prisma = Object.assign(prismaWith(queryRaw), {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: SCHOOL }]),
      },
      library_titles: { findFirst },
    });
    const service = new LibraryTitlesService(prisma);
    await expect(
      service.getTitle(TITLE_1, TENANT, ACTOR),
    ).resolves.toMatchObject({
      id: TITLE_1,
      copies_total: 2,
      copies_available: 2,
    });
    await expect(
      service.getTitle(TITLE_2, TENANT, ACTOR),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
    });
  });
});
