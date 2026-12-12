import {
  ALUMNI_RELEASE_CLAIMS as F49_RELEASE_CLAIMS,
  evaluateReleaseClaim as f49EvaluateReleaseClaim,
} from '../alumni-outcomes/alumni-journey-claims.helper';
import { Test, TestingModule } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { of, throwError } from 'rxjs';
import { promises as dns } from 'node:dns';
import * as nodemailer from 'nodemailer';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';
import { PrismaService } from '../prisma/prisma.service';
import { ProviderDecisionsService } from './provider-decisions.service';
import {
  decideProviderOperation,
  type ProviderEvidenceKind,
  type ProviderOperationDecision,
} from '../common/graph-provider-custody-policy-helper';
import { ErrorCode } from '../common/errors/error-codes';

const NOW = new Date('2026-11-10T12:00:00Z');
const SMS_EVIDENCE: ProviderEvidenceKind[] = [
  'account_contract',
  'pricing',
  'purpose_approval',
];

/** One exact Africa's Talking sandbox SMS decision (FR-017). */
function smsDecision(
  over: Partial<ProviderOperationDecision> = {},
  evidenceOver: Partial<Record<ProviderEvidenceKind, object>> = {},
): ProviderOperationDecision {
  return {
    id: 'd-sms-dispatch',
    catalogue_operation_id: 'communication.sms.dispatch',
    provider: 'africastalking',
    product_version: 'messaging-version1',
    country: 'KE',
    currency: null,
    account_ref: 'sandbox',
    signing_key_ref: null,
    environment: 'sandbox',
    status: 'SANDBOX_VERIFIED',
    valid_from: new Date('2026-01-01T00:00:00Z'),
    valid_to: null,
    evidence: SMS_EVIDENCE.map((kind) => ({
      kind,
      digest: `sha256:${kind}`,
      environment: 'sandbox' as const,
      valid_to: null,
      revoked: false,
      ...(evidenceOver[kind] ?? {}),
    })),
    required_evidence: SMS_EVIDENCE,
    admitted_purposes: ['connection_test.admin'],
    ...over,
  };
}

/** In-memory ProviderDecisionsService over the real D2 policy helper. */
function fakeDecisions(rows: ProviderOperationDecision[]) {
  return {
    evaluate: jest.fn(async (_tenant: string, req: any) =>
      decideProviderOperation(
        req,
        rows.filter((d) => d.provider === req.provider),
        NOW,
      ),
    ),
  };
}

// Plain functions (not jest.fn) so afterEach's restoreAllMocks keeps them.
const prismaDouble = {
  tenants: { findUnique: async () => ({ country_code: 'KE' }) },
};

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

const createTransportMock = nodemailer.createTransport as jest.Mock;

