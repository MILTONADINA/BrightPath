/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: FR-001. */
import {
  CONSENT_TABLES,
  makeFakePrisma,
  ROW_NOW,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import { convertStudentToAlumni } from '../alumni-conversion.helper';
import { resolveStaffCtx } from '../alumni-consent-context.helper';
import { readPurposeGrantStates } from '../alumni-purpose-grants.helper';
import { readDirectoryStatus } from '../alumni-directory-state.helper';
import {
  ALUMNI_GRANT_PURPOSES,
  conversionGrantStates,
} from '../../common/graph-alumni-profile-consent-policy-helper';

const SCOPE = { tenantWide: true, organizationIds: [] as string[] };

function seedStudent() {
  const db = makeFakePrisma();
  db.students.rows.push({
    id: STUDENT,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    deleted_at: null,
  });
  return db;
}

describe('BP-BLUEPRINT-0684-001 FR-001 graduation creates identity only and every purpose reads opt-out', () => {
  it('BP-BLUEPRINT-0684-001 FR-001 converting a student writes one alumni identity and no purpose, field, directory or contact row', async () => {
    const db = seedStudent();
    const out = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      SCOPE,
    );
    expect(db.alumni.rows).toHaveLength(1);
    for (const t of CONSENT_TABLES.filter((n) => n.startsWith('alumni_'))) {
      expect(db[t].rows).toHaveLength(0);
    }
    expect(out.directory_state).toBe('PRIVATE');
    expect(out.grant_states).toEqual(conversionGrantStates());
  });

  it('BP-BLUEPRINT-0684-001 FR-001 every purpose of the new identity reads NONE and the directory is private', async () => {
    const db = seedStudent();
    const out = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      SCOPE,
    );
    const ctx = await resolveStaffCtx(
      { prisma: db as never },
      TENANT,
      out.id,
      null,
      SCOPE,
    );
    const deps = { prisma: db as never, now: () => ROW_NOW };
    const states = await readPurposeGrantStates(deps, ctx);
    expect(states.map((s) => s.purpose)).toEqual([...ALUMNI_GRANT_PURPOSES]);
    expect(states.every((s) => s.state === 'NONE' && s.version === 0)).toBe(
      true,
    );
    expect(await readDirectoryStatus(deps, ctx)).toMatchObject({
      state: 'PRIVATE',
      discoverable: false,
    });
  });

  it('BP-BLUEPRINT-0684-001 FR-001 a replayed conversion returns the first identity and still creates no grant', async () => {
    const db = seedStudent();
    const first = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      SCOPE,
    );
    const again = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      SCOPE,
    );
    expect(again.id).toBe(first.id);
    expect(again.replayed).toBe(true);
    expect(db.alumni.rows).toHaveLength(1);
    expect(db.alumni_purpose_grants.rows).toHaveLength(0);
  });
});
