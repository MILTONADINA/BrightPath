import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { SchemaObject } from '@nestjs/swagger/dist/interfaces/open-api-spec.interface';
import {
  ClassPerformanceAssessmentDto,
  ClassPerformanceGradeDto,
  ClassPerformanceStudentDto,
  ClassPerformanceReportResponseDto,
} from './analytics/dto/report-dataset-response.dto';
import { BulkImportJobResponseDto } from './import/dto/bulk-import-response.dto';
import {
  OwnerSchoolResponseDto,
  AvailablePrincipalResponseDto,
} from './owner/dto/owner-school-response.dto';

// INV-CONTRACT-023: exercise Swagger's emitted schemas, not a copied DTO or
// the decorator text alone. Nullable TS unions otherwise reflect as Object.
describe('nullable response export fidelity', () => {
  let schemas: Record<string, SchemaObject>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({}).compile();
    const app = moduleRef.createNestApplication();
    try {
      const document = SwaggerModule.createDocument(
        app,
        new DocumentBuilder().build(),
        {
          extraModels: [
            ClassPerformanceAssessmentDto,
            ClassPerformanceGradeDto,
            ClassPerformanceStudentDto,
            ClassPerformanceReportResponseDto,
            BulkImportJobResponseDto,
            OwnerSchoolResponseDto,
            AvailablePrincipalResponseDto,
          ],
        },
      );
      schemas = document.components!.schemas! as Record<string, SchemaObject>;
    } finally {
      await app.close();
    }
  });

  it.each([
    ['ClassPerformanceAssessmentDto', 'term_id', 'string', 'uuid'],
    ['ClassPerformanceGradeDto', 'percentage', 'string', undefined],
    ['ClassPerformanceGradeDto', 'score', 'number', undefined],
    ['ClassPerformanceStudentDto', 'profile_id', 'string', 'uuid'],
    ['ClassPerformanceReportResponseDto', 'highestScore', 'number', undefined],
    ['ClassPerformanceReportResponseDto', 'lowestScore', 'number', undefined],
    ['BulkImportJobResponseDto', 'fileName', 'string', undefined],
    ['BulkImportJobResponseDto', 'completedAt', 'string', 'date-time'],
    ...['type', 'level', 'address', 'city', 'country', 'phone', 'email'].map(
      (field) => ['OwnerSchoolResponseDto', field, 'string', undefined],
    ),
    ['OwnerSchoolResponseDto', 'principal_id', 'string', 'uuid'],
    ['OwnerSchoolResponseDto', 'is_active', 'boolean', undefined],
    ['OwnerSchoolResponseDto', 'created_at', 'string', 'date-time'],
    ['OwnerSchoolResponseDto', 'updated_at', 'string', 'date-time'],
    ['AvailablePrincipalResponseDto', 'full_name', 'string', undefined],
    ['AvailablePrincipalResponseDto', 'email', 'string', undefined],
  ])(
    '%s.%s preserves required, nullable, and scalar type',
    (dto, field, type, format) => {
      const schema = schemas[dto!];
      expect(schema.required).toContain(field);
      expect(schema.properties?.[field!]).toEqual(
        expect.objectContaining({
          type,
          nullable: true,
          ...(format ? { format } : {}),
        }),
      );
    },
  );

  it('preserves numeric bounds and nonnullable neighbors', () => {
    expect(schemas.ClassPerformanceGradeDto.properties?.score).toMatchObject({
      minimum: 0,
      maximum: 100,
    });
    expect(schemas.OwnerSchoolResponseDto.properties?.name).toEqual({
      type: 'string',
    });
    expect(schemas.BulkImportJobResponseDto.properties?.createdAt).toEqual({
      type: 'string',
      format: 'date-time',
    });
  });
});
