import { Prisma } from '@prisma/client';
import {
  ASSESSMENT,
  CLASS,
  FakeAcademicDb,
  LEARNER_A,
  SCHOOL,
  SUBJECT,
  TEACHER,
  TENANT,
  actorFor,
  allowAssignment,
  seedSchool,
  uuid,
} from './academic-publication.spec-helper';
import { GradeDraftService } from './grade-draft.service';

/** Feature-02 target validity / INV-CONC-001. */
describe('INV-CONC-001 definition version at grade commit', () => {
  let db: FakeAcademicDb;
  let service: GradeDraftService;
  const actor = actorFor(TEACHER);
  const save = () =>
    service.saveDraft(actor, ASSESSMENT, LEARNER_A, {
      intent_id: uuid(),
      base_version: null,
      value: '15',
      drafted_max_value: '20',
    });
  const version = (number: number, max: string) => ({
    id: uuid(),
    definition_id: ASSESSMENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    version: number,
    max_score: new Prisma.Decimal(max),
  });
  let lock: jest.Mock;

  beforeEach(() => {
    db = new FakeAcademicDb();
    seedSchool(db);
    allowAssignment();
    db.tables.assessment_definitions = [
      {
        id: ASSESSMENT,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        cohort_id: CLASS,
        subject_id: SUBJECT,
      },
    ];
    db.tables.assessment_definition_versions = [version(1, '20')];
    lock = jest.fn(async () => [{ id: SCHOOL }]);
    Object.defineProperty(db, '$queryRaw', { value: lock });
    service = new GradeDraftService(db.asPrisma());
  });
  afterEach(() => jest.restoreAllMocks());

  it.each(['10', '20'])(
    'INV-CONC-001 BP-GRADE-DRAFT-001 refuses supersede between load and transaction (maximum %s)',
    async (max) => {
      const transaction = db.$transaction.bind(db);
      jest.spyOn(db, '$transaction').mockImplementation(async (effect) => {
        // Another request commits v2 after saveDraft captured v1, before its tx.
        db.tables.assessment_definition_versions.push(version(2, max));
        return transaction(effect);
      });
      await expect(save()).rejects.toMatchObject({
        code: 'GRADE.SCALE.CHANGED',
      });
      expect(lock).toHaveBeenCalledTimes(1);
      expect(db.rows('grade_versions')).toHaveLength(0);
      expect(db.rows('academic_publication_intents')).toHaveLength(0);
    },
  );

  it('INV-CONC-001 locks the supersede school before re-reading its version', async () => {
    lock.mockImplementation(
      async (sql: TemplateStringsArray, school: string, tenant: string) => {
        expect(sql.join(' ')).toContain('FOR UPDATE');
        expect(school).toBe(SCHOOL);
        expect(tenant).toBe(TENANT);
        // The re-read must happen after the lock, not before it.
        db.tables.assessment_definition_versions[0] = version(2, '20');
        return [{ id: SCHOOL }];
      },
    );
    await expect(save()).rejects.toMatchObject({ code: 'GRADE.SCALE.CHANGED' });
    expect(db.rows('grade_versions')).toHaveLength(0);
  });

  it('INV-CONC-001 accepts an unchanged definition using its locked maximum', async () => {
    const transaction = jest.spyOn(db, '$transaction');
    const result = await save();
    expect(result).toMatchObject({ value: '15', max_value: '20' });
    expect(lock).toHaveBeenCalledTimes(1);
    expect(transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
    });
  });

  it('INV-CONC-001 validates the mark against the maximum returned by the transactional read', async () => {
    lock.mockImplementation(async () => {
      db.tables.assessment_definition_versions[0].max_score =
        new Prisma.Decimal('10');
      return [{ id: SCHOOL }];
    });
    await expect(save()).rejects.toMatchObject({
      code: 'GRADE.VALUE.OUT_OF_RANGE',
    });
    expect(db.rows('grade_versions')).toHaveLength(0);
  });
});
