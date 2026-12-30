import { Logger } from '@nestjs/common';
import { AuthFactorAdmissionService } from './auth-factor-admission.service';
import { admitAuthFactor } from './auth-factor-provider-operation.helper';
import { isProviderBackedFactor } from './auth-factor-admission.helper';
import {
  deniedOutcome,
  loadProviderAdmissionFacts,
  recordProviderAdmissionDenial,
} from '../communication/communication-provider-admission.helper';

jest.mock('./auth-factor-provider-operation.helper', () => ({
  admitAuthFactor: jest.fn(),
}));
jest.mock('./auth-factor-admission.helper', () => ({
  isProviderBackedFactor: jest.fn(),
}));
jest.mock('../communication/communication-provider-admission.helper', () => ({
  deniedOutcome: jest.fn((reason: string) => ({ admitted: false, reason })),
  loadProviderAdmissionFacts: jest.fn(),
  recordProviderAdmissionDenial: jest.fn(),
}));

const svc = new AuthFactorAdmissionService({} as never);
const req = (over: Record<string, unknown> = {}) =>
  ({
    factor: 'sms_otp',
    provider: 'prov',
    accountRef: 'acct',
    environment: 'sandbox',
    tenantId: 't1',
    organizationId: 'org-1',
    actorId: 'actor',
    ...over,
  }) as never;
const NOW = new Date('2026-06-01T00:00:00Z');

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  jest.spyOn(Logger.prototype, 'error').mockImplementation();
  (isProviderBackedFactor as unknown as jest.Mock).mockReturnValue(true);
  (recordProviderAdmissionDenial as jest.Mock).mockResolvedValue(undefined);
});

describe('AuthFactorAdmissionService.admitFactorEffect', () => {
  it('denies a factor that is not provider backed without touching storage', async () => {
    (isProviderBackedFactor as unknown as jest.Mock).mockReturnValue(false);
    expect(await svc.admitFactorEffect(req(), NOW)).toEqual({
      admitted: false,
      reason: 'operation_not_admitted',
    });
    expect(loadProviderAdmissionFacts).not.toHaveBeenCalled();
  });

  it('denies a pre-tenant request as scope_mismatch and records nothing (no tenant to audit under)', async () => {
    expect(await svc.admitFactorEffect(req({ tenantId: null }), NOW)).toEqual({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(recordProviderAdmissionDenial).not.toHaveBeenCalled();
  });

  it('denies a tenant request without a school and audits it under the tenant', async () => {
    expect(
      await svc.admitFactorEffect(req({ organizationId: null }), NOW),
    ).toEqual({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(recordProviderAdmissionDenial).toHaveBeenCalledWith(
      {},
      {
        tenantId: 't1',
        organizationId: null,
        actorId: 'actor',
        family: 'IDENTITY',
        operation: 'sms_otp',
        reason: 'scope_mismatch',
      },
    );
  });

  it('treats unreadable school facts as a foreign school and never attributes the audit to it', async () => {
    (loadProviderAdmissionFacts as jest.Mock).mockResolvedValue(null);
    await svc.admitFactorEffect(req(), NOW);
    expect(loadProviderAdmissionFacts).toHaveBeenCalledWith(
      {},
      't1',
      'org-1',
      'IDENTITY',
      'sms_otp',
    );
    expect(
      (recordProviderAdmissionDenial as jest.Mock).mock.calls[0][1],
    ).toMatchObject({
      organizationId: null,
      reason: 'scope_mismatch',
    });
  });

  it('admits when the exact factor decision allows, returning the decision id', async () => {
    (loadProviderAdmissionFacts as jest.Mock).mockResolvedValue({
      country: 'KE',
      decisions: ['d'],
    });
    (admitAuthFactor as jest.Mock).mockReturnValue({
      outcome: 'allow',
      decisionId: 'dec-1',
    });
    expect(await svc.admitFactorEffect(req(), NOW)).toEqual({
      admitted: true,
      decisionId: 'dec-1',
    });
    expect(admitAuthFactor).toHaveBeenCalledWith(
      expect.objectContaining({
        tenantId: 't1',
        organizationId: 'org-1',
        factor: 'sms_otp',
        country: 'KE',
      }),
      ['d'],
      NOW,
    );
    expect(recordProviderAdmissionDenial).not.toHaveBeenCalled();
  });

  it('denies with the verdict reason and attributes the audit to the caller school', async () => {
    (loadProviderAdmissionFacts as jest.Mock).mockResolvedValue({
      country: 'KE',
      decisions: [],
    });
    (admitAuthFactor as jest.Mock).mockReturnValue({
      outcome: 'deny',
      reason: 'provider_not_approved',
    });
    expect(await svc.admitFactorEffect(req(), NOW)).toEqual({
      admitted: false,
      reason: 'provider_not_approved',
    });
    expect(
      (recordProviderAdmissionDenial as jest.Mock).mock.calls[0][1],
    ).toMatchObject({
      organizationId: 'org-1',
      reason: 'provider_not_approved',
    });
  });

  it('fails closed when the decision store is unavailable and survives a failed audit write', async () => {
    (loadProviderAdmissionFacts as jest.Mock).mockRejectedValue(
      new Error('db down'),
    );
    (recordProviderAdmissionDenial as jest.Mock).mockRejectedValue(
      new Error('audit down'),
    );
    expect(await svc.admitFactorEffect(req())).toEqual({
      admitted: false,
      reason: 'operation_not_admitted',
    });
    expect(deniedOutcome).toHaveBeenCalledWith('operation_not_admitted');
  });
});
