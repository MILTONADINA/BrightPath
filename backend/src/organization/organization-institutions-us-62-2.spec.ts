import {
  ALL_SETUP_OPERATIONS,
  OWNER_TENANT_WIDE,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

/** US-62.2 Gherkin: "A university is still one school leaf" (BP-BLUEPRINT-0496-AC-001). */
describe('US-62.2 BP-BLUEPRINT-0496-AC-001: A university is still one school leaf', () => {
  it.each(['UNIVERSITY', 'COLLEGE', 'POLYTECHNIC', 'TVET', 'PRIMARY'] as const)(
    'Given a tenant creating a %s profile, When created, Then organizations.type stays school with exactly one schools row',
    async (institution_type) => {
      const tiers = ['university', 'college', 'polytechnic', 'tvet'].map(
        (t) => `institution_model.tier.${t}`,
      );
      const s = buildServices(
        OWNER_TENANT_WIDE,
        activationSource([...ALL_SETUP_OPERATIONS, ...tiers]),
      );
      const out = await s.institutions.create(
        actor,
        createDto({ institution_type }),
        `key-${institution_type}`,
      );
      const types = new Set(s.tables.organizations.map((o) => o.type));
      expect(types).toEqual(new Set(['group', 'school']));
      expect(out.organization_type).toBe('school');
      expect(
        s.tables.schools.filter(
          (r) => r.organization_id === out.organization_id,
        ),
      ).toHaveLength(1);
      expect(out.taxonomy.institution_type).toBe(institution_type);
    },
  );
});
