import { PrismaService } from '../prisma/prisma.service';
import { UniversityStructurePagesService } from './university-structure-pages.service';

describe('UniversityStructurePagesService W010', () => {
  it('exposes a 101st faculty through continuation metadata', async () => {
    const faculties = Array.from({ length: 101 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      faculty_name: `Faculty Tagged ${index + 1}`,
      faculty_code: `F${index + 1}`,
      is_active: true,
      dean_id: null,
      description: null,
      established_year: null,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      staff: null,
    }));
    const prisma = {
      faculties: {
        findMany: jest.fn().mockResolvedValue(faculties),
        count: jest.fn().mockResolvedValue(101),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.faculties('tenant-tagged', { limit: 100 });

    expect(page.items).toHaveLength(100);
    expect(page.items[0]?.name).toBe('Faculty Tagged 1');
    expect(page.pageInfo).toEqual({
      hasMore: true,
      nextCursor: faculties[99].id,
      total: 101,
    });
  });

  it('exposes a 101st department through continuation metadata', async () => {
    const departments = Array.from({ length: 101 }, (_, index) => ({
      id: `10000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      name: `Department Tagged ${index + 1}`,
      code: `D${index + 1}`,
      description: null,
      faculty_id: 'faculty-tagged',
      chair_id: null,
      is_active: true,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      faculties: { faculty_name: 'Faculty Tagged' },
      users_academic_departments_chair_idTousers: null,
    }));
    const prisma = {
      academic_departments: {
        findMany: jest.fn().mockResolvedValue(departments),
        count: jest.fn().mockResolvedValue(101),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.departments('tenant-tagged', { limit: 100 });

    expect(page.items).toHaveLength(100);
    expect(page.items[0]?.faculty).toEqual({ name: 'Faculty Tagged' });
    expect(page.pageInfo).toEqual({
      hasMore: true,
      nextCursor: departments[99].id,
      total: 101,
    });
  });

  it('preserves a complete one-row faculty page', async () => {
    const row = {
      id: '00000000-0000-4000-8000-000000000777',
      faculty_name: 'Only Tagged Faculty',
      faculty_code: 'ONLY',
      is_active: true,
      dean_id: null,
      description: null,
      established_year: null,
      created_at: new Date('2026-08-17T00:00:00.000Z'),
      updated_at: new Date('2026-08-17T00:00:00.000Z'),
      staff: null,
    };
    const prisma = {
      faculties: {
        findMany: jest.fn().mockResolvedValue([row]),
        count: jest.fn().mockResolvedValue(1),
      },
    } as unknown as PrismaService;
    const service = new UniversityStructurePagesService(prisma);

    const page = await service.faculties('tenant-tagged', {});

    expect(page.items).toHaveLength(1);
    expect(page.items[0]?.id).toBe(row.id);
    expect(page.pageInfo).toEqual({
      hasMore: false,
      nextCursor: null,
      total: 1,
    });
  });
});
