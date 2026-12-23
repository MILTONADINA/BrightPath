import type { Prisma } from '@prisma/client';
import { signupSafeguardSql } from './signup-safeguards-sql.helper';
import { SignupApprovalBoundary } from './signup-approval-boundary.helper';
import { UnconfiguredSchoolPayment } from '../tenancy-lifecycle/trial-lifecycle.port';
import { SignupIntegrationModule } from './signup-integration.module';
import { signupTrialOffers } from './signup-published-trial-offer.helper';
import {
  refusingSignupTrialTerms,
  SIGNUP_TRIAL_TERMS,
} from './signup-trial-terms.port';

describe('safeguard statements as one parameterized Prisma query', () => {
  it('binds every value, repeats a reused placeholder and casts uuid and jsonb targets', async () => {
    const queryRaw = jest.fn().mockResolvedValue([{ id: 'row' }]);
    const id = '10000000-0000-4000-8000-000000000001';
    const sql = signupSafeguardSql({ $queryRaw: queryRaw });
    await expect(
      sql.query('SELECT $2, $1, $2, $3', [id, 4, '{"a":1}']),
    ).resolves.toEqual({ rows: [{ id: 'row' }] });
    const [statement] = queryRaw.mock.calls[0] as [Prisma.Sql];
    expect(statement.text).toBe('SELECT $1, $2::uuid, $3, $4::jsonb');
    expect(statement.values).toEqual([4, id, 4, '{"a":1}']);
    await sql.query('SELECT 1');
    const [bare] = queryRaw.mock.calls[1] as [Prisma.Sql];
    expect([bare.text, bare.values]).toEqual(['SELECT 1', []]);
  });
});

describe('delivered approver port bridge', () => {
  it('binds exact school/family/person and prompts only for the missing approver at an approval step', async () => {
    const decision = jest.fn().mockResolvedValue('APPROVER_NOT_NAMED_YET');
    const boundary = new SignupApprovalBoundary({ decision });
    const input = {
      organizationId: 'leaf-1',
      family: 'admissions.offer_terms',
      actorId: 'person-2',
      subjectId: 'person-1',
    };
    await expect(boundary.require(input)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_REQUIRED' },
    });
    expect(decision).toHaveBeenCalledWith(
      'leaf-1',
      'admissions.offer_terms',
      'person-2',
    );
    decision.mockResolvedValue('APPROVER_NOT_NAMED');
    await expect(boundary.require(input)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_NOT_GRANTED' },
    });
    decision.mockResolvedValue('NAMED_APPROVER');
    await expect(boundary.require(input)).resolves.toBeUndefined();
    const own = { ...input, actorId: input.subjectId };
    await expect(boundary.require(own)).rejects.toMatchObject({
      response: { code: 'SCHOOL_SELF_APPROVAL_REFUSED' },
    });
    // A one-person school: nobody is named, so the founder gets the prompt.
    decision.mockResolvedValue('APPROVER_NOT_NAMED_YET');
    await expect(boundary.require(own)).rejects.toMatchObject({
      response: { code: 'SCHOOL_APPROVER_REQUIRED' },
    });
  });
});

describe('INV-AUTHZ-554 the price and payment ports sign-up owns refuse by default', () => {
  const scope = { tenantId: 'tenant-1', schoolId: 'school-1' };

  it('is what the module binds for published trial terms', () => {
    const providers = Reflect.getMetadata(
      'providers',
      SignupIntegrationModule,
    ) as Array<{ provide?: symbol; useValue?: unknown }>;
    expect(
      providers.find((p) => p.provide === SIGNUP_TRIAL_TERMS)?.useValue,
    ).toBe(refusingSignupTrialTerms);
  });

  it('publishes no trial terms, so no offer is issued and nothing is written', async () => {
    const queryRaw = jest
      .fn()
      .mockResolvedValue([{ country_code: 'KE', currency: 'KES' }]);
    await expect(
      refusingSignupTrialTerms.read({ $queryRaw: queryRaw }, 'KE'),
    ).resolves.toBeNull();
    expect(queryRaw).not.toHaveBeenCalled();
    await expect(
      signupTrialOffers(refusingSignupTrialTerms)({ $queryRaw: queryRaw })(
        scope,
      ),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE' },
    });
    // The school's own read only; no offer is inserted.
    expect(queryRaw).toHaveBeenCalledTimes(1);
  });

  it('verifies no school payment', async () => {
    await expect(new UnconfiguredSchoolPayment().verify()).resolves.toBeNull();
  });
});
