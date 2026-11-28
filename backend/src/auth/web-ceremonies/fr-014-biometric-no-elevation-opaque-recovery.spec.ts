/**
 * Feature 42 FR-014 (BP-SESSION-REFRESH-001; AC BP-BLUEPRINT-0381-R02-AC-001,
 * BP-BLUEPRINT-0419-FRESH006-AC-002): local biometric success never creates
 * server elevation, and identity-opaque recovery never reveals whether an
 * account exists (same body and status for every input).
 */
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ELEVATION_METHOD } from '../web-credentials/session-elevation.policy';
import {
  WebCeremonyElevateDto,
  WebCeremonyMfaVerifyDto,
} from './dto/web-ceremony-mfa.dto';
import { WebCeremonyRecoveryStartDto } from './dto/web-ceremony-link.dto';
import { ElevationProofCeremony } from './elevation-proof.helper';
import { RecoveryCeremony } from './recovery-ceremony.helper';
import { RecoveryCeremonyController } from './recovery-ceremony.controller';
import { IDENTITY_OPAQUE_MESSAGE } from './ceremony-catalogue';

const USER = '66666666-6666-4666-8666-666666666666';
const TENANT = '77777777-7777-4777-8777-777777777777';
const FACTOR_REF = '88888888-8888-4888-8888-888888888888';
const pipe = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});

const ctx = {
  userId: USER,
  tenantId: TENANT,
  role: 'school_admin',
  sessionId: 'session-1',
  generation: 2,
  handleDigest: 'k1.d',
};

function elevation(password: boolean, totp: boolean) {
  const factor = {
    id: FACTOR_REF,
    userId: USER,
    providerFactorId: 'pf-1',
    status: 'ACTIVE',
    factorVersion: 0,
  };
  const deps = {
    bindings: {
      active: jest.fn().mockResolvedValue([factor]),
      recordStep: jest.fn().mockResolvedValue(true),
    },
    budget: {
      reserve: jest.fn().mockResolvedValue('r1'),
      release: jest.fn(),
      fail: jest.fn(),
    },
    provider: {
      verifyPassword: jest.fn().mockResolvedValue(password),
      verifyTotp: jest.fn().mockResolvedValue(totp),
    },
    elevations: {
      grant: jest.fn().mockResolvedValue({ expiresAt: new Date(0) }),
    },
    signals: { emit: jest.fn() },
    now: () => 1_800_000_000_000,
  };
  return { deps, ceremony: new ElevationProofCeremony(deps as never) };
}

