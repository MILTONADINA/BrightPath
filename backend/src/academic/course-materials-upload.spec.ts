import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
  ValidationPipe,
} from '@nestjs/common';
import { CourseMaterialsService } from './course-materials.service';
import { AcademicCreateCourseMaterialDto } from './dto/course-material.dto';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';

/**
 * Multipart attach for POST /course-materials (INV-STORAGE-003): with a `file`
 * part the server stores the bytes and mints the key; a client file_path is
 * always refused, and no client-chosen key is ever persisted or purged.
 */

const TENANT = 'tenant-1';
const ATTACKER = 'user-teacher';
const MINTED_KEY_RE = new RegExp(
  `^${TENANT}/lms-materials/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-[A-Za-z0-9._-]+$`,
);
const COURSE_ID = '11111111-1111-1111-1111-111111111111';
const VICTIM_KEY = `${TENANT}/lms-materials/victim-uuid-syllabus.pdf`;

const uploadMock = jest.fn();
const storageRemove = jest.fn().mockResolvedValue({ data: [{}], error: null });
const mockSupabase = {
  getClient: () => ({
    storage: { from: () => ({ upload: uploadMock, remove: storageRemove }) },
  }),
};

const pdf = (over: Record<string, unknown> = {}) => ({
  originalname: 'notes.pdf',
  mimetype: 'application/pdf',
  buffer: Buffer.from('%PDF-1.4'),
  size: 8,
  ...over,
});

