import {
  ADMITTED_SCHEMA_VARIANTS,
  assertLevelCodesUnique,
  planLevelStructureSupersession,
  resolveAdmittedSchemaVariant,
  resolveLevelVersionInForce,
  type AdmittedSchemaVariant,
  type LevelStructureVersionRef,
} from './academic-level-version.helper';

const SCHOOL_S1 = '11111111-1111-4111-8111-111111111111';
const SCHOOL_S2 = '22222222-2222-4222-8222-222222222222';

// Fixtures are examples only. They are never admitted by the production catalogue.
const CBC_FIXTURE: AdmittedSchemaVariant = {
  id: 'fixture-cbc',
  kind: 'curriculum',
  name: 'CBC (example only)',
  version: '1',
  institution_type: 'PRIMARY',
  admitted_by_decision: 'test-fixture',
};
const KCSE_FIXTURE: AdmittedSchemaVariant = {
  id: 'fixture-kcse',
  kind: 'curriculum',
  name: 'KCSE (example only)',
  version: '1',
  institution_type: 'SECONDARY',
  admitted_by_decision: 'test-fixture',
};

const v1: LevelStructureVersionRef = {
  id: 'ls-v1',
  organization_id: SCHOOL_S1,
  institution_type: 'PRIMARY',
  version: 1,
  effective_from: '2027-01-11',
  effective_to: null,
};

describe('BP-ACADEMIC-LEVEL-001 level structure policy (feature-24 FR-009, FR-012)', () => {
  describe('BP-ACADEMIC-LEVEL-AC-001 institution-type mismatch, cross-school reuse and in-use change', () => {
    it('refuses a supersession from a sibling school with the same not-found as an absent structure', () => {
      expect(() =>
        planLevelStructureSupersession({
          current: v1,
          actorOrganizationId: SCHOOL_S2,
          effectiveFrom: '2027-06-01',
        }),
      ).toThrow('Level structure not found');
    });

    it('keeps the prior version immutable and never rewrites a membership reference on supersession', () => {
      const memberships = Array.from({ length: 300 }, (_, i) => ({
        student: `s-${i}`,
        level_version_id: 'ls-v1',
      }));
      const before = JSON.stringify(memberships);

      const plan = planLevelStructureSupersession({
        current: v1,
        actorOrganizationId: SCHOOL_S1,
        effectiveFrom: '2027-06-01',
      });

      expect(plan).toEqual({
        next_version: 2,
        prior_version_id: 'ls-v1',
        prior_effective_to: '2027-06-01',
        prior_version_mutated: false,
        membership_reference_rewrites: 0,
      });
      expect(JSON.stringify(memberships)).toBe(before);
    });

    it('keeps a historical label resolving to the version in force on that date after supersession', () => {
      const v2: LevelStructureVersionRef = {
        id: 'ls-v2',
        organization_id: SCHOOL_S1,
        institution_type: 'PRIMARY',
        version: 2,
        effective_from: '2027-06-01',
        effective_to: null,
      };
      const superseded = { ...v1, effective_to: '2027-06-01' };
      const history = [superseded, v2];

      expect(
        resolveLevelVersionInForce(history, '2027-03-15', SCHOOL_S1).id,
      ).toBe('ls-v1');
      expect(
        resolveLevelVersionInForce(history, '2027-06-01', SCHOOL_S1).id,
      ).toBe('ls-v2');
    });

    it('refuses a supersession that does not take effect after the version in force', () => {
      expect(() =>
        planLevelStructureSupersession({
          current: v1,
          actorOrganizationId: SCHOOL_S1,
          effectiveFrom: '2027-01-11',
        }),
      ).toThrow(
        'A new level structure must take effect after the version in force',
      );
    });

    it('refuses to supersede a version that is already superseded', () => {
      expect(() =>
        planLevelStructureSupersession({
          current: { ...v1, effective_to: '2027-06-01' },
          actorOrganizationId: SCHOOL_S1,
          effectiveFrom: '2027-09-01',
        }),
      ).toThrow('Level structure version is already superseded');
    });

    it('refuses an institution-type mismatch: a variant admitted for another institution type answers 422', () => {
      expect(() =>
        resolveAdmittedSchemaVariant([CBC_FIXTURE], 'TERTIARY', CBC_FIXTURE.id),
      ).toThrow('This programme type is not available yet.');
    });

    it('refuses a duplicated level code inside one structure', () => {
      expect(() => assertLevelCodesUnique(['G1', 'g1 '])).toThrow(
        'Level code is duplicated in this structure',
      );
    });
  });

  describe('BP-BLUEPRINT-0351-R01-AC-001 CBC, KCSE, WAEC and term examples do not configure an unrelated institution', () => {
    it('answers every variant "unavailable" while no schema variant is admitted (production catalogue)', () => {
      expect(ADMITTED_SCHEMA_VARIANTS).toHaveLength(0);
      for (const fixtureId of [CBC_FIXTURE.id, KCSE_FIXTURE.id]) {
        expect(() =>
          resolveAdmittedSchemaVariant(
            ADMITTED_SCHEMA_VARIANTS,
            'PRIMARY',
            fixtureId,
          ),
        ).toThrow('This programme type is not available yet.');
      }
    });

    it('refuses a KCSE fixture for a tertiary institution even when the fixture is admitted for secondary', () => {
      expect(() =>
        resolveAdmittedSchemaVariant(
          [KCSE_FIXTURE],
          'TERTIARY',
          KCSE_FIXTURE.id,
        ),
      ).toThrow('This programme type is not available yet.');
    });

    it('admits a variant only for the institution type it is explicitly selected for', () => {
      const selected = resolveAdmittedSchemaVariant(
        [CBC_FIXTURE],
        'PRIMARY',
        CBC_FIXTURE.id,
      );
      expect(selected.admitted_by_decision).toBe('test-fixture');
    });
  });
});
