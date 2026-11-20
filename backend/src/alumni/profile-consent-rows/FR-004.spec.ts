/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-004. */
import { NotFoundException } from '@nestjs/common';
import {
  ALUMNUS,
  buildConsentWorld,
  makeFakePrisma,
  OTHER_SCHOOL,
  STUDENT,
  TENANT,
  USER,
} from '../alumni-consent-fake.spec-helper';
import {
  resolveStaffCtx,
  resolveSubjectCtx,
} from '../alumni-consent-context.helper';
import { convertStudentToAlumni } from '../alumni-conversion.helper';
import { admitAlumniAggregate } from '../../common/graph-alumni-profile-consent-policy-helper';

const FULL = {
  tenant_id: 't',
  organization_id: 'o',
  identity_version: 1,
  purpose: 'DIRECTORY',
  transitions: [{ version: 1, actor_id: 'u' }],
};

describe('BP-BLUEPRINT-0686-001 FR-004 an aggregate without scope, version, partition or history is refused', () => {
  it('BP-BLUEPRINT-0686-001 FR-004 admits only a complete aggregate', () => {
    expect(admitAlumniAggregate(FULL)).toEqual({ ok: true });
    expect(admitAlumniAggregate({ ...FULL, tenant_id: null })).toMatchObject({
      reason: 'tenant_missing',
    });
    expect(
      admitAlumniAggregate({ ...FULL, organization_id: null }),
    ).toMatchObject({ reason: 'leaf_missing' });
    expect(
      admitAlumniAggregate({ ...FULL, identity_version: 0 }),
    ).toMatchObject({ reason: 'identity_version_missing' });
    expect(admitAlumniAggregate({ ...FULL, purpose: 'ANY' })).toMatchObject({
      reason: 'purpose_partition_missing',
    });
    expect(
      admitAlumniAggregate({
        ...FULL,
        transitions: [{ version: 2, actor_id: null }],
      }),
    ).toMatchObject({
      reason: 'transition_history_missing',
    });
  });

  it('BP-BLUEPRINT-0686-001 FR-004 an identity without its own leaf school is refused on every path', async () => {
    const { db, deps } = await buildConsentWorld();
    db.alumni.rows[0].organization_id = null;
    await expect(resolveSubjectCtx(deps, TENANT, USER)).rejects.toMatchObject({
      code: 'ALUMNI.AGGREGATE.INCOMPLETE',
    });
  });

  it('BP-BLUEPRINT-0686-001 FR-004 a staff actor scoped to another leaf school cannot reach the alumnus', async () => {
    const { deps } = await buildConsentWorld();
    await expect(
      resolveStaffCtx(deps, TENANT, ALUMNUS, USER, {
        tenantWide: false,
        organizationIds: [OTHER_SCHOOL],
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-BLUEPRINT-0686-001 FR-004 a student without a leaf school is never converted', async () => {
    const db = makeFakePrisma();
    db.students.rows.push({
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: null,
      deleted_at: null,
    });
    await expect(
      convertStudentToAlumni(db as never, STUDENT, TENANT, 2025, {
        tenantWide: true,
        organizationIds: [],
      }),
    ).rejects.toMatchObject({ code: 'ALUMNI.AGGREGATE.INCOMPLETE' });
    expect(db.alumni.rows).toHaveLength(0);
  });
});
