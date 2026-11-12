import { DomainException } from '../common/errors/domain.exception';
import {
  convertStudentToAlumni,
  refuseNonConformingAlumniWrite,
} from './alumni-conversion.helper';
import {
  CONSENT_TABLES,
  makeFakePrisma,
  OTHER_SCHOOL,
  SCHOOL,
  STUDENT,
  TENANT,
} from './alumni-consent-fake.spec-helper';
import { readPurposeGrantStates } from './alumni-purpose-grants.helper';
import { readDirectoryStatus } from './alumni-directory-state.helper';
import type { AlumniConsentCtx } from './alumni-consent-context.helper';

const TENANT_WIDE = { tenantWide: true, organizationIds: [] };
const NOW = new Date('2026-11-10T12:00:00Z');

function seedStudent(db: ReturnType<typeof makeFakePrisma>, org = SCHOOL) {
  db.students.rows.push({
    id: STUDENT,
    tenant_id: TENANT,
    organization_id: org,
    deleted_at: null,
  });
}

describe('FR-001 / US-50.1 conversion creates identity only', () => {
  it('FR-001 creates one private identity and zero grant, state, contact or text rows', async () => {
    const db = makeFakePrisma();
    seedStudent(db);
    const result = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    expect(db.alumni.rows).toHaveLength(1);
    for (const table of CONSENT_TABLES.filter(
      (t) => t !== 'alumni' && t !== 'students',
    )) {
      expect(db[table].rows).toHaveLength(0);
    }
    expect(result.directory_state).toBe('PRIVATE');
    expect(Object.values(result.grant_states)).toEqual([
      'NONE',
      'NONE',
      'NONE',
      'NONE',
      'NONE',
    ]);
  });

  it('US-50.1 every consent read after conversion returns opt-out', async () => {
    const db = makeFakePrisma();
    seedStudent(db);
    const created = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    const ctx: AlumniConsentCtx = {
      tenantId: TENANT,
      organizationId: SCHOOL,
      alumniId: created.id,
      identityVersion: 1,
      actorUserId: null,
      actorKind: 'STAFF',
    };
    const deps = { prisma: db as never, now: () => NOW };
    const states = await readPurposeGrantStates(deps, ctx);
    expect(states.every((s) => s.state === 'NONE')).toBe(true);
    expect(await readDirectoryStatus(deps, ctx)).toMatchObject({
      state: 'PRIVATE',
      discoverable: false,
    });
  });

  it('FR-002 writes is_contactable false so the legacy Boolean never reads as consent', async () => {
    const db = makeFakePrisma();
    seedStudent(db);
    await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    expect(db.alumni.rows[0]).toMatchObject({
      is_contactable: false,
      current_email: null,
      current_phone: null,
    });
  });

  it('FR-004 stamps the leaf school and identity version on the identity', async () => {
    const db = makeFakePrisma();
    seedStudent(db);
    await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    expect(db.alumni.rows[0]).toMatchObject({
      organization_id: SCHOOL,
      identity_version: 1,
    });
  });

  it('FR-004 refuses a student whose leaf school is unknown', async () => {
    const db = makeFakePrisma();
    seedStudent(db, null as unknown as string);
    await expect(
      convertStudentToAlumni(db as never, STUDENT, TENANT, 2025, TENANT_WIDE),
    ).rejects.toMatchObject({
      response: { code: 'ALUMNI.AGGREGATE.INCOMPLETE' },
    });
    expect(db.alumni.rows).toHaveLength(0);
  });

  it('US-50.1 a replayed conversion returns the first identity and creates nothing', async () => {
    const db = makeFakePrisma();
    seedStudent(db);
    const first = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    const second = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      TENANT_WIDE,
    );
    expect(second.id).toBe(first.id);
    expect(second.replayed).toBe(true);
    expect(db.alumni.rows).toHaveLength(1);
  });

  it('FR-004 refuses a student outside the caller school scope', async () => {
    const db = makeFakePrisma();
    seedStudent(db, OTHER_SCHOOL);
    await expect(
      convertStudentToAlumni(db as never, STUDENT, TENANT, 2025, {
        tenantWide: false,
        organizationIds: [SCHOOL],
      }),
    ).rejects.toThrow();
    expect(db.alumni.rows).toHaveLength(0);
  });
});

describe('FR-005 / FR-002 / FR-008 non-conforming alumni writes', () => {
  it('FR-005 refuses a graduation year or degree edit with ALUMNI.AWARD.AUTHORITY_ONLY', () => {
    for (const body of [
      { graduation_year: 2020 },
      { degree_obtained: 'PhD' },
    ]) {
      try {
        refuseNonConformingAlumniWrite(body);
        throw new Error('not refused');
      } catch (err) {
        expect(err).toBeInstanceOf(DomainException);
        expect((err as DomainException).code).toBe(
          'ALUMNI.AWARD.AUTHORITY_ONLY',
        );
      }
    }
  });

  it('FR-002 refuses a staff write of is_contactable or contact copies', () => {
    for (const body of [
      { is_contactable: true },
      { current_email: 'a@b.c' },
      { current_phone: '+254' },
      { linkedin_url: 'https://linkedin.com/in/x' },
    ]) {
      expect(() => refuseNonConformingAlumniWrite(body)).toThrow(
        DomainException,
      );
    }
  });

  it('FR-005 lets an identity-only edit through', () => {
    expect(() =>
      refuseNonConformingAlumniWrite({ full_name: 'A' }),
    ).not.toThrow();
  });
});
