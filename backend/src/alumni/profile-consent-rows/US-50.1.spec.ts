/** BPB-ALUMNI-PROFILE-CONSENT (feature 50) row behaviour spec: US-50.1. */
import { NotFoundException } from '@nestjs/common';
import {
  CONSENT_TABLES,
  makeFakePrisma,
  SCHOOL,
  STUDENT,
  TENANT,
} from '../alumni-consent-fake.spec-helper';
import { convertStudentToAlumni } from '../alumni-conversion.helper';
import {
  ALUMNI_MEMBERSHIP_REQUESTS,
  isConsentSource,
} from '../../common/graph-alumni-profile-consent-policy-helper';
import {
  assertAlumniSubjectSurfaceEnabled,
  ALUMNI_PROFILE_CONSENT_SUBJECT_SURFACE_ENABLED,
} from '../../common/capabilities/alumni-profile-consent.capabilities';
import { ConvertToAlumniDto } from '../dto/alumni.dto';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

describe('US-50.1 graduation grants no consent and no purpose', () => {
  it('US-50.1 graduating an adult while asking for directory, fundraising and mentorship creates none', async () => {
    const db = makeFakePrisma();
    db.students.rows.push({
      id: STUDENT,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      deleted_at: null,
    });
    const out = await convertStudentToAlumni(
      db as never,
      STUDENT,
      TENANT,
      2025,
      {
        tenantWide: true,
        organizationIds: [],
      },
    );
    expect(Object.values(out.grant_states).every((s) => s === 'NONE')).toBe(
      true,
    );
    for (const t of CONSENT_TABLES.filter((n) => n.startsWith('alumni_'))) {
      expect(db[t].rows).toHaveLength(0);
    }
  });

  it('US-50.1 the conversion contract carries no membership flag', () => {
    const dto = plainToInstance(ConvertToAlumniDto, {
      graduationYear: 2025,
      directory: true,
    });
    expect(Object.keys(new ConvertToAlumniDto())).not.toEqual(
      expect.arrayContaining([...ALUMNI_MEMBERSHIP_REQUESTS]),
    );
    return validate(dto, { whitelist: true, forbidNonWhitelisted: true }).then(
      (errors) => expect(errors.map((e) => e.property)).toContain('directory'),
    );
  });

  it('US-50.1 an institutional objective publishes nothing and no subject surface is open', () => {
    expect(
      isConsentSource({ kind: 'INSTITUTION_OBJECTIVE', objective: 'giving' }),
    ).toBe(false);
    expect(ALUMNI_PROFILE_CONSENT_SUBJECT_SURFACE_ENABLED).toBe(false);
    expect(() => assertAlumniSubjectSurfaceEnabled()).toThrow(
      NotFoundException,
    );
  });
});
