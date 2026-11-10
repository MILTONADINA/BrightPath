import 'reflect-metadata';
import { Body, Controller, Patch, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { DECORATORS, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { CreateGradeDto } from './create-grade.dto';
import { UpdateGradeDto } from './update-grade.dto';

type GeneratedSchema = {
  properties?: Record<string, Record<string, unknown>>;
  required?: string[];
};

@Controller('_grade-contract-test')
class GradeContractTestController {
  @Post()
  create(@Body() dto: CreateGradeDto): CreateGradeDto {
    return dto;
  }

  @Patch()
  update(@Body() dto: UpdateGradeDto): UpdateGradeDto {
    return dto;
  }
}

/**
 * Numeric bounds guard for CreateGradeDto. marks_obtained is Decimal(6,2) and
 * max_marks is an Int divisor for the generated percentage column
 * (`marks_obtained / max_marks * 100`, itself Decimal(5,2)). Without bounds an
 * oversized value overflows the column and a zero max_marks divides by zero —
 * both surfacing as a 500 inside the write transaction instead of a 400.
 */
describe('CreateGradeDto numeric bounds', () => {
  const UUID = '11111111-2222-4333-8444-555555555555';

  function build(overrides: Record<string, unknown>) {
    return plainToInstance(CreateGradeDto, {
      tenant_id: UUID,
      student_id: UUID,
      subject_id: UUID,
      assessment_id: UUID,
      class_id: UUID,
      term_id: UUID,
      marks_obtained: 85,
      max_marks: 100,
      ...overrides,
    });
  }

  async function errorsFor(field: string, overrides: Record<string, unknown>) {
    return (await validate(build(overrides))).some((e) => e.property === field);
  }

  async function generatedSchema(name = 'CreateGradeDto') {
    const moduleRef = await Test.createTestingModule({
      controllers: [GradeContractTestController],
    }).compile();
    const app = moduleRef.createNestApplication();
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().build(),
    );
    await app.close();
    return document.components?.schemas?.[name] as GeneratedSchema;
  }

  it('publishes every enforced grade bound in the generated OpenAPI schema', async () => {
    const schema = await generatedSchema();

    expect(schema.properties).toEqual(
      expect.objectContaining({
        marks_obtained: expect.objectContaining({
          type: 'number',
          minimum: 0,
          maximum: 9999.99,
          multipleOf: 0.01,
        }),
        max_marks: expect.objectContaining({
          type: 'integer',
          format: 'int32',
          minimum: 1,
          maximum: 9999,
        }),
        letter_grade: expect.objectContaining({
          type: 'string',
          maxLength: 5,
        }),
        points: expect.objectContaining({
          type: 'integer',
          format: 'int32',
          minimum: 0,
          maximum: 2147483647,
        }),
        remarks: expect.objectContaining({
          type: 'string',
          maxLength: 2000,
        }),
      }),
    );
    expect(schema.required).toEqual([
      'tenant_id',
      'student_id',
      'subject_id',
      'assessment_id',
      'class_id',
      'term_id',
      'marks_obtained',
      'max_marks',
    ]);
  });

  it('inherits the same bounds into the optional update contract', async () => {
    const schema = await generatedSchema('UpdateGradeDto');

    expect(schema.properties?.marks_obtained).toEqual(
      expect.objectContaining({
        type: 'number',
        minimum: 0,
        maximum: 9999.99,
        multipleOf: 0.01,
      }),
    );
    expect(schema.properties?.max_marks).toEqual(
      expect.objectContaining({
        type: 'integer',
        minimum: 1,
        maximum: 9999,
      }),
    );
    expect(schema.properties?.letter_grade).toEqual(
      expect.objectContaining({ maxLength: 5 }),
    );
    expect(schema.properties?.points).toEqual(
      expect.objectContaining({ minimum: 0, maximum: 2147483647 }),
    );
    expect(schema.properties?.remarks).toEqual(
      expect.objectContaining({ maxLength: 2000 }),
    );
    // CTO answer 1: base_version is required on the draft-save (PATCH) contract.
    expect(schema.required).toEqual(['base_version']);
  });

  it('accepts a valid grade row', async () => {
    expect(await validate(build({}))).toHaveLength(0);
  });

  it('accepts a valid fractional mark at Decimal(6,2) precision', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 85.25 })).toBe(
      false,
    );
  });

  it('rejects marks_obtained beyond Decimal(6,2) precision', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 85.123 })).toBe(
      true,
    );
  });

  it('rejects a negative marks_obtained', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: -1 })).toBe(
      true,
    );
  });

  it('rejects marks_obtained above the Decimal(6,2) cap', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 10000 })).toBe(
      true,
    );
  });

  it('accepts marks_obtained at the cap (9999.99)', async () => {
    expect(await errorsFor('marks_obtained', { marks_obtained: 9999.99 })).toBe(
      false,
    );
  });

  it('rejects a zero max_marks (divide-by-zero divisor)', async () => {
    expect(await errorsFor('max_marks', { max_marks: 0 })).toBe(true);
  });

  it('rejects a max_marks above the cap', async () => {
    expect(await errorsFor('max_marks', { max_marks: 10000 })).toBe(true);
  });

  it('rejects a non-integer max_marks', async () => {
    expect(await errorsFor('max_marks', { max_marks: 50.5 })).toBe(true);
  });

  it('accepts max_marks at the bounds (1 and 9999)', async () => {
    expect(await errorsFor('max_marks', { max_marks: 1 })).toBe(false);
    expect(await errorsFor('max_marks', { max_marks: 9999 })).toBe(false);
  });

  it('publishes integer OpenAPI schemas for integer-validated fields', () => {
    for (const field of ['max_marks', 'points']) {
      expect(
        Reflect.getMetadata(
          DECORATORS.API_MODEL_PROPERTIES,
          CreateGradeDto.prototype,
          field,
        ),
      ).toEqual(expect.objectContaining({ type: 'integer', format: 'int32' }));
    }
  });

  // letter_grade is @db.VarChar(5) (model grades) — the DTO must cap at 5 so an
  // over-long value is rejected as 400 instead of overflowing the column (500).
  // Mirrors SyncPushGradeDto's @MaxLength(5).
  it('rejects a 6-char letter_grade (exceeds VarChar(5))', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'ABCDEF' })).toBe(
      true,
    );
  });

  it('accepts a 5-char letter_grade (at the VarChar(5) cap)', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'ABCDE' })).toBe(
      false,
    );
  });

  it('accepts a typical short letter_grade', async () => {
    expect(await errorsFor('letter_grade', { letter_grade: 'B+' })).toBe(false);
  });
});
