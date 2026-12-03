/**
 * US-75.5 / FR-015 (auth): approving one provider-backed identity factor
 * leaves a sibling factor of the SAME provider, account and environment
 * denied. Admission runs at the factor's provider effect point (code delivery)
 * and never on the password or session path. A denial is a sanitized audit
 * fact inside a tenant and never an exception.
 */
import { AuthFactorAdmissionService } from './auth-factor-admission.service';
import {
  PROVIDER_BACKED_FACTORS,
  isProviderBackedFactor,
  type ProviderBackedFactor,
} from './auth-factor-admission.helper';
import { AuthVerificationService } from './auth-verification.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { RateLimitService } from '../cache/rate-limit.service';
import type { EmailService } from '../communication/email/email.service';
import { SystemEmailCodeCustody } from '../communication/email/system-email/system-email-code-custody.helper';

const NOW = new Date('2026-11-10T12:00:00Z');
const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const ADDRESS = 'canary.parent@example.test';

type Row = Record<string, unknown>;

const identity = {
  provider: 'fixture-idp',
  accountRef: 'acct-1',
  environment: 'SANDBOX' as const,
};

function decisionRow(operation: string): Row {
  return {
    id: `dec-${operation}`,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    family: 'IDENTITY',
    operation,
    provider: identity.provider,
    account_ref: identity.accountRef,
    environment: identity.environment,
    country: 'KE',
    currency: null,
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: new Date('2027-01-01T00:00:00Z'),
    revoked_at: null,
  };
}

function fakePrisma(decisions: Row[]) {
  const audit: Row[] = [];
  const raw = {
    organizations: {
      findFirst: jest.fn(async ({ where }: { where: Row }) =>
        where.id === SCHOOL && where.tenant_id === TENANT
          ? { tenants: { country_code: 'KE' } }
          : null,
      ),
    },
    provider_operation_decisions: {
      findMany: jest.fn(async ({ where }: { where: Row }) =>
        decisions.filter((d) =>
          Object.entries(where).every(([k, v]) => d[k] === v),
        ),
      ),
    },
    audit_logs: {
      create: jest.fn(async ({ data }: { data: Row }) => {
        audit.push(data);
        return data;
      }),
    },
    verification_codes: {
      create: jest.fn(async () => ({
        id: '11111111-1111-4111-8111-111111111111',
      })),
      findFirst: jest.fn(async () => null),
    },
  };
  return { prisma: raw as unknown as PrismaService, raw, audit };
}

const request = (factor: ProviderBackedFactor) => ({
  factor,
  tenantId: TENANT,
  organizationId: SCHOOL,
  actorId: ACTOR,
  ...identity,
});

describe('US-75.5 provider factor admission never admits a sibling factor', () => {
  it('US-75.5 an sms_otp decision admits sms_otp and leaves email_otp and passkey for the same provider denied', async () => {
    const { prisma, audit } = fakePrisma([decisionRow('sms_otp')]);
    const service = new AuthFactorAdmissionService(prisma);
    const factors = Object.keys(
      PROVIDER_BACKED_FACTORS,
    ) as ProviderBackedFactor[];
    for (const factor of factors) {
      const outcome = await service.admitFactorEffect(request(factor), NOW);
      expect(outcome.admitted).toBe(factor === 'sms_otp');
    }
    expect(audit.map((a) => (a.changes as Row).operation).sort()).toEqual([
      'IDENTITY:email_otp',
      'IDENTITY:passkey',
    ]);
    expect(audit.every((a) => a.action === 'operation.admission.denied')).toBe(
      true,
    );
  });

  it('US-75.5 an email_otp decision does not admit sms_otp', async () => {
    const { prisma } = fakePrisma([decisionRow('email_otp')]);
    const service = new AuthFactorAdmissionService(prisma);
    expect(
      (await service.admitFactorEffect(request('email_otp'), NOW)).admitted,
    ).toBe(true);
    expect(
      (await service.admitFactorEffect(request('sms_otp'), NOW)).admitted,
    ).toBe(false);
  });

  it('US-75.5 a messaging SMS decision never admits the sms_otp identity factor', async () => {
    const { prisma } = fakePrisma([
      { ...decisionRow('SMS'), family: 'MESSAGING' },
    ]);
    const outcome = await new AuthFactorAdmissionService(
      prisma,
    ).admitFactorEffect(request('sms_otp'), NOW);
    expect(outcome).toMatchObject({
      admitted: false,
      reason: 'operation_not_admitted',
    });
  });

  it('US-75.5 password and session are not provider-backed factors and an unknown factor is denied', async () => {
    expect(isProviderBackedFactor('password')).toBe(false);
    expect(isProviderBackedFactor('session')).toBe(false);
    const { prisma } = fakePrisma([decisionRow('sms_otp')]);
    const outcome = await new AuthFactorAdmissionService(
      prisma,
    ).admitFactorEffect(
      { ...request('sms_otp'), factor: 'password' as ProviderBackedFactor },
      NOW,
    );
    expect(outcome.admitted).toBe(false);
  });

  it('US-75.5 a pre-tenant factor request is denied without an audit row or exception', async () => {
    const { prisma, audit } = fakePrisma([decisionRow('email_otp')]);
    const outcome = await new AuthFactorAdmissionService(
      prisma,
    ).admitFactorEffect(
      {
        ...request('email_otp'),
        tenantId: null,
        organizationId: null,
        actorId: null,
      },
      NOW,
    );
    expect(outcome).toMatchObject({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(audit).toHaveLength(0);
  });
});

describe('US-75.5 email code delivery is admitted at its provider effect point', () => {
  const ORIGINAL_KEY = process.env.ENCRYPTION_KEY;
  beforeEach(() => {
    process.env.ENCRYPTION_KEY = 'us-75-5-test-only-otp-digest-key';
  });
  afterAll(() => {
    if (ORIGINAL_KEY === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = ORIGINAL_KEY;
  });

  function verification(resendConfigured: boolean) {
    const fake = fakePrisma([decisionRow('sms_otp')]);
    const email = {
      resend: resendConfigured ? {} : null,
      sendEmail: jest.fn(async () => ({ success: true })),
    };
    const service = new AuthVerificationService(
      fake.prisma,
      {
        // INV-SEC-093: the per-email issuance budget admits these issuances.
        check: jest.fn(async () => ({ allowed: true })),
      } as unknown as RateLimitService,
      email as unknown as EmailService,
      new SystemEmailCodeCustody(),
      new AuthFactorAdmissionService(fake.prisma),
    );
    return { service, email, ...fake };
  }

  it('US-75.5 a real provider send of an email code is denied when only a sibling factor is approved', async () => {
    const { service, email, raw } = verification(true);
    // A real provider send is any runtime other than an explicit
    // development/test one (the f56 sender simulates delivery there and has
    // no provider client field), so model production for this call.
    const nodeEnv = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    let result: Awaited<ReturnType<typeof service.generate>>;
    try {
      result = await service.generate(ADDRESS);
    } finally {
      process.env.NODE_ENV = nodeEnv;
    }
    expect(result).toMatchObject({
      success: false,
      error: 'factor_not_admitted',
    });
    expect(result.challengeId).toBeUndefined();
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(raw.verification_codes.create).not.toHaveBeenCalled();
  });

  it('US-75.5 simulated delivery with no provider effect is not gated', async () => {
    const { service, email } = verification(false);
    const result = await service.generate(ADDRESS);
    expect(result.success).toBe(true);
    expect(email.sendEmail).toHaveBeenCalledTimes(1);
  });
});