describe('CourseMaterialsService multipart attach (INV-STORAGE-003)', () => {
  let service: CourseMaterialsService;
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
    uploadMock.mockResolvedValue({ data: { path: 'x' }, error: null });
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
    mockPrisma.course_materials.create.mockImplementation(
      ({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'mat-1', ...data }),
    );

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

  it('stores the bytes under a server-minted tenant key and persists that key and the measured size', async () => {
    await service.create(
      { title: 'Notes', course_id: COURSE_ID, file_size: 999 },
      TENANT,
      ATTACKER,
      pdf(),
    );

    expect(uploadMock).toHaveBeenCalledTimes(1);
    const [storedPath, body, options] = uploadMock.mock.calls[0];
    expect(storedPath).toMatch(MINTED_KEY_RE);
    expect(body).toEqual(Buffer.from('%PDF-1.4'));
    expect(options).toEqual({ contentType: 'application/pdf', upsert: false });
    expect(mockPrisma.course_materials.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        file_url: storedPath,
        // The server's measurement wins over the client's file_size.
        file_size_bytes: BigInt(8),
      }),
    });
  });

  it('ignores a client-chosen filename for the key (no traversal, no caller-picked prefix)', async () => {
    await service.create(
      { title: 'Notes', course_id: COURSE_ID },
      TENANT,
      ATTACKER,
      pdf({ originalname: '../../victim-uuid-syllabus.pdf' }),
    );

    const [storedPath] = uploadMock.mock.calls[0];
    expect(storedPath).toMatch(MINTED_KEY_RE);
    // Exactly tenant / folder / one name segment: the name cannot add a path level.
    expect(storedPath.split('/')).toHaveLength(3);
    expect(storedPath).not.toBe(VICTIM_KEY);
  });

  it('downgrades a script-capable Content-Type before storage', async () => {
    await service.create(
      { title: 'Page', course_id: COURSE_ID },
      TENANT,
      ATTACKER,
      pdf({ originalname: 'page.html', mimetype: 'text/html' }),
    );

    expect(uploadMock.mock.calls[0][2]).toEqual({
      contentType: 'application/octet-stream',
      upsert: false,
    });
  });

  it('refuses a client file_path even alongside a file, before any upload or row', async () => {
    await expect(
      service.create(
        { title: 'Innocent', file_path: VICTIM_KEY },
        TENANT,
        ATTACKER,
        pdf(),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(uploadMock).not.toHaveBeenCalled();
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('refuses a client file_path without a file (400, no row)', async () => {
    await expect(
      service.create({ title: 'x', file_path: VICTIM_KEY }, TENANT, ATTACKER),
    ).rejects.toThrow('server-minted');
    expect(uploadMock).not.toHaveBeenCalled();
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('rejects a file over the 50MB ceiling before any upload or row', async () => {
    await expect(
      service.create(
        { title: 'Big', course_id: COURSE_ID },
        TENANT,
        ATTACKER,
        pdf({ size: 50 * 1024 * 1024 + 1 }),
      ),
    ).rejects.toThrow('File exceeds the 50MB limit');
    expect(uploadMock).not.toHaveBeenCalled();
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('fails closed when Storage rejects the upload: no row is written', async () => {
    uploadMock.mockResolvedValue({
      data: null,
      error: { message: 'bucket unavailable' },
    });

    await expect(
      service.create(
        { title: 'Notes', course_id: COURSE_ID },
        TENANT,
        ATTACKER,
        pdf(),
      ),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
    expect(mockPrisma.course_materials.create).not.toHaveBeenCalled();
  });

  it('purges the just-stored object when the row write fails, then rethrows the write error', async () => {
    mockPrisma.course_materials.create.mockRejectedValue(
      new Error('db write failed'),
    );

    await expect(
      service.create(
        { title: 'Notes', course_id: COURSE_ID },
        TENANT,
        ATTACKER,
        pdf(),
      ),
    ).rejects.toThrow('db write failed');

    const [storedPath] = uploadMock.mock.calls[0];
    expect(storedPath).toMatch(MINTED_KEY_RE);
    expect(storageRemove).toHaveBeenCalledWith([storedPath]);
  });

  it('round trip: remove() purges the key that the upload created', async () => {
    await service.create(
      { title: 'Notes', course_id: COURSE_ID },
      TENANT,
      ATTACKER,
      pdf(),
    );
    const [storedPath] = uploadMock.mock.calls[0];
    const row = mockPrisma.course_materials.create.mock.results[0];
    const created = (await row.value) as { id: string; file_url: string };

    mockPrisma.course_materials.findFirst.mockResolvedValue({
      id: created.id,
      organization_id: 'org-1',
      uploaded_by: ATTACKER,
      file_url: created.file_url,
      publication_state: 'draft',
    });
    mockPrisma.course_materials.deleteMany.mockResolvedValue({ count: 1 });

    await service.remove(created.id, TENANT, ATTACKER, ['teacher']);

    expect(created.file_url).toBe(storedPath);
    expect(storageRemove).toHaveBeenCalledWith([storedPath]);
  });

  it('without a file, still accepts an external link and never touches Storage', async () => {
    await service.create(
      {
        title: 'Link',
        course_id: COURSE_ID,
        external_url: 'https://example.org/lesson',
      },
      TENANT,
      ATTACKER,
    );

    expect(uploadMock).not.toHaveBeenCalled();
    expect(mockPrisma.course_materials.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        external_url: 'https://example.org/lesson',
        file_url: null,
        file_size_bytes: null,
      }),
    });
  });
});

describe('AcademicCreateCourseMaterialDto multipart coercion', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const transform = (body: Record<string, unknown>) =>
    pipe.transform(body, {
      type: 'body',
      metatype: AcademicCreateCourseMaterialDto,
    });

  it('accepts multipart string fields for is_published and file_size', async () => {
    const dto = await transform({
      title: 'Notes',
      is_published: 'true',
      file_size: '2048',
    });
    expect(dto.is_published).toBe(true);
    expect(dto.file_size).toBe(2048);
  });

  it('coerces "false" to false for is_published', async () => {
    const dto = await transform({ title: 'Notes', is_published: 'false' });
    expect(dto.is_published).toBe(false);
  });

  it('still rejects a non-numeric file_size string', async () => {
    await expect(
      transform({ title: 'Notes', file_size: 'abc' }),
    ).rejects.toBeDefined();
  });
});
