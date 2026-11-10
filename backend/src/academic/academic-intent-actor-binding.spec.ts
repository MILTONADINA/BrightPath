import { ConflictException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { AcademicLevelStructuresService } from './academic-level-structures.service';
import { AcademicLevelStructureQueryService } from './academic-level-structure-query.service';
import type { AcademicLevelActor } from './academic-level-structure-read.helper';
import { createFakeDb } from './academic-version-test-db';
import { SubjectDefinitionsService } from './subject-definitions.service';
import type { SubjectActor } from './subject-definition-scope.helper';
import type { CreateSubjectDefinitionDto } from './dto/subject-definition.dto';
import type { CreateLevelStructureDto } from './dto/level-structure.dto';

/**
 * FR-003 (BP-GLOBAL-AC-004): a ZERO_OR_ONE intent is bound to its actor and
 * scope as well as its semantic digest. The same intent id sent by another
 * principal with the same payload is refused with a conflict, never replayed
 * as that principal's success, and the original actor's retry still returns the
 * first server-issued effect with no second row.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '33333333-3333-4333-8333-333333333333';
const ACTOR_A = '55555555-5555-4555-8555-555555555555';
const ACTOR_B = '66666666-6666-4666-8666-666666666666';
const INTENT = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

function levelActor(actorUserId: string): AcademicLevelActor {
  return {
    tenantId: TENANT,
    actorUserId,
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  };
}

function subjectActor(actorUserId: string): SubjectActor {
  return {
    tenantId: TENANT,
    actorUserId,
    scope: { tenantWide: false, organizationIds: [SCHOOL] },
  };
}

const levelDto: CreateLevelStructureDto = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  institution_type: 'PRIMARY',
  effective_from: '2027-01-15',
  levels: [{ code: 'P1', name: 'Primary one' }],
} as CreateLevelStructureDto;

const subjectDto: CreateSubjectDefinitionDto = {
  intent_id: INTENT,
  organization_id: SCHOOL,
  name: 'Mathematics',
  code: 'MATH101',
} as CreateSubjectDefinitionDto;

async function setup() {
  const db = createFakeDb();
  const moduleRef = await Test.createTestingModule({
    providers: [
      AcademicLevelStructuresService,
      AcademicLevelStructureQueryService,
      SubjectDefinitionsService,
      { provide: PrismaService, useValue: db.prisma },
    ],
  }).compile();
  db.tables.organizations.push({ id: SCHOOL, tenant_id: TENANT });
  return {
    db,
    levels: moduleRef.get(AcademicLevelStructuresService),
    subjects: moduleRef.get(SubjectDefinitionsService),
  };
}

describe('feature-24 intent actor binding (FR-003)', () => {
  it('FR-003: a level create intent replayed by another principal is refused and writes no second row', async () => {
    const { db, levels } = await setup();
    const first = await levels.create(levelActor(ACTOR_A), levelDto);

    await expect(levels.create(levelActor(ACTOR_B), levelDto)).rejects.toThrow(
      ConflictException,
    );
    expect(db.tables.academic_level_structures).toHaveLength(1);
    expect(db.tables.audit_logs).toHaveLength(1);
    expect(db.tables.academic_level_structures[0].id).toBe(first.id);
  });

  it('FR-003: the original principal retrying the same level create gets the same server-issued effect', async () => {
    const { db, levels } = await setup();
    const first = await levels.create(levelActor(ACTOR_A), levelDto);
    const replay = await levels.create(levelActor(ACTOR_A), levelDto);

    expect(replay.id).toBe(first.id);
    expect(db.tables.academic_level_structures).toHaveLength(1);
    expect(db.tables.audit_logs).toHaveLength(1);
  });

  it('FR-003: a subject create intent replayed by another principal is refused and writes no second row', async () => {
    const { db, subjects } = await setup();
    const first = await subjects.create(subjectActor(ACTOR_A), subjectDto);

    await expect(
      subjects.create(subjectActor(ACTOR_B), subjectDto),
    ).rejects.toThrow(ConflictException);
    expect(db.tables.subjects).toHaveLength(1);
    expect(db.tables.subjects[0].id).toBe(first.id);
  });

  it('FR-003: the original principal retrying the same subject create gets the same subject', async () => {
    const { db, subjects } = await setup();
    const first = await subjects.create(subjectActor(ACTOR_A), subjectDto);
    const replay = await subjects.create(subjectActor(ACTOR_A), subjectDto);

    expect(replay.id).toBe(first.id);
    expect(db.tables.subjects).toHaveLength(1);
  });
});
