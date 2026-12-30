import type { ExecutionContext } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { ErrorCode } from '../common/errors/error-codes';
import { ApplicationProtectedFieldGuard } from './application-intake.controller';
import { contactDigest } from './application-intake-policy.helper';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { AuthCeremoniesSubmitApplicationDto } from './dto/auth-ceremonies-application.dto';

// US-05.5 independent test (P3, disabled in release 1): a file reference is
// rejected rather than trusted, a protected field is refused, a duplicate
// contact is matched only inside one school, and the operation stays disabled.
// Lost-response replay and duplicate acknowledgement: fr-005-application-intake.spec.ts.

const SCHOOL_A = '20000000-0000-4000-8000-0000000055a1';
const SCHOOL_B = '20000000-0000-4000-8000-0000000055b1';
const BODY = {
  organization_id: SCHOOL_A,
  intended_period: '2027-T1',
  applicant_given_name: 'Ama',
  applicant_family_name: 'Mensah',
  applicant_date_of_birth: '2016-03-01',
  contact_email: 'family@example.org',
  intent_id: 'intent-app-0551',
};

describe('US-05.5 minimum-data application', () => {
  it('runs the sequence', () => {
    expect(
      isCeremonyRowAdmitted('BP-APPLICATION-SUBMIT-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);

    const withFile = plainToInstance(AuthCeremoniesSubmitApplicationDto, {
      ...BODY,
      attachment_ids: ['quarantined'],
    });
    expect(
      validateSync(withFile, { whitelist: true, forbidNonWhitelisted: true })
        .length,
    ).toBeGreaterThan(0);

    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ body: { ...BODY, religion: 'x' } }),
      }),
    };
    expect(() =>
      new ApplicationProtectedFieldGuard().canActivate(
        ctx as unknown as ExecutionContext,
      ),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.APPLICATION_FIELD_PROTECTED }),
    );

    expect(contactDigest(SCHOOL_A, 'Family@Example.org ')).toBe(
      contactDigest(SCHOOL_A, 'family@example.org'),
    );
    expect(contactDigest(SCHOOL_A, 'family@example.org')).not.toBe(
      contactDigest(SCHOOL_B, 'family@example.org'),
    );

    const clean = plainToInstance(AuthCeremoniesSubmitApplicationDto, BODY);
    expect(
      validateSync(clean, { whitelist: true, forbidNonWhitelisted: true }),
    ).toEqual([]);
  });
});