describe('IntegrationsMessagingTestService', () => {
  let service: IntegrationsMessagingTestService;

  const mockHttpService = {
    get: jest.fn(),
    post: jest.fn(),
    axiosRef: { get: jest.fn(), post: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        IntegrationsMessagingTestService,
        { provide: HttpService, useValue: mockHttpService },
        { provide: PrismaService, useValue: prismaDouble },
        {
          provide: ProviderDecisionsService,
          useValue: fakeDecisions([smsDecision()]),
        },
      ],
    }).compile();

    service = module.get<IntegrationsMessagingTestService>(
      IntegrationsMessagingTestService,
    );
  });

  afterEach(() => {
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  // ===========================================================================
  // testEmail — SSRF guard
  // ===========================================================================
  describe('testEmail SSRF guard', () => {
    it('returns failure for missing SMTP fields', async () => {
      const result = await service.testEmail({
        smtpHost: '',
        smtpPort: '',
        smtpUsername: '',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Missing SMTP configuration fields');
    });

    it.each([
      ['127.0.0.1', 'loopback'],
      ['10.1.2.3', 'RFC1918 10/8'],
      ['172.16.5.5', 'RFC1918 172.16/12'],
      ['172.31.255.255', 'RFC1918 172.16/12 upper'],
      ['192.168.0.1', 'RFC1918 192.168/16'],
      ['169.254.169.254', 'link-local / metadata'],
      ['0.0.0.0', 'this-host'],
    ])(
      'rejects blocked IPv4 literal %s (%s) without creating a transport',
      async (host) => {
        const lookupSpy = jest.spyOn(dns, 'lookup');

        const result = await service.testEmail({
          smtpHost: host,
          smtpPort: 25,
          smtpUsername: 'user@test.com',
          smtpPassword: 'pw',
        });

        expect(result.success).toBe(false);
        expect(result.error).toBe('Connection failed: invalid SMTP host');
        // Never even constructs a transporter for a blocked literal.
        expect(createTransportMock).not.toHaveBeenCalled();
        // IP literal short-circuits — no DNS resolution needed.
        expect(lookupSpy).not.toHaveBeenCalled();
      },
    );

    it.each([
      ['::1', 'IPv6 loopback'],
      ['fe80::1', 'IPv6 link-local'],
      ['fc00::1', 'IPv6 unique-local fc'],
      ['fd12:3456::1', 'IPv6 unique-local fd'],
      ['::ffff:10.0.0.1', 'IPv4-mapped private'],
    ])('rejects blocked IPv6 literal %s (%s)', async (host) => {
      const result = await service.testEmail({
        smtpHost: host,
        smtpPort: 587,
        smtpUsername: 'user@test.com',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection failed: invalid SMTP host');
      expect(createTransportMock).not.toHaveBeenCalled();
    });

    it('rejects a hostname that resolves to a private address', async () => {
      jest
        .spyOn(dns, 'lookup')
        // @ts-expect-error — narrow overload to the { all: true } shape.
        .mockResolvedValue([{ address: '10.0.0.5', family: 4 }]);

      const result = await service.testEmail({
        smtpHost: 'internal.attacker.example',
        smtpPort: 25,
        smtpUsername: 'user@test.com',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection failed: invalid SMTP host');
      expect(createTransportMock).not.toHaveBeenCalled();
    });

    it('rejects at connect time when the host resolves to a blocked IP, and pins to the vetted IP when allowed (TOCTOU / DNS-rebinding)', async () => {
      // First resolution returns a blocked metadata IP — must be rejected and
      // the transport never constructed (the resolved address is the boundary).
      jest
        .spyOn(dns, 'lookup')
        // @ts-expect-error — { all: true } overload returns an array.
        .mockResolvedValueOnce([{ address: '169.254.169.254', family: 4 }]);

      const blocked = await service.testEmail({
        smtpHost: 'rebind.attacker.example',
        smtpPort: 25,
        smtpUsername: 'user@test.com',
      });
      expect(blocked.success).toBe(false);
      expect(blocked.error).toBe('Connection failed: invalid SMTP host');
      expect(createTransportMock).not.toHaveBeenCalled();

      // When the resolution is public, the connection is pinned to that exact
      // IP literal (not the hostname) so nodemailer cannot re-resolve.
      (dns.lookup as unknown as jest.Mock).mockResolvedValueOnce([
        { address: '93.184.216.34', family: 4 },
      ]);
      createTransportMock.mockReturnValue({
        verify: jest.fn().mockResolvedValue(true),
      });

      const allowed = await service.testEmail({
        smtpHost: 'rebind.attacker.example',
        smtpPort: 25,
        smtpUsername: 'user@test.com',
      });
      expect(allowed.success).toBe(true);
      expect(createTransportMock.mock.calls[0][0].host).toBe('93.184.216.34');
      expect(createTransportMock.mock.calls[0][0].name).toBe(
        'rebind.attacker.example',
      );
    });

    it('rejects when any resolved address is private (mixed result set)', async () => {
      jest.spyOn(dns, 'lookup').mockResolvedValue([
        // @ts-expect-error — { all: true } overload returns an array.
        { address: '93.184.216.34', family: 4 },
        { address: '192.168.1.10', family: 4 },
      ]);
      const result = await service.testEmail({
        smtpHost: 'mixed.example',
        smtpPort: 25,
        smtpUsername: 'user@test.com',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection failed: invalid SMTP host');
    });

    describe('SMTP port allow-list (CTO ruling: 25, 465, 587, 2525)', () => {
      const PUBLIC_IP = '93.184.216.34';
      const creds = (smtpPort: string | number) => ({
        smtpHost: PUBLIC_IP,
        smtpPort,
        smtpUsername: 'user@test.com',
        smtpPassword: 'pw',
      });

      it.each([25, 465, 587, 2525])('dials allowed port %i', async (port) => {
        createTransportMock.mockReturnValue({
          verify: jest.fn().mockResolvedValue(true),
        });
        const result = await service.testEmail(creds(port));
        expect(result.success).toBe(true);
        expect(createTransportMock.mock.calls[0][0]).toMatchObject({
          host: PUBLIC_IP,
          port,
          secure: port === 465,
        });
      });

      it.each([
        [6379, 'Redis'],
        [22, 'SSH'],
        [5432, 'Postgres'],
        [1, 'one'],
        [65536, 'out of range'],
        ['587abc', 'trailing junk'],
        ['0x24b', 'hex spelling of 587'],
        ['587.5', 'fractional'],
        ['-25', 'negative'],
      ])(
        'refuses port %s (%s) before any DNS lookup or socket',
        async (port, _label) => {
          const lookupSpy = jest.spyOn(dns, 'lookup');
          const result = await service.testEmail(creds(port));
          expect(result).toEqual({
            success: false,
            error: 'Connection failed: SMTP port not allowed',
          });
          expect(createTransportMock).not.toHaveBeenCalled();
          expect(lookupSpy).not.toHaveBeenCalled();
        },
      );
    });

    it('allows a public host and surfaces a generic failure when verify rejects', async () => {
      jest
        .spyOn(dns, 'lookup')
        // @ts-expect-error — { all: true } overload returns an array.
        .mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
      const verify = jest
        .fn()
        .mockRejectedValue(new Error('ECONNREFUSED secret-host:25'));
      createTransportMock.mockReturnValue({ verify });

      const result = await service.testEmail({
        smtpHost: 'smtp.example.com',
        smtpPort: 587,
        smtpUsername: 'user@test.com',
        smtpPassword: 'pw',
      });

      expect(createTransportMock).toHaveBeenCalledTimes(1);
      // Connects to the VALIDATED IP (not the hostname) so nodemailer cannot
      // re-resolve DNS at connect time; the hostname is preserved for SNI/cert.
      expect(createTransportMock.mock.calls[0][0]).toMatchObject({
        host: '93.184.216.34',
        port: 587,
        name: 'smtp.example.com',
        tls: { servername: 'smtp.example.com' },
        connectionTimeout: expect.any(Number),
        greetingTimeout: expect.any(Number),
      });
      expect(result.success).toBe(false);
      // Generic message — does NOT echo the underlying error string.
      expect(result.error).toBe(
        'Connection failed: unable to reach SMTP server',
      );
      expect(result.error).not.toContain('secret-host');
    });

    it('allows a public host and returns success when verify resolves', async () => {
      jest
        .spyOn(dns, 'lookup')
        // @ts-expect-error — { all: true } overload returns an array.
        .mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
      createTransportMock.mockReturnValue({
        verify: jest.fn().mockResolvedValue(true),
      });

      const result = await service.testEmail({
        smtpHost: 'smtp.example.com',
        smtpPort: 465,
        smtpUsername: 'user@test.com',
        smtpPassword: 'pw',
      });

      expect(result.success).toBe(true);
      expect(result.message).toBe('SMTP Connection Verified');
    });

    it('refuses an unresolvable host before any transport exists (SEC-042)', async () => {
      jest.spyOn(dns, 'lookup').mockRejectedValue(new Error('ENOTFOUND'));
      createTransportMock.mockReturnValue({
        verify: jest.fn().mockRejectedValue(new Error('getaddrinfo ENOTFOUND')),
      });

      const result = await service.testEmail({
        smtpHost: 'does-not-resolve.invalid',
        smtpPort: 25,
        smtpUsername: 'user@test.com',
      });

      expect(result.success).toBe(false);
      expect(result.error).toBe('Connection failed: invalid SMTP host');
      expect(createTransportMock).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // testSms — preserved behavior
  // ===========================================================================
  describe('testSms', () => {
    it('returns failure when apiKey/username missing', async () => {
      const result = await service.testSms('africas_talking', {});
      expect(result.success).toBe(false);
      expect(result.error).toBe('Missing apiKey or username');
    });

    it('verifies Africas Talking connection on success', async () => {
      mockHttpService.get.mockReturnValue(
        of({ data: { UserData: { balance: 'KES 10' } } }),
      );
      const result = await service.testSms(
        'africastalking',
        { apiKey: 'k', username: 'sandbox' },
        't1',
      );
      expect(result.success).toBe(true);
      expect(result.details).toEqual({ balance: 'KES 10' });
      // FR-021: a sandbox PASS reports SANDBOX, never ENABLED.
      expect(result.provider_status).toBe('SANDBOX');
      expect(mockHttpService.get.mock.calls[0][0]).toContain(
        'https://api.sandbox.africastalking.com/version1/user',
      );
    });

    it('returns invalid-response when UserData missing', async () => {
      mockHttpService.get.mockReturnValue(of({ data: {} }));
      const result = await service.testSms(
        'africas_talking',
        { apiKey: 'k', username: 'sandbox' },
        't1',
      );
      expect(result.success).toBe(false);
      expect(result.error).toBe('Invalid response from provider');
    });

    it('returns failure when the AT request throws', async () => {
      const logError = jest
        .spyOn((service as any).logger, 'error')
        .mockImplementation();
      mockHttpService.get.mockReturnValue(
        throwError(() => ({
          message: 'Unauthorized: apiKey=secret',
          response: { data: { apiKey: 'secret', providerDetail: 'private' } },
        })),
      );
      const result = await service.testSms(
        'africas_talking',
        { apiKey: 'bad', username: 'sandbox' },
        't1',
      );
      expect(result.success).toBe(false);
      expect(result.error).toBe(
        'Connection failed: unable to reach SMS provider',
      );
      expect(JSON.stringify(result)).not.toContain('secret');
      expect(logError).toHaveBeenCalledWith('AT SMS connection failed');
    });

    // FR-017: only the official integration path may be used; an
    // unimplemented provider is refused, never reported as a skipped success.
    it('refuses a provider without an official integration path', async () => {
      await expect(
        service.testSms('twilio', { apiKey: 'k', username: 'u' }, 't1'),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
        details: { reason: 'official_path_absent' },
      });
      expect(mockHttpService.get).not.toHaveBeenCalled();
    });

    it('refuses a live account while ADR-007 is proposed', async () => {
      await expect(
        service.testSms(
          'africastalking',
          { apiKey: 'k', username: 'school-live' },
          't1',
        ),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
      });
      expect(mockHttpService.get).not.toHaveBeenCalled();
    });
  });

  // ===========================================================================
  // testWhatsapp — preserved behavior
  // ===========================================================================
  describe('testWhatsapp', () => {
    it('returns failure when credentials missing', async () => {
      const result = await service.testWhatsapp({});
      expect(result.success).toBe(false);
      expect(result.error).toBe('Missing accessToken or phoneNumberId');
    });

    it('verifies when phone number id matches', async () => {
      mockHttpService.get.mockReturnValue(of({ data: { id: 'phone-1' } }));
      const result = await service.testWhatsapp({
        accessToken: 't',
        phoneNumberId: 'phone-1',
      });
      expect(result.success).toBe(true);
      expect(result.message).toBe('WhatsApp Connection Verified');
    });

    it('encodes a hostile phoneNumberId so the host and path cannot change', async () => {
      mockHttpService.get.mockReturnValue(of({ data: { id: 'x' } }));
      const hostile = '1/../../v1.0/me?access_token=x#@evil.example/..';
      await service.testWhatsapp({ accessToken: 't', phoneNumberId: hostile });
      const sent = new URL(mockHttpService.get.mock.calls[0][0]);
      expect(sent.origin).toBe('https://graph.facebook.com');
      expect(sent.search).toBe('');
      expect(sent.hash).toBe('');
      expect(sent.pathname.split('/')).toHaveLength(3);
      expect(sent.pathname.startsWith('/v17.0/')).toBe(true);
    });

    it('returns validation failure when id mismatches', async () => {
      mockHttpService.get.mockReturnValue(of({ data: { id: 'other' } }));
      const result = await service.testWhatsapp({
        accessToken: 't',
        phoneNumberId: 'phone-1',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe('Validation failed');
    });

    it('returns failure when the WhatsApp request throws', async () => {
      const logError = jest
        .spyOn((service as any).logger, 'error')
        .mockImplementation();
      mockHttpService.get.mockReturnValue(
        throwError(() => ({
          message: 'Forbidden: token=secret',
          response: { data: { accessToken: 'secret' } },
        })),
      );
      const result = await service.testWhatsapp({
        accessToken: 'bad',
        phoneNumberId: 'phone-1',
      });
      expect(result.success).toBe(false);
      expect(result.error).toBe(
        'Connection failed: unable to reach WhatsApp provider',
      );
      expect(JSON.stringify(result)).not.toContain('secret');
      expect(logError).toHaveBeenCalledWith('WhatsApp connection failed');
    });
  });

  // ===========================================================================
  // Feature 73 D3 anchor (FR-017, BP-BLUEPRINT-0289-R02-AC-001)
  // ===========================================================================
  it('blocks SMS with expired pricing and keeps the separately admitted email contract usable', async () => {
    const at = { apiKey: 'at-key-tag', username: 'sandbox' };
    const expiredPricing = fakeDecisions([
      smsDecision(
        {},
        { pricing: { valid_to: new Date('2026-10-31T00:00:00Z') } },
      ),
    ]);
    const unsupportedPurpose = fakeDecisions([
      smsDecision({ admitted_purposes: ['fee_reminder.guardian'] }),
    ]);

    for (const [decisions, reason] of [
      [expiredPricing, 'evidence_expired'],
      [unsupportedPurpose, 'purpose_not_admitted'],
    ] as const) {
      const svc = new IntegrationsMessagingTestService(
        mockHttpService as any,
        prismaDouble as any,
        decisions as any,
      );
      await expect(
        svc.testSms('africastalking', at, 't1'),
      ).rejects.toMatchObject({
        code: ErrorCode.PROVIDER_OPERATION_NOT_ADMITTED,
        details: { reason },
      });
      expect(mockHttpService.get).not.toHaveBeenCalled();

      // Email has its own admitted contract and never consults SMS decisions.
      jest
        .spyOn(dns, 'lookup')
        // @ts-expect-error — { all: true } overload returns an array.
        .mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
      createTransportMock.mockReturnValue({
        verify: jest.fn().mockResolvedValue(true),
      });
      const evaluations = decisions.evaluate.mock.calls.length;
      const email = await svc.testEmail({
        smtpHost: 'smtp.example.com',
        smtpPort: 465,
        smtpUsername: 'user@test.com',
        smtpPassword: 'pw',
      });
      expect(email).toEqual({
        success: true,
        message: 'SMTP Connection Verified',
      });
      expect(decisions.evaluate.mock.calls.length).toBe(evaluations);
    }
  });
});

describe('BPB-ALUMNI-OUTCOMES-INTERNATIONAL primitive', () => {
  it('BP-BLUEPRINT-0729-AC-001 refuses a mobile ready or provider claim without the exact admitted journey and provider evidence', () => {
    const portal = {
      journey: 'EVENT_REGISTRATION',
      surface: 'PORTAL',
      mode: 'CONNECTED_ONLY' as const,
      admitted_in_profile: 'P-1',
      provider_evidence_refs: [] as string[],
      merchant_evidence_ref: null,
      consent_evidence_ref: 'C',
      privacy_evidence_ref: 'P',
      recovery_evidence_ref: 'R',
      cache_max_age_seconds: null,
      cache_signature_ref: null,
    };
    for (const claim of F49_RELEASE_CLAIMS) {
      expect(f49EvaluateReleaseClaim(claim, []).reasons).toContain(
        'NO_ADMITTED_JOURNEY',
      );
      expect(f49EvaluateReleaseClaim(claim, [portal]).supported).toBe(false);
    }
    // A portal journey is not the native surface a mobile-ready claim needs.
    expect(f49EvaluateReleaseClaim('MOBILE_READY', [portal]).reasons).toEqual(
      expect.arrayContaining([
        'O_49_3_NO_NATIVE_OR_PWA_JOURNEY',
        'NO_ADMITTED_JOURNEY',
      ]),
    );
    // A provider claim needs provider evidence AND an approved provider (none in release 1).
    for (const claim of [
      'SMS_REMINDER',
      'WHATSAPP_LINK',
      'MPESA_DONATION',
    ] as const) {
      const decision = f49EvaluateReleaseClaim(claim, [portal]);
      expect(decision.reasons).toEqual(
        expect.arrayContaining([
          'OWNER_PROVIDER_001_NO_PROVIDER',
          'PROVIDER_EVIDENCE_MISSING:EVENT_REGISTRATION',
        ]),
      );
    }
    // A successful messaging test is not provider evidence for a journey.
    expect(
      f49EvaluateReleaseClaim('SMS_REMINDER', [
        { ...portal, provider_evidence_refs: ['sandbox-test-ok'] },
      ]).supported,
    ).toBe(false);
  });
});