describe('FR-014 biometric success never creates server elevation', () => {
  it.each([
    ['biometric', true],
    ['method', 'BIOMETRIC_LOCAL'],
    ['assertion', 'local-ok'],
    ['tenant_id', TENANT],
  ])('the elevate DTO rejects a client %s field', async (field, value) => {
    const body = {
      purpose: 'ROLE_GRANT',
      password: 'pw',
      factor_ref: FACTOR_REF,
      code: '123456',
      [field]: value,
    };
    await expect(
      pipe.transform(body, { type: 'body', metatype: WebCeremonyElevateDto }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('the MFA verify DTO rejects a biometric assertion too', async () => {
    const body = { factor_ref: FACTOR_REF, code: '123456', biometric: true };
    await expect(
      pipe.transform(body, { type: 'body', metatype: WebCeremonyMfaVerifyDto }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('elevation is granted only after server-verified password AND TOTP, always as PASSWORD_TOTP', async () => {
    const { deps, ceremony } = elevation(true, true);
    await ceremony.elevate(ctx, 'ROLE_GRANT', {
      password: 'pw',
      factorRef: FACTOR_REF,
      code: '123456',
    });
    expect(deps.elevations.grant).toHaveBeenCalledTimes(1);
    expect(deps.elevations.grant.mock.calls[0][3]).toBe(ELEVATION_METHOD);
  });

  it.each([
    [false, true],
    [true, false],
    [false, false],
  ])(
    'password=%s totp=%s creates no elevation and spends budget',
    async (password, totp) => {
      const { deps, ceremony } = elevation(password, totp);
      await expect(
        ceremony.elevate(ctx, 'ROLE_GRANT', {
          password: 'pw',
          factorRef: FACTOR_REF,
          code: '123456',
        }),
      ).rejects.toBeInstanceOf(DomainException);
      expect(deps.elevations.grant).not.toHaveBeenCalled();
      expect(deps.budget.fail).toHaveBeenCalledWith('r1');
    },
  );

  it('a replayed TOTP time step creates no elevation', async () => {
    const { deps, ceremony } = elevation(true, true);
    deps.bindings.recordStep.mockResolvedValue(false);
    await expect(
      ceremony.elevate(ctx, 'ROLE_GRANT', {
        password: 'pw',
        factorRef: FACTOR_REF,
        code: '123456',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(deps.elevations.grant).not.toHaveBeenCalled();
  });

  it('an identity-scope session (no tenant) cannot hold elevation', async () => {
    const { deps, ceremony } = elevation(true, true);
    await expect(
      ceremony.elevate({ ...ctx, tenantId: null }, 'ROLE_GRANT', {
        password: 'pw',
        factorRef: FACTOR_REF,
        code: '1',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(deps.provider.verifyPassword).not.toHaveBeenCalled();
  });
});

describe('FR-014 identity-opaque recovery', () => {
  function recovery(
    found: boolean,
    issue: unknown = { token: 't', linkId: 'l' },
  ) {
    const deps = {
      db: {
        $queryRaw: jest.fn().mockResolvedValue(found ? [{ id: USER }] : []),
      },
      links: { issue: jest.fn().mockResolvedValue(issue) },
      provider: {
        deliverLink: jest.fn().mockRejectedValue(new Error('provider down')),
      },
      sessions: { revokeAll: jest.fn() },
      revokeBearerSessions: jest.fn(),
      revokeProviderSessions: jest.fn(),
      reconcileProviderSessions: jest.fn(),
      signals: { emit: jest.fn() },
      origin: 'https://portal.example.test',
    };
    return { deps, ceremony: new RecoveryCeremony(deps as never) };
  }

  it.each([
    ['an existing account', true, { token: 't', linkId: 'l' }],
    ['an unknown address', false, undefined],
    ['an exhausted issue budget', true, null],
  ])('start resolves identically for %s', async (_label, found, issue) => {
    const { ceremony } = recovery(found, issue);
    await expect(
      ceremony.startRecovery('person@school.test'),
    ).resolves.toBeUndefined();
  });

  it('the HTTP body is the same uniform message for existing and unknown accounts', async () => {
    const bodies = [];
    for (const found of [true, false]) {
      const { ceremony } = recovery(found);
      const controller = new RecoveryCeremonyController({
        recovery: ceremony,
      } as never);
      bodies.push(
        await controller.startRecovery({ email: 'person@school.test' }),
      );
    }
    expect(bodies[0]).toEqual({ message: IDENTITY_OPAQUE_MESSAGE });
    expect(bodies[1]).toEqual(bodies[0]);
  });

  it('the recovery start DTO admits no extra account hint', async () => {
    await expect(
      pipe.transform(
        { email: 'a@b.test', user_id: USER },
        { type: 'body', metatype: WebCeremonyRecoveryStartDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('an invalid link answers one generic error whatever the reason', async () => {
    const reasons = [
      'UNKNOWN_LINK',
      'EXPIRED',
      'ALREADY_USED',
      'CLAIMS_EXHAUSTED',
    ];
    const codes = new Set<string>();
    for (const reason of reasons) {
      const { deps, ceremony } = recovery(true);
      (deps.links as Record<string, jest.Mock>).claim = jest
        .fn()
        .mockResolvedValue({ outcome: 'INVALID', reason });
      const error = await ceremony
        .complete(
          'PASSWORD_RECOVERY',
          'A'.repeat(43),
          'Str0ng!Passw0rd',
          USER,
          deps.origin,
        )
        .catch((e) => e);
      codes.add((error as DomainException).code);
      expect((error as DomainException).message).not.toMatch(
        /account|exist|user/i,
      );
    }
    expect([...codes]).toEqual(['AUTH.CEREMONY.LINK_INVALID']);
  });
});

describe('BP-SESSION-REFRESH-001 FR-014 biometric and opaque recovery', () => {
  it('BP-SESSION-REFRESH-001 FR-014: biometric cannot elevate and recovery answers identically for known and unknown accounts', async () => {
    await expect(
      pipe.transform(
        {
          purpose: 'ROLE_GRANT',
          password: 'pw',
          factor_ref: FACTOR_REF,
          code: '123456',
          method: 'BIOMETRIC_LOCAL',
        },
        { type: 'body', metatype: WebCeremonyElevateDto },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    const ok = elevation(true, true);
    await ok.ceremony.elevate(ctx, 'ROLE_GRANT', {
      password: 'pw',
      factorRef: FACTOR_REF,
      code: '123456',
    });
    expect(ok.deps.elevations.grant.mock.calls[0][3]).toBe(ELEVATION_METHOD);
    const bad = elevation(true, false);
    await expect(
      bad.ceremony.elevate(ctx, 'ROLE_GRANT', {
        password: 'pw',
        factorRef: FACTOR_REF,
        code: '1',
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(bad.deps.elevations.grant).not.toHaveBeenCalled();

    const bodies = [];
    for (const found of [true, false]) {
      const deps = {
        db: {
          $queryRaw: jest.fn().mockResolvedValue(found ? [{ id: USER }] : []),
        },
        links: {
          issue: jest
            .fn()
            .mockResolvedValue(found ? { token: 't', linkId: 'l' } : undefined),
        },
        provider: { deliverLink: jest.fn().mockResolvedValue(undefined) },
        sessions: { revokeAll: jest.fn() },
        revokeBearerSessions: jest.fn(),
        revokeProviderSessions: jest.fn(),
        reconcileProviderSessions: jest.fn(),
        signals: { emit: jest.fn() },
        origin: 'https://portal.example.test',
      };
      const controller = new RecoveryCeremonyController({
        recovery: new RecoveryCeremony(deps as never),
      } as never);
      bodies.push(
        await controller.startRecovery({ email: 'person@school.test' }),
      );
    }
    expect(bodies[0]).toEqual({ message: IDENTITY_OPAQUE_MESSAGE });
    expect(bodies[1]).toEqual(bodies[0]);
  });
});
