/**
 * BP-GLOBAL-AC-005 rows 16 and 17 (FR-006, FR-003): a lost response on a level
 * structure or subject version mutation is retried online under the same
 * intent. The server replays the first outcome with no second effect, and a
 * different request under the same key is refused before any write.
 *
 * Each test runs the real intent helper through the real service. The first
 * call's stored intent is handed back as the lost-response retry would find it.
 */
import { Type } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import {
  actorInSchool,
  levelBody,
  mockPrisma,
  MockPrisma,
  SCHOOL,
  STRUCTURE,
  structureRow,
  SUBJECT,
  subjectRow,
  VARIANT,
  withSchoolAndVariant,
  pinToday,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicyLevelStructureService } from './locale-policy-level-structure.service';
import { LocalePolicyRefusalException } from './locale-policy-request';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

/** The service under test, wired to the mock client through Nest DI (no cast). */
async function serviceWith<T>(type: Type<T>, db: MockPrisma): Promise<T> {
  const module: TestingModule = await Test.createTestingModule({
    providers: [type, { provide: PrismaService, useValue: db }],
  }).compile();
  return module.get(type);
}

/** The first call's intent record, as the lost-response retry would find it. */
function storeFirstOutcome(db: MockPrisma): void {
  const stored = db.locale_policy_effect_intents.create.mock.calls[0][0].data;
  db.locale_policy_effect_intents.findUnique.mockResolvedValue({
    effect_digest: stored.effect_digest,
    actor_id: stored.actor_id,
    response: stored.response,
  });
}

async function refusalOf(work: Promise<unknown>): Promise<string> {
  const error = await work.catch((e: unknown) => e);
  expect(error).toBeInstanceOf(LocalePolicyRefusalException);
  return (error as LocalePolicyRefusalException).refusal;
}

const levelSupersedeBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-level-supersede-ac5',
  schema_variant_id: VARIANT,
  effective_from: '2028-01-01',
  levels: [{ code: 'L1', name: 'Level one', ordinal: 1 }],
  base_version_no: 1,
  ...over,
});

const subjectCreateBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-subject-create-ac5',
  organization_id: SCHOOL,
  code: 'MATH',
  name: 'Mathematics',
  curriculum_version: '2027',
  schema_variant_id: VARIANT,
  effective_from: '2027-01-01',
  ...over,
});

const subjectSupersedeBody = (over: Record<string, unknown> = {}) => ({
  intent_id: 'intent-subject-supersede-ac5',
  name: 'Mathematics II',
  curriculum_version: '2028',
  schema_variant_id: VARIANT,
  base_version_no: 1,
  effective_from: '2028-01-01',
  ...over,
});

const levelService = (db: MockPrisma) =>
  serviceWith(LocalePolicyLevelStructureService, db);
const subjectService = (db: MockPrisma) =>
  serviceWith(LocalePolicySubjectService, db);

pinToday();

