import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  CreateLevelStructureDto,
  LevelStructureListQueryDto,
  SupersedeLevelStructureDto,
} from './level-structure.dto';

/** FR-002: whitelist, bounded lengths, closed vocabularies and the 100-row page cap. */
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const INTENT = '66666666-6666-4666-8666-666666666666';

async function problems<T extends object>(
  cls: new () => T,
  body: Record<string, unknown>,
) {
  const instance = plainToInstance(cls, body);
  const errors = await validate(instance as object, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  return errors.map((error) => error.property);
}

const valid = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  institution_type: 'PRIMARY',
  effective_from: '2027-01-15',
  levels: [{ code: 'P1', name: 'Primary one' }],
};

describe('level structure DTOs (feature-24 FR-002)', () => {
  it('FR-002: a complete, in-vocabulary create body passes', async () => {
    expect(await problems(CreateLevelStructureDto, valid)).toEqual([]);
  });

  it('FR-002: an unknown field is rejected by forbidNonWhitelisted, so a client cannot smuggle tenant or actor fields', async () => {
    expect(
      await problems(CreateLevelStructureDto, { ...valid, tenant_id: SCHOOL }),
    ).toContain('tenant_id');
  });

  it('FR-002: an institution type outside the closed vocabulary is rejected', async () => {
    expect(
      await problems(CreateLevelStructureDto, {
        ...valid,
        institution_type: 'KINDERGARTEN',
      }),
    ).toContain('institution_type');
  });

  it('FR-002: a non-ISO effective date (a Western-format assumption) is rejected', async () => {
    expect(
      await problems(CreateLevelStructureDto, {
        ...valid,
        effective_from: '15/01/2027',
      }),
    ).toContain('effective_from');
  });

  it('FR-002: more than 100 levels, or no levels, is rejected', async () => {
    const hundredOne = Array.from({ length: 101 }, (_, i) => ({
      code: `L${i}`,
      name: 'x',
    }));
    expect(
      await problems(CreateLevelStructureDto, { ...valid, levels: hundredOne }),
    ).toContain('levels');
    expect(
      await problems(CreateLevelStructureDto, { ...valid, levels: [] }),
    ).toContain('levels');
  });

  it('FR-002: an over-long level code or name is rejected', async () => {
    expect(
      await problems(CreateLevelStructureDto, {
        ...valid,
        levels: [{ code: 'X'.repeat(21), name: 'n' }],
      }),
    ).toContain('levels');
    expect(
      await problems(CreateLevelStructureDto, {
        ...valid,
        levels: [{ code: 'P1', name: 'n'.repeat(101) }],
      }),
    ).toContain('levels');
  });

  it('FR-002: a supersede body rejects an unknown field and accepts a same-type restatement', async () => {
    const body = {
      intent_id: INTENT,
      effective_from: '2027-06-01',
      levels: valid.levels,
      institution_type: 'PRIMARY',
    };
    expect(await problems(SupersedeLevelStructureDto, body)).toEqual([]);
    expect(
      await problems(SupersedeLevelStructureDto, {
        ...body,
        organization_id: SCHOOL,
      }),
    ).toContain('organization_id');
  });

  it('FR-002: the list page size is bounded to 1..100 and defaults to 25', async () => {
    expect(await problems(LevelStructureListQueryDto, { limit: 100 })).toEqual(
      [],
    );
    expect(
      await problems(LevelStructureListQueryDto, { limit: 101 }),
    ).toContain('limit');
    expect(await problems(LevelStructureListQueryDto, { limit: 0 })).toContain(
      'limit',
    );
    expect(plainToInstance(LevelStructureListQueryDto, {}).limit).toBe(25);
  });
});
