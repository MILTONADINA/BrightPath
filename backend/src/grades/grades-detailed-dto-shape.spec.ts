import { Prisma } from '@prisma/client';
import { SUBJECT_APPLIED_SELECT } from '../common/applied-schema-selects';
import { PrismaService } from '../prisma/prisma.service';
import { listStudentGradesPage } from './grades-student-pagination.helper';
import {
  StudentGradeAssessmentDto,
  StudentGradeDetailedDto,
  StudentGradeSubjectDto,
  StudentGradeTermDto,
} from './dto/student-grades-detailed-response.dto';

/** @nestjs/swagger stores ApiProperty keys under this metadata key. */
const API_MODEL_PROPERTIES_ARRAY = 'swagger/apiModelPropertiesArray';

type DtoClass = new () => object;

function declaredKeys(dto: DtoClass): string[] {
  const keys: string[] = Reflect.getMetadata(
    API_MODEL_PROPERTIES_ARRAY,
    dto.prototype,
  );
  return keys.map((key) => key.replace(/^:/, '')).sort();
}

function scalarKeys(model: string): string[] {
  const found = Prisma.dmmf.datamodel.models.find((m) => m.name === model);
  if (!found) throw new Error(`unknown Prisma model ${model}`);
  return found.fields
    .filter((field) => field.kind !== 'object')
    .map((field) => field.name)
    .sort();
}

/** The `include` the page helper really hands to prisma.grades.findMany. */
async function capturedInclude() {
  const findMany = jest.fn().mockResolvedValue([]);
  // US-52.1 / FR-002: the page reads rows and count in one snapshot.
  const prisma: any = {
    grades: { findMany, count: jest.fn().mockResolvedValue(0) },
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ now: new Date('2026-11-10T07:00:00.000Z') }]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn(prisma)),
  };
  const asPrisma = prisma as unknown as PrismaService;
  await listStudentGradesPage(asPrisma, { tenant_id: 't' }, { page: 1 });
  return findMany.mock.calls[0][0].include as {
    subjects: { select: Record<string, true> };
    assessments: {
      omit: { deleted_at: true };
      include: { terms: true };
    };
  };
}

describe('StudentGradesDetailedResponseDto matches listStudentGradesPage', () => {
  it('declares exactly the grade scalars plus the included relations', async () => {
    const include = await capturedInclude();
    const relations = Object.keys(include).sort();
    expect(declaredKeys(StudentGradeDetailedDto)).toEqual(
      [...scalarKeys('grades'), ...relations].sort(),
    );
  });

  it('declares exactly the subject columns the select returns', async () => {
    const include = await capturedInclude();
    expect(include.subjects.select).toBe(SUBJECT_APPLIED_SELECT);
    expect(declaredKeys(StudentGradeSubjectDto)).toEqual(
      Object.keys(include.subjects.select).sort(),
    );
  });

  it('declares every assessments column except the omitted deleted_at, plus terms', async () => {
    const include = await capturedInclude();
    expect(Object.keys(include.assessments.include)).toEqual(['terms']);
    expect(include.assessments.omit).toEqual({ deleted_at: true });
    expect(declaredKeys(StudentGradeAssessmentDto)).toEqual(
      [
        ...scalarKeys('assessments').filter((key) => key !== 'deleted_at'),
        'terms',
      ].sort(),
    );
  });

  it('declares every terms column (include: true returns the full row)', () => {
    expect(declaredKeys(StudentGradeTermDto)).toEqual(scalarKeys('terms'));
  });
});
