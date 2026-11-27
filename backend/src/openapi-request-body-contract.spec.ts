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
import { StorageController } from './storage/storage.controller';
import { StorageService } from './storage/storage.service';
import { StorageFilesService } from './storage/storage-files.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { LmsCapabilityGuard } from './lms/lms-capability.guard';

describe('OpenAPI request-body contracts', () => {
  async function document() {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        AttendanceWriteController,
        AssignmentFileUploadsController,
        LmsMaterialsCreateController,
        DocumentsUploadController,
        StorageController,
      ],
      providers: [
        { provide: AttendanceService, useValue: {} },
        { provide: AssignmentFileUploadsService, useValue: {} },
        { provide: LmsMaterialsCreateService, useValue: {} },
        { provide: DocumentsUploadService, useValue: {} },
        { provide: StorageService, useValue: {} },
        { provide: StorageFilesService, useValue: {} },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      // Document generation only: the LMS capability guard
      // is exercised in lms/lms-capability.guard.spec.ts.
      .overrideGuard(LmsCapabilityGuard)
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

  it.each([
    '/assignments/{assignmentId}/files',
    '/assignments/submissions/{submissionId}/files',
    '/lms/materials/upload',
    '/documents/upload-file',
  ])('publishes a required binary file for %s', async (path) => {
    const spec = await document();
    const body = spec.paths[path]?.post?.requestBody as any;

    expect(body.content['multipart/form-data'].schema).toEqual({
      type: 'object',
      required: ['file'],
      properties: { file: { type: 'string', format: 'binary' } },
    });
  });

  it('publishes no request body for the always-refused legacy /storage/upload', async () => {
    // INV-SEC-008: the disabled handler reads no body, so publishing one would
    // advertise a contract nothing validates.
    const spec = await document();
    const operation = spec.paths['/storage/upload']?.post;

    expect(operation?.deprecated).toBe(true);
    expect(operation?.requestBody).toBeUndefined();
    expect(operation?.responses['403']).toBeDefined();
    expect(spec.components?.schemas?.UploadBodyDto).toBeDefined();
  });

  it.each([['/documents', '#/components/schemas/CreateDocumentDto']])(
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
