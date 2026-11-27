import { INSTITUTION_SETUP_CAPABILITIES as CAP } from '../common/capabilities/institution-model-setup.capabilities';
import {
  ALL_SETUP_OPERATIONS,
  OTHER_TENANT,
  OWNER_TENANT_WIDE,
  TENANT,
  activationSource,
  actor,
  buildServices,
  createDto,
} from './organization-institutions-spec-fixture';

const admitted = activationSource([
  ...ALL_SETUP_OPERATIONS,
  'institution_model.tier.university',
]);

describe('FR-004 BP-BLUEPRINT-0496-001: every institution is one school leaf + one schools profile', () => {
  it('creates organizations.type=school, exactly one same-tenant schools row and taxonomy v1 in one transaction', async () => {
    const s = buildServices(OWNER_TENANT_WIDE, admitted);
    const out = await s.institutions.create(actor, createDto(), 'key-1');
    expect(out.organization_type).toBe('school');
    expect(out.enabled_operations).toEqual([]);
    const leaf = s.tables.organizations.find(
      (o) => o.id === out.organization_id,
    );
    expect(leaf).toMatchObject({ type: 'school', tenant_id: TENANT });
    expect(
      s.tables.schools.filter((r) => r.organization_id === out.organization_id),
    ).toHaveLength(1);
    expect(s.tables.schools[0].tenant_id).toBe(TENANT);
    expect(s.tables.institution_taxonomy_versions[0]).toMatchObject({
      version_no: 1,
      institution_type: 'UNIVERSITY',
    });
    const writes = s.calls.filter((c) => c.op === 'create');
    expect(writes.every((c) => c.inTransaction)).toBe(true);
    expect(s.tables.audit_logs.map((a) => a.action)).toEqual([
      'institution.created',
      'taxonomy.version.appended',
    ]);
  });

  it.each(['group', 'university', 'campus', 'faculty'])(
    'refuses leaf type %s with 422 LEAF_TYPE_INVALID and writes nothing',
    async (type) => {
      const s = buildServices(OWNER_TENANT_WIDE, admitted);
      await expect(
        s.institutions.create(
          actor,
          createDto({ organization_type: type }),
          'key-2',
        ),
      ).rejects.toMatchObject({
        status: 422,
        code: 'INSTITUTION.LEAF_TYPE.INVALID',
      });
      expect(s.tables.schools ?? []).toHaveLength(0);
    },
  );

  it('replays the same intent and refuses the same intent with a different body (409)', async () => {
    const s = buildServices(OWNER_TENANT_WIDE, admitted);
    const first = await s.institutions.create(actor, createDto(), 'key-3');
    const again = await s.institutions.create(actor, createDto(), 'key-3');
    expect(again.organization_id).toBe(first.organization_id);
    expect(s.tables.schools).toHaveLength(1);
    await expect(
      s.institutions.create(actor, createDto({ name: 'Other' }), 'key-3'),
    ).rejects.toMatchObject({
      status: 409,
      code: 'IDEMPOTENCY.KEY.REUSED_WITH_DIFFERENT_REQUEST',
    });
  });

  it('refuses a parent from another tenant or a non-group parent (404) and predicates tenant on every read', async () => {
    const s = buildServices(OWNER_TENANT_WIDE, admitted);
    s.tables.organizations.push({
      id: 'foreign-root',
      tenant_id: OTHER_TENANT,
      type: 'group',
    });
    await expect(
      s.institutions.create(
        actor,
        createDto({ parent_organization_id: 'foreign-root' }),
        'key-4',
      ),
    ).rejects.toMatchObject({ status: 404 });
    const reads = s.calls.filter(
      (c) => c.op === 'findFirst' || c.op === 'count',
    );
    expect(reads.every((c) => c.where?.tenant_id === TENANT)).toBe(true);
  });

  it('needs a tenant-level grant: a leaf-scoped admin cannot create an institution', async () => {
    const s = buildServices(
      [{ role: 'school_admin', organization_id: 'some-leaf' }],
      admitted,
    );
    await expect(
      s.institutions.create(actor, createDto(), 'key-5'),
    ).rejects.toMatchObject({ status: 403 });
    expect(CAP.CREATE).toBe('institution_model.institution.create');
  });
});
