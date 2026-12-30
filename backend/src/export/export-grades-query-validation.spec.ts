import { type ExecutionContext, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { ExportGradesController } from './export-grades.controller';
import { DataExportService } from './export.service';
import { SupabaseService } from '../supabase/supabase.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ExportLifecycleGuard } from './export-lifecycle-guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ExportLifecycleCarrier } from './export-lifecycle.helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';

const valid = {
  purpose: 'statutory_return',
  recipient_id: '11111111-1111-4111-8111-111111111111',
};

// Feature 53 FR-001..FR-004 (BP-BLUEPRINT-0387-001); feature 52 FR-004
// (BP-EXPORT-001). Auth/lifecycle are doubled, never the query binding or pipe.
describe('INV-CONTRACT-009 grades export HTTP query validation', () => {
  let app: INestApplication;
  const datasetReads = jest.fn();
  const renderer = jest.fn().mockResolvedValue({
    data: Buffer.from('grades'),
    mimeType: 'text/csv',
    extension: 'csv',
  });
  const eq = jest.fn().mockReturnThis();
  const chain = {
    select: jest.fn().mockReturnThis(),
    eq,
    is: jest.fn().mockReturnThis(),
    order: jest.fn().mockReturnThis(),
    range: jest.fn().mockResolvedValue({ data: [], error: null }),
  };

  beforeAll(async () => {
    datasetReads.mockReturnValue(chain);
    const moduleRef = await Test.createTestingModule({
      controllers: [ExportGradesController],
      providers: [
        { provide: DataExportService, useValue: { exportGrades: renderer } },
        {
          provide: SupabaseService,
          useValue: { getClient: () => ({ from: datasetReads }) },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          const req = context
            .switchToHttp()
            .getRequest<AuthenticatedRequest & ExportLifecycleCarrier>();
          Object.assign(req, {
            user: { tenant_id: 'tenant-fixture' },
            exportLifecycle: {
              dataset: 'grades',
              purpose: valid.purpose,
              recipientId: valid.recipient_id,
              organizationId: 'school-fixture',
              columns: ['subject_name', 'score'],
            },
          });
          return true;
        },
      })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ExportLifecycleGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });

  beforeEach(() => jest.clearAllMocks());
  afterAll(async () => app.close());

  it.each([
    { ...valid, school_id: valid.recipient_id },
    { ...valid, tenant_id: valid.recipient_id },
    { ...valid, organization_id: valid.recipient_id },
    { ...valid, unknown: 'not-allowed' },
    { ...valid, purpose: '../invalid' },
    { ...valid, purpose: ['statutory_return', 'another_purpose'] },
    { ...valid, recipient_id: 'not-a-uuid' },
    { ...valid, recipient_id: [valid.recipient_id, valid.recipient_id] },
    { purpose: valid.purpose },
    { recipient_id: valid.recipient_id },
    ...['studentId', 'termId'].flatMap((field) =>
      ['', 'not-a-uuid', [valid.recipient_id, valid.recipient_id]].map(
        (value) => ({ ...valid, [field]: value }),
      ),
    ),
  ])(
    'rejects hostile query %j before any dataset read or render',
    async (query) => {
      const response = await request(app.getHttpServer())
        .get('/export/grades/csv')
        .query(query);
      console.log(
        `GRADES_QUERY_PROBE status=${response.status} datasetReads=${datasetReads.mock.calls.length} fileRenders=${renderer.mock.calls.length}`,
      );
      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: expect.stringMatching(/^VALIDATION\./),
        message: 'Validation failed',
        details: { fields: expect.any(Array) },
      });
      expect(datasetReads).not.toHaveBeenCalled();
      expect(renderer).not.toHaveBeenCalled();
    },
  );

  it.each([
    valid,
    { ...valid, studentId: valid.recipient_id },
    { ...valid, termId: valid.recipient_id },
    { ...valid, studentId: valid.recipient_id, termId: valid.recipient_id },
  ])(
    'preserves a valid grade export and its optional filters: %j',
    async (query) => {
      const response = await request(app.getHttpServer())
        .get('/export/grades/csv')
        .query(query);
      expect(response.status).toBe(200);
      expect(response.text).toBe('grades');
      expect(datasetReads).toHaveBeenCalledTimes(1);
      expect(datasetReads).toHaveBeenCalledWith('grades');
      expect(eq).toHaveBeenCalledWith('tenant_id', 'tenant-fixture');
      expect(eq).toHaveBeenCalledWith(
        'students.organization_id',
        'school-fixture',
      );
      for (const [field, column] of [
        ['studentId', 'student_id'],
        ['termId', 'term_id'],
      ] as const) {
        if (field in query) {
          expect(eq).toHaveBeenCalledWith(column, valid.recipient_id);
        } else {
          expect(eq).not.toHaveBeenCalledWith(column, expect.anything());
        }
      }
      expect(renderer).toHaveBeenCalledTimes(1);
    },
  );
});
