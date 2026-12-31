// FR-002 (BP-ASSESSMENT-DEFINE-001): a definition version names its responsible actors.
// Each actor must hold a live assignment for the same subject, cohort and period in the same
// tenant and school leaf; otherwise RESPONSIBLE_ACTOR_INVALID (422) is raised before any write.
// Actor rows are written on the version's own transaction client and are part of the effect
// digest (the request body, including responsible_actor_ids and intent_id, is digested).
import { Prisma } from '@prisma/client';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import {
  actorIdsByVersion,
  assertResponsibleActorsLive,
  normaliseActorIds,
  RESPONSIBLE_ACTOR_ROLE_LABEL,
  writeResponsibleActors,
} from './assessment-definition-actors.helper';
import { effectDigest } from './academic-effect-intent.helper';
import { AcademicStructureRefusalException } from './academic-structure.helper';
import {
  DefineAssessmentDto,
  RESPONSIBLE_ACTOR_LIMIT,
} from './dto/academic-structure.dto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Prisma 7 trims the runtime DMMF to name/kind/type, so optionality, list and
 * relation keys are read from the committed schema text (the generator input).
 */
const SCHEMA_TEXT = readFileSync(
  resolve(__dirname, '../../prisma/schema.prisma'),
  'utf8',
);

function schemaModelLines(name: string): string[] {
  const match = SCHEMA_TEXT.match(
    new RegExp(`^model ${name} \\{([\\s\\S]*?)^\\}`, 'm'),
  );
  if (!match) throw new Error(`unknown schema model ${name}`);
  return match[1]
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function bracketed(text: string, key: string): string[] | undefined {
  const found = text.match(new RegExp(`${key}:\\s*\\[([^\\]]*)\\]`));
  return found ? found[1].split(',').map((part) => part.trim()) : undefined;
}

function schemaField(
  modelName: string,
  predicate: (name: string, type: string) => boolean,
) {
  for (const line of schemaModelLines(modelName)) {
    const [name, rawType] = line.split(/\s+/);
    if (!rawType || name.startsWith('@@')) continue;
    const type = rawType.replace(/[?[\]]/g, '');
    if (!predicate(name, type)) continue;
    return {
      name,
      type,
      isRequired: !rawType.endsWith('?') && !rawType.endsWith('[]'),
      isList: rawType.endsWith('[]'),
      relationFromFields: bracketed(line, 'fields'),
      relationToFields: bracketed(line, 'references'),
      line,
    };
  }
  return undefined;
}

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PERIOD = '33333333-3333-4333-8333-333333333333';
const SUBJECT = '44444444-4444-4444-8444-444444444444';
const COHORT = '55555555-5555-4555-8555-555555555555';
const A1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const A2 = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const YEAR = '66666666-6666-4666-8666-666666666666';

function target(ids: string[]) {
  return {
    responsible_actor_ids: ids,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    period_id: PERIOD,
  };
}

function tx(liveTeachers: string[], periodFound = true) {
  return staffedAt(
    {
      terms: {
        findFirst: jest
          .fn()
          .mockResolvedValue(periodFound ? { academic_year_id: YEAR } : null),
      },
      class_subjects: {
        findMany: jest
          .fn()
          .mockResolvedValue(
            liveTeachers.map((teacher_id) => ({ teacher_id })),
          ),
      },
    },
    SCHOOL,
  );
}

function baseDto(overrides: Record<string, unknown> = {}) {
  return {
    organization_id: SCHOOL,
    period_id: PERIOD,
    subject_id: SUBJECT,
    cohort_id: COHORT,
    component_key: 'test',
    policy_version_id: '77777777-7777-4777-8777-777777777777',
    max_score: '20',
    unit: 'marks',
    weight: '30',
    assessment_date: '2026-03-01',
    responsible_actor_ids: [A1],
    intent_id: '88888888-8888-4888-8888-888888888888',
    ...overrides,
  };
}

function errorsOf(body: Record<string, unknown>) {
  return validateSync(plainToInstance(DefineAssessmentDto, body)).map(
    (e) => e.property,
  );
}

describe('FR-002: responsible actors of a definition version', () => {
  it('FR-002: the DTO requires 1..N distinct UUID actors', () => {
    expect(errorsOf(baseDto())).toEqual([]);
    expect(errorsOf(baseDto({ responsible_actor_ids: [] }))).toContain(
      'responsible_actor_ids',
    );
    expect(errorsOf(baseDto({ responsible_actor_ids: [A1, A1] }))).toContain(
      'responsible_actor_ids',
    );
    expect(
      errorsOf(baseDto({ responsible_actor_ids: ['not-a-uuid'] })),
    ).toContain('responsible_actor_ids');
    const tooMany = Array.from(
      { length: RESPONSIBLE_ACTOR_LIMIT + 1 },
      (_, i) => `aaaaaaaa-aaaa-4aaa-8aaa-${String(i).padStart(12, '0')}`,
    );
    expect(errorsOf(baseDto({ responsible_actor_ids: tooMany }))).toContain(
      'responsible_actor_ids',
    );
    expect(errorsOf(baseDto({ responsible_actor_ids: undefined }))).toContain(
      'responsible_actor_ids',
    );
  });

  it('FR-002: every actor with a live assignment in the same tenant and leaf is accepted, sorted', async () => {
    const client = tx([A1, A2]);
    await expect(
      assertResponsibleActorsLive(
        client as never,
        TENANT,
        SCHOOL,
        target([A2, A1]),
      ),
    ).resolves.toEqual([A1, A2]);
    const [args] = client.class_subjects.findMany.mock.calls[0];
    expect(args.where.tenant_id).toBe(TENANT);
    expect(args.where.subject_id).toBe(SUBJECT);
    expect(args.where.class_sections.class_id).toBe(COHORT);
    expect(args.where.class_sections.is_active).toBe(true);
    expect(args.where.class_sections.classes).toEqual({
      organization_id: SCHOOL,
      tenant_id: TENANT,
      academic_year_id: YEAR,
    });
    expect(client.terms.findFirst.mock.calls[0][0].where).toEqual({
      id: PERIOD,
      tenant_id: TENANT,
    });
  });

  it('FR-002: one actor without a live assignment refuses RESPONSIBLE_ACTOR_INVALID (422, no effect)', async () => {
    const client = tx([A1]);
    const attempt = assertResponsibleActorsLive(
      client as never,
      TENANT,
      SCHOOL,
      target([A1, A2]),
    );
    await expect(attempt).rejects.toBeInstanceOf(
      AcademicStructureRefusalException,
    );
    await attempt.catch((error: AcademicStructureRefusalException) => {
      expect(error.getStatus()).toBe(422);
      expect(error.refusal).toBe('RESPONSIBLE_ACTOR_INVALID');
      expect(error.provenNoEffect).toBe(true);
    });
  });

  it('FR-002: an unknown period, an empty list or duplicates refuse before any assignment read', async () => {
    await expect(
      assertResponsibleActorsLive(
        tx([A1], false) as never,
        TENANT,
        SCHOOL,
        target([A1]),
      ),
    ).rejects.toMatchObject({ refusal: 'RESPONSIBLE_ACTOR_INVALID' });
    const empty = tx([A1]);
    await expect(
      assertResponsibleActorsLive(empty as never, TENANT, SCHOOL, target([])),
    ).rejects.toMatchObject({ refusal: 'RESPONSIBLE_ACTOR_INVALID' });
    expect(empty.class_subjects.findMany).not.toHaveBeenCalled();
    const dup = tx([A1]);
    await expect(
      assertResponsibleActorsLive(
        dup as never,
        TENANT,
        SCHOOL,
        target([A1, A1]),
      ),
    ).rejects.toMatchObject({ refusal: 'RESPONSIBLE_ACTOR_INVALID' });
  });

  it('FR-002: actor rows carry tenant, school leaf and version on the caller transaction', async () => {
    const createMany = jest.fn().mockResolvedValue({ count: 2 });
    await writeResponsibleActors(
      { assessment_definition_version_actors: { createMany } } as never,
      TENANT,
      SCHOOL,
      'version-1',
      [A1, A2],
    );
    expect(createMany).toHaveBeenCalledWith({
      data: [A1, A2].map((actor_id) => ({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        definition_version_id: 'version-1',
        actor_id,
        role_label: RESPONSIBLE_ACTOR_ROLE_LABEL,
      })),
    });
  });

  it('FR-002: reads of actors predicate tenant and school and are bounded', async () => {
    const findMany = jest.fn().mockResolvedValue([
      { definition_version_id: 'v1', actor_id: A1 },
      { definition_version_id: 'v1', actor_id: A2 },
    ]);
    const map = await actorIdsByVersion(
      { assessment_definition_version_actors: { findMany } } as never,
      TENANT,
      SCHOOL,
      ['v1'],
    );
    expect(map.get('v1')).toEqual([A1, A2]);
    const [args] = findMany.mock.calls[0];
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
    });
    expect(args.take).toBe(RESPONSIBLE_ACTOR_LIMIT);
  });

  it('FR-002: the actor set is part of the effect digest', () => {
    const one = effectDigest('ASSESSMENT_DEFINE', null, baseDto());
    const two = effectDigest(
      'ASSESSMENT_DEFINE',
      null,
      baseDto({ responsible_actor_ids: [A1, A2] }),
    );
    expect(one).not.toBe(two);
    expect(normaliseActorIds([A2, A1, A2])).toEqual([A1, A2]);
  });

  it('FR-002: the Prisma model is tenant and leaf scoped with a same-scope key to its version', () => {
    const model = Prisma.dmmf.datamodel.models.find(
      (m) => m.name === 'assessment_definition_version_actors',
    );
    expect(model).toBeDefined();
    expect(
      model?.fields.some((f) => f.type === 'assessment_definition_versions'),
    ).toBe(true);
    const relation = schemaField(
      'assessment_definition_version_actors',
      (_name, type) => type === 'assessment_definition_versions',
    );
    expect(relation?.relationFromFields).toEqual([
      'definition_version_id',
      'organization_id',
      'tenant_id',
    ]);
    expect(relation?.relationToFields).toEqual([
      'id',
      'organization_id',
      'tenant_id',
    ]);
    for (const scope of ['tenant_id', 'organization_id']) {
      expect(
        schemaField(
          'assessment_definition_version_actors',
          (name) => name === scope,
        )?.isRequired,
      ).toBe(true);
    }
    expect(
      schemaModelLines('assessment_definition_version_actors'),
    ).toContainEqual(
      expect.stringMatching(/^@@unique\(\[definition_version_id, actor_id\]/),
    );
  });
});