describe('AC-005 lost-response replay: level structures (BP-ACADEMIC-LEVEL-001)', () => {
  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a lost level-structure create response retries under the same intent and replays the first version without a second version row', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.create.mockResolvedValue(structureRow());
    const service = await levelService(db);
    const first = await service.create(actorInSchool(), levelBody());
    storeFirstOutcome(db);
    const retry = await service.create(actorInSchool(), levelBody());
    expect(retry).toEqual(first);
    expect(db.academic_level_structures.create).toHaveBeenCalledTimes(1);
    expect(db.locale_policy_effect_intents.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a different level-structure create under the same intent is refused before any write', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.create.mockResolvedValue(structureRow());
    const service = await levelService(db);
    await service.create(actorInSchool(), levelBody());
    storeFirstOutcome(db);
    const different = levelBody({
      levels: [{ code: 'X1', name: 'Other level', ordinal: 1 }],
    });
    expect(await refusalOf(service.create(actorInSchool(), different))).toBe(
      'IDEMPOTENCY_KEY_REUSED',
    );
    expect(db.academic_level_structures.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a lost level-structure supersede response retries under the same intent and replays the first version without a second version row', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.findFirst.mockResolvedValue(structureRow());
    db.academic_level_structures.create.mockResolvedValue(
      structureRow({
        id: 'structure-v2',
        version_no: 2,
        prior_version_id: STRUCTURE,
        effective_from: new Date('2028-01-01T00:00:00.000Z'),
      }),
    );
    const service = await levelService(db);
    const first = await service.supersede(
      actorInSchool(),
      STRUCTURE,
      SCHOOL,
      levelSupersedeBody(),
    );
    storeFirstOutcome(db);
    const retry = await service.supersede(
      actorInSchool(),
      STRUCTURE,
      SCHOOL,
      levelSupersedeBody(),
    );
    expect(retry).toEqual(first);
    expect(db.academic_level_structures.findFirst).toHaveBeenCalledTimes(1);
    expect(db.academic_level_structures.updateMany).toHaveBeenCalledTimes(1);
    expect(db.academic_level_structures.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-LEVEL-001 FR-006] a different level-structure supersede under the same intent is refused before any write', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_level_structures.findFirst.mockResolvedValue(structureRow());
    db.academic_level_structures.create.mockResolvedValue(
      structureRow({ id: 'structure-v2', version_no: 2 }),
    );
    const service = await levelService(db);
    await service.supersede(
      actorInSchool(),
      STRUCTURE,
      SCHOOL,
      levelSupersedeBody(),
    );
    storeFirstOutcome(db);
    const different = levelSupersedeBody({ effective_from: '2029-01-01' });
    expect(
      await refusalOf(
        service.supersede(actorInSchool(), STRUCTURE, SCHOOL, different),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(db.academic_level_structures.updateMany).toHaveBeenCalledTimes(1);
    expect(db.academic_level_structures.create).toHaveBeenCalledTimes(1);
  });
});

describe('AC-005 lost-response replay: subject versions (BP-ACADEMIC-SUBJECT-001)', () => {
  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a lost subject create response retries under the same intent and replays the first subject without a second row', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.create.mockResolvedValue(subjectRow());
    const service = await subjectService(db);
    const first = await service.create(actorInSchool(), subjectCreateBody());
    storeFirstOutcome(db);
    const retry = await service.create(actorInSchool(), subjectCreateBody());
    expect(retry).toEqual(first);
    expect(db.academic_subject_versions.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a different subject create under the same intent is refused before any write', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.create.mockResolvedValue(subjectRow());
    const service = await subjectService(db);
    await service.create(actorInSchool(), subjectCreateBody());
    storeFirstOutcome(db);
    const different = subjectCreateBody({ code: 'SCI', name: 'Science' });
    expect(await refusalOf(service.create(actorInSchool(), different))).toBe(
      'IDEMPOTENCY_KEY_REUSED',
    );
    expect(db.academic_subject_versions.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a lost subject supersede response retries under the same intent and replays the first version', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(null);
    db.academic_subject_versions.create.mockResolvedValue(
      subjectRow({
        id: 'subject-v2',
        version_no: 2,
        prior_version_id: SUBJECT,
        name: 'Mathematics II',
        name_normalized: 'mathematics ii',
        curriculum_version: '2028',
      }),
    );
    const service = await subjectService(db);
    const first = await service.supersede(
      actorInSchool(),
      SUBJECT,
      SCHOOL,
      subjectSupersedeBody(),
    );
    storeFirstOutcome(db);
    const retry = await service.supersede(
      actorInSchool(),
      SUBJECT,
      SCHOOL,
      subjectSupersedeBody(),
    );
    expect(retry).toEqual(first);
    expect(db.academic_subject_versions.findFirst).toHaveBeenCalledTimes(2);
    expect(db.academic_subject_versions.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a different subject supersede under the same intent is refused before any write', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(null);
    db.academic_subject_versions.create.mockResolvedValue(
      subjectRow({
        id: 'subject-v2',
        version_no: 2,
        prior_version_id: SUBJECT,
      }),
    );
    const service = await subjectService(db);
    await service.supersede(
      actorInSchool(),
      SUBJECT,
      SCHOOL,
      subjectSupersedeBody(),
    );
    storeFirstOutcome(db);
    const different = subjectSupersedeBody({ name: 'Advanced maths' });
    expect(
      await refusalOf(
        service.supersede(actorInSchool(), SUBJECT, SCHOOL, different),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(db.academic_subject_versions.create).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a lost subject archive response retries under the same intent and replays the archived version', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(subjectRow({ status: 'archived' }));
    const service = await subjectService(db);
    const archiveBody = {
      intent_id: 'intent-subject-archive-ac5',
      base_version_no: 1,
    };
    const first = await service.archive(
      actorInSchool(),
      SUBJECT,
      SCHOOL,
      archiveBody,
    );
    expect(first.status).toBe('archived');
    storeFirstOutcome(db);
    const retry = await service.archive(
      actorInSchool(),
      SUBJECT,
      SCHOOL,
      archiveBody,
    );
    expect(retry).toEqual(first);
    expect(db.academic_subject_versions.updateMany).toHaveBeenCalledTimes(1);
  });

  it('[BP-GLOBAL-AC-005 BP-ACADEMIC-SUBJECT-001 FR-006] a different archive under the same intent is refused before any write', async () => {
    const db = mockPrisma();
    withSchoolAndVariant(db);
    db.academic_subject_versions.findFirst
      .mockResolvedValueOnce(subjectRow())
      .mockResolvedValueOnce(subjectRow({ status: 'archived' }));
    const service = await subjectService(db);
    await service.archive(actorInSchool(), SUBJECT, SCHOOL, {
      intent_id: 'intent-subject-archive-ac5',
      base_version_no: 1,
    });
    storeFirstOutcome(db);
    expect(
      await refusalOf(
        service.archive(actorInSchool(), SUBJECT, SCHOOL, {
          intent_id: 'intent-subject-archive-ac5',
          base_version_no: 2,
        }),
      ),
    ).toBe('IDEMPOTENCY_KEY_REUSED');
    expect(db.academic_subject_versions.updateMany).toHaveBeenCalledTimes(1);
  });
});
