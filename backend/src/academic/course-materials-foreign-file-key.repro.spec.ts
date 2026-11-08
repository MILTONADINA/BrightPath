import { Test, TestingModule } from '@nestjs/testing';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

/**
 * Reproduction (candidate c1r2, INV-STORAGE-003): a teacher can persist a
 * client-chosen file_path as course_materials.file_url, and remove() then
 * purges that storage key even though the caller never uploaded it.
 *
 * Fixtures are filtered by the real `where` clause so the assertions depend on
 * tenant/owner predicates, not on call shapes.
 */

const TENANT = 'tenant-1';
const VICTIM_UPLOADER = 'user-owner';
const ATTACKER = 'user-attacker';
const VICTIM_KEY = `${TENANT}/lms-materials/victim-uuid-syllabus.pdf`;

const storageRemove = jest.fn().mockResolvedValue({ data: [{}], error: null });
const mockSupabase = {
  getClient: () => ({ storage: { from: () => ({ remove: storageRemove }) } }),
};

type Row = {
  id: string;
  tenant_id: string;
  organization_id: string;
  uploaded_by: string;
  file_url: string | null;
};

describe('CourseMaterialsService foreign file_url (repro c1r2)', () => {
  let service: CourseMaterialsService;
  let rows: Row[];
  let created: unknown[];

  const matchesWhere = (row: Row, where: Partial<Row>) =>
    Object.entries(where).every(
      ([k, v]) => (row as Record<string, unknown>)[k] === v,
    );

  const mockPrisma = {
    organizations: { findFirst: jest.fn() },
    user_roles: { findMany: jest.fn() },
    courses: { findFirst: jest.fn() },
    subjects: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
    course_materials: {
      create: jest.fn(),
      findFirst: jest.fn(),
      deleteMany: jest.fn(),
    },
  };

  beforeEach(async () => {
    rows = [
      {
        id: 'mat-victim',
        tenant_id: TENANT,
        organization_id: 'org-1',
        uploaded_by: VICTIM_UPLOADER,
        file_url: VICTIM_KEY,
      },
    ];
    created = [];

    mockPrisma.course_materials.findFirst.mockImplementation(
      ({ where }: { where: Partial<Row> }) =>
        rows.find((r) => matchesWhere(r, where)) ?? null,
    );
    mockPrisma.course_materials.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        created.push(data);
        const row: Row = {
          id: 'mat-attacker',
          tenant_id: data.tenant_id as string,
          organization_id: data.organization_id as string,
          uploaded_by: data.uploaded_by as string,
          file_url: data.file_url as string | null,
        };
        rows.push(row);
        return Promise.resolve(row);
      },
    );
    mockPrisma.course_materials.deleteMany.mockImplementation(
      ({ where }: { where: Partial<Row> }) => {
        const before = rows.length;
        rows = rows.filter((r) => !matchesWhere(r, where));
        return Promise.resolve({ count: before - rows.length });
      },
    );
    mockPrisma.user_roles.findMany.mockResolvedValue([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    mockPrisma.organizations.findFirst.mockResolvedValue({ id: 'org-1' });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CourseMaterialsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: SupabaseService, useValue: mockSupabase },
      ],
    }).compile();
    service = module.get(CourseMaterialsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('must reject persisting a file_path already owned by another uploader', async () => {
    // Attacker (teacher, same tenant/school) supplies the victim's key.
    await expect(
      service.create(
        { title: 'Innocent notes', file_path: VICTIM_KEY },
        TENANT,
        ATTACKER,
      ),
    ).rejects.toThrow();

    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('must never purge storage for a key the caller did not upload', async () => {
    // Row the attacker holds after a create() that wrongly accepted the key.
    rows.push({
      id: 'mat-attacker',
      tenant_id: TENANT,
      organization_id: 'org-1',
      uploaded_by: ATTACKER,
      file_url: VICTIM_KEY,
    });

    await service.remove('mat-attacker', TENANT, ATTACKER, ['teacher']);

    // Defect: the owner check passes on the attacker's own row and the
    // victim's object is destroyed.
    expect(storageRemove).not.toHaveBeenCalledWith([VICTIM_KEY]);
  });
});
