/**
 * features/feature-24 VR-1 (PROVISIONAL, ledger BM-092) for a subject version.
 * Every subject route is still refused by its PENDING register cells, so the
 * variant rule of the subject write is proved on the service itself.
 */
import {
  actorInSchool,
  mockPrisma,
  neutralVariantRow,
  SCHOOL,
  subjectRow,
  VARIANT,
} from './locale-policy-fixtures.spec-helper';
import { LocalePolicySubjectService } from './locale-policy-subject.service';

const saved = process.env.NODE_ENV;
afterEach(() => {
  process.env.NODE_ENV = saved;
});

function create(env: string | undefined, code: string) {
  if (env === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = env;
  const db = mockPrisma();
  db.organizations.findFirst.mockResolvedValue({ id: SCHOOL, type: 'school' });
  db.institution_schema_variants.findUnique.mockResolvedValue(
    neutralVariantRow({ code }),
  );
  db.academic_subject_versions.create.mockResolvedValue(subjectRow());
  const done = new LocalePolicySubjectService(db as never).create(
    actorInSchool(),
    {
      intent_id: 'intent-subject-variant',
      organization_id: SCHOOL,
      code: 'MATH',
      name: 'Mathematics',
      curriculum_version: '2027',
      schema_variant_id: VARIANT,
      effective_from: '2027-01-01',
    } as never,
  );
  return { done, written: db.academic_subject_versions.create };
}

describe('VR-1 subject version', () => {
  it.each(['test', 'development'])('%s adopts the variant', async (env) => {
    const { done, written } = create(env, 'SCHOOL-DEFINED');
    await done;
    expect(written).toHaveBeenCalledTimes(1);
  });

  it.each(['production', 'staging', undefined])(
    'a restricted or unmarked runtime (%s) refuses it and writes nothing',
    async (env) => {
      const { done, written } = create(env, 'SCHOOL-DEFINED');
      await expect(done).rejects.toMatchObject({ status: 422 });
      expect(written).not.toHaveBeenCalled();
    },
  );

  it.each(['test', 'production'])(
    '%s leaves a variant that is not listed as it was',
    async (env) => {
      const { done, written } = create(env, 'SCHOOL-OWN');
      await done;
      expect(written).toHaveBeenCalledTimes(1);
    },
  );
});
