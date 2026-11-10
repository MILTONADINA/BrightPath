import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ArchiveSubjectDefinitionDto,
  AssignSubjectSchoolDto,
  CreateSubjectDefinitionDto,
  SubjectQuarantineQueryDto,
  SupersedeSubjectDefinitionDto,
} from './subject-definition.dto';

/** FR-002 for subject definitions: whitelist, bounds, closed category vocabulary, page cap. */
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '66666666-6666-4666-8666-666666666666';

async function problems<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  const errors = await validate(plainToInstance(cls, body) as object, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

describe('subject definition DTOs (feature-24 FR-002)', () => {
  const valid = {
    intent_id: INTENT,
    organization_id: SCHOOL,
    name: 'Mathematics',
    code: 'MATH101',
  };

  it('FR-002: a complete create body passes', async () => {
    expect(
      await problems(CreateSubjectDefinitionDto, {
        ...valid,
        category: 'core',
      }),
    ).toEqual([]);
  });

  it('FR-002: a create without a school or an intent is rejected, so no subject is created tenant-wide', async () => {
    const { organization_id: _school, ...noSchool } = valid;
    expect(await problems(CreateSubjectDefinitionDto, noSchool)).toContain(
      'organization_id',
    );
    const { intent_id: _intent, ...noIntent } = valid;
    expect(await problems(CreateSubjectDefinitionDto, noIntent)).toContain(
      'intent_id',
    );
  });

  it('FR-002: a category outside the closed vocabulary is rejected', async () => {
    expect(
      await problems(CreateSubjectDefinitionDto, {
        ...valid,
        category: 'pastoral',
      }),
    ).toContain('category');
  });

  it('FR-002: an over-long code is rejected', async () => {
    expect(
      await problems(CreateSubjectDefinitionDto, {
        ...valid,
        code: 'C'.repeat(51),
      }),
    ).toContain('code');
  });

  it('FR-002: a supersede body must carry a name and a curriculum version and reject unknown fields', async () => {
    const body = {
      intent_id: INTENT,
      name: 'Maths 2027',
      curriculum_version: '2027',
    };
    expect(await problems(SupersedeSubjectDefinitionDto, body)).toEqual([]);
    expect(
      await problems(SupersedeSubjectDefinitionDto, {
        ...body,
        curriculum_version: undefined,
      }),
    ).toContain('curriculum_version');
    expect(
      await problems(SupersedeSubjectDefinitionDto, {
        ...body,
        status: 'active',
      }),
    ).toContain('status');
  });

  it('FR-002: archive and assign bodies require a uuid intent, and assign requires a uuid school', async () => {
    expect(
      await problems(ArchiveSubjectDefinitionDto, { intent_id: INTENT }),
    ).toEqual([]);
    expect(
      await problems(ArchiveSubjectDefinitionDto, { intent_id: 'not-a-uuid' }),
    ).toContain('intent_id');
    expect(
      await problems(AssignSubjectSchoolDto, {
        intent_id: INTENT,
        organization_id: SCHOOL,
      }),
    ).toEqual([]);
    expect(
      await problems(AssignSubjectSchoolDto, {
        intent_id: INTENT,
        organization_id: 'school-1',
      }),
    ).toContain('organization_id');
  });

  it('FR-002: the quarantine list is paginated with a 100-row maximum', async () => {
    expect(await problems(SubjectQuarantineQueryDto, { limit: 100 })).toEqual(
      [],
    );
    expect(await problems(SubjectQuarantineQueryDto, { limit: 101 })).toContain(
      'limit',
    );
  });
});
