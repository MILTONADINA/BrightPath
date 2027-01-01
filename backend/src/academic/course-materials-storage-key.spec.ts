import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { CourseMaterialsService } from './course-materials.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

/**
 * INV-STORAGE-003 regression: a course material's Storage key is server-minted.
 * A teacher must not be able to persist another uploader's key (create) and
 * then purge it through remove(). Legacy/forged rows must delete without any
 * Storage call.
 *
 * Fixtures are filtered by the real `where` clause so the assertions depend on
 * tenant/owner predicates, not on call shapes.
 */

const TENANT = 'tenant-1';
const VICTIM_UPLOADER = 'user-owner';
const ATTACKER = 'user-attacker';
const VICTIM_KEY = `${TENANT}/lms-materials/victim-uuid-syllabus.pdf`;
// Shape the server mints: ${tenantId}/lms-materials/${randomUUID()}-<name>.
const MINTED_KEY = `${TENANT}/lms-materials/3f2b8c1e-9d4a-4b7e-8c2f-1a2b3c4d5e6f-notes.pdf`;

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
  publication_state: string;
};

describe('CourseMaterialsService storage key (INV-STORAGE-003)', () => {
  let service: CourseMaterialsService;
  let rows: Row[];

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
    lms_material_publication_versions: { findFirst: jest.fn() },
    lms_governance_versions: { findFirst: jest.fn() },
    lms_external_resource_registry: { findMany: jest.fn() },
    audit_logs: { create: jest.fn() },
    // Audited deletes append a chained audit fact in the same transaction (#894).
    ...auditFactsFake(),
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    rows = [
      {
        id: 'mat-victim',
        tenant_id: TENANT,
        organization_id: 'org-1',
        uploaded_by: VICTIM_UPLOADER,
        file_url: VICTIM_KEY,
        publication_state: 'draft',
      },
    ];

    mockPrisma.course_materials.findFirst.mockImplementation(
      ({ where }: { where: Partial<Row> }) =>
        rows.find((r) => matchesWhere(r, where)) ?? null,
    );
    mockPrisma.course_materials.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) => {
        const row: Row = {
          id: 'mat-attacker',
          tenant_id: data.tenant_id as string,
          organization_id: data.organization_id as string,
          uploaded_by: data.uploaded_by as string,
          file_url: data.file_url as string | null,
          publication_state: 'draft',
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
    mockPrisma.courses.findFirst.mockResolvedValue({ id: 'course-1' });
    mockPrisma.lms_material_publication_versions.findFirst.mockResolvedValue(
      null,
    );
    mockPrisma.lms_external_resource_registry.findMany.mockResolvedValue([
      {
        host: 'example.org',
        allow_subdomains: false,
        path_prefix: '/',
        redirect_policy: 'none',
        tracking_params_allowed: false,
        age_safety_status: 'approved',
        accessibility_status: 'approved',
        link_status: 'available',
        alternative_url: null,
      },
    ]);
    mockPrisma.$transaction.mockImplementation((fn: any) => fn(mockPrisma));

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

  it('refuses a client file_path and persists no row', async () => {
    // Attacker (teacher, same tenant/school) supplies the victim's key.
    await expect(
      service.create(
        { title: 'Innocent notes', file_path: VICTIM_KEY },
        TENANT,
        ATTACKER,
      ),
    ).rejects.toThrow('server-minted');
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('still accepts an external link (external_url is not a Storage key)', async () => {
    await service.create(
      {
        title: 'Link',
        external_url: 'https://example.org/lesson',
        course_id: '11111111-1111-1111-1111-111111111111',
      },
      TENANT,
      ATTACKER,
    );

    expect(mockPrisma.course_materials.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        external_url: 'https://example.org/lesson',
        file_url: null,
      }),
    });
  });

  it('never purges storage for a key the caller did not upload, and deletes the row', async () => {
    // Forged/legacy row holding the victim's key under the attacker's id.
    rows.push({
      id: 'mat-attacker',
      tenant_id: TENANT,
      organization_id: 'org-1',
      uploaded_by: ATTACKER,
      file_url: VICTIM_KEY,
      publication_state: 'draft',
    });

    await service.remove('mat-attacker', TENANT, ATTACKER, ['teacher']);

    expect(storageRemove).not.toHaveBeenCalled();
    expect(rows.find((r) => r.id === 'mat-attacker')).toBeUndefined();
    expect(rows.find((r) => r.id === 'mat-victim')).toBeDefined();
  });

  it('still purges a server-minted key on the caller own material (positive control)', async () => {
    rows.push({
      id: 'mat-attacker',
      tenant_id: TENANT,
      organization_id: 'org-1',
      uploaded_by: ATTACKER,
      file_url: MINTED_KEY,
      publication_state: 'draft',
    });

    await service.remove('mat-attacker', TENANT, ATTACKER, ['teacher']);

    expect(storageRemove).toHaveBeenCalledWith([MINTED_KEY]);
    expect(rows.find((r) => r.id === 'mat-attacker')).toBeUndefined();
  });
});
