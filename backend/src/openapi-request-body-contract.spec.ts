import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AttendanceWriteController } from './attendance/attendance-write.controller';
import { AttendanceService } from './attendance/attendance.service';
import { MAX_BULK_ATTENDANCE_ENTRIES } from './attendance/dto';
import { AssignmentFileUploadsController } from './assignments/assignment-file-uploads.controller';
import { AssignmentFileUploadsService } from './assignments/assignment-file-uploads.service';
import { LmsMaterialsCreateController } from './lms/lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms/lms-materials-create.service';
import { DocumentsUploadController } from './content/documents-upload.controller';
import { DocumentsUploadService } from './content/documents-upload.service';
import { CourseMaterialsWriteController } from './academic/course-materials-write.controller';
import { CourseMaterialsService } from './academic/course-materials.service';
import { StorageController } from './storage/storage.controller';
import { StorageService } from './storage/storage.service';
import { StorageFilesService } from './storage/storage-files.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';

interface BodyShape {
  content: Record<string, { schema: unknown }>;
}
interface SchemaShape {
  required?: string[];
  properties: Record<string, unknown>;
}

/** Narrow a published OpenAPI fragment; a missing one fails the test loudly. */
function shapeOf<T extends object>(value: unknown, key: keyof T & string): T {
  if (typeof value !== 'object' || value === null || !(key in value)) {
    throw new Error(`expected an OpenAPI fragment with "${key}"`);
  }
  return value as T;
}

describe('OpenAPI request-body contracts', () => {
  async function document() {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AttendanceWriteController,
        AssignmentFileUploadsController,
        LmsMaterialsCreateController,
        DocumentsUploadController,
        CourseMaterialsWriteController,
        StorageController,
      ],
      providers: [
        { provide: AttendanceService, useValue: {} },
        { provide: AssignmentFileUploadsService, useValue: {} },
        { provide: LmsMaterialsCreateService, useValue: {} },
        { provide: DocumentsUploadService, useValue: {} },
        { provide: CourseMaterialsService, useValue: {} },
        { provide: StorageService, useValue: {} },
        { provide: StorageFilesService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const app = moduleRef.createNestApplication();
    const result = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    await app.close();
    return result;
  }

  it('publishes the bounded bulk-attendance body as an array of DTOs', async () => {
    const spec = await document();
    const body = spec.paths['/attendance/entries/bulk']?.post
      ?.requestBody as any;
    const schema = body.content['application/json'].schema;

    expect(schema).toEqual({
      type: 'array',
      maxItems: MAX_BULK_ATTENDANCE_ENTRIES,
      items: { $ref: '#/components/schemas/UpsertAttendanceEntryDto' },
    });
    expect(spec.components?.schemas?.UpsertAttendanceEntryDto).toBeDefined();
  });

  // INV-STORAGE-006: evidence is attached by the opaque id POST /files/confirm
  // returned. No domain route accepts the bytes (or a path or URL) itself.
  it.each([
    '/assignments/{assignmentId}/files',
    '/assignments/submissions/{submissionId}/files',
  ])('publishes an opaque file-id JSON body for %s', async (path) => {
    const spec = await document();
    const body = spec.paths[path]?.post?.requestBody as any;

    expect(Object.keys(body.content)).toEqual(['application/json']);
    expect(body.content['application/json'].schema).toEqual({
      $ref: '#/components/schemas/AttachUploadedFileDto',
    });
    const dto = shapeOf<SchemaShape>(
      spec.components?.schemas?.AttachUploadedFileDto,
      'properties',
    );
    expect(dto.required).toEqual(['fileId']);
    expect(Object.keys(dto.properties)).toEqual(['fileId']);
    expect(dto.properties.fileId).toMatchObject({
      type: 'string',
      format: 'uuid',
    });
  });

  it.each([
    ['/documents', 'CreateDocumentDto', true],
    ['/lms/materials', 'CreateCourseMaterialDto', false],
    ['/course-materials', 'AcademicCreateCourseMaterialDto', false],
  ])(
    'publishes %s metadata with an opaque file id and no client locator',
    async (path, name, fileRequired) => {
      const spec = await document();
      const body = shapeOf<BodyShape>(
        spec.paths[path]?.post?.requestBody,
        'content',
      );

      expect(Object.keys(body.content)).toEqual(['application/json']);
      expect(body.content['application/json'].schema).toEqual({
        $ref: `#/components/schemas/${name}`,
      });
      const dto = shapeOf<SchemaShape>(
        spec.components?.schemas?.[name],
        'properties',
      );
      expect(dto.properties.file_id).toMatchObject({
        type: 'string',
        format: 'uuid',
      });
      expect((dto.required ?? []).includes('file_id')).toBe(fileRequired);
      for (const locator of ['file_url', 'file_path', 'filePath', 'path']) {
        expect(dto.properties).not.toHaveProperty(locator);
      }
    },
  );

  it.each(['/lms/materials/upload', '/documents/upload-file'])(
    'retires the multipart domain writer %s',
    async (path) => {
      const spec = await document();

      expect(spec.paths[path]).toBeUndefined();
    },
  );

  it.each([['/storage/upload', '#/components/schemas/UploadBodyDto']])(
    'publishes metadata plus a required binary file for %s',
    async (path, ref) => {
      const spec = await document();
      const body = spec.paths[path]?.post?.requestBody as any;

      expect(body.content['multipart/form-data'].schema).toEqual({
        allOf: [
          { $ref: ref },
          {
            type: 'object',
            required: ['file'],
            properties: { file: { type: 'string', format: 'binary' } },
          },
        ],
      });
      expect(spec.components?.schemas?.[ref.split('/').pop()!]).toBeDefined();
    },
  );
});
