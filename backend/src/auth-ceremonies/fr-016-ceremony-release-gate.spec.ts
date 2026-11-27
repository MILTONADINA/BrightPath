import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { ApplicationIntakeController } from './application-intake.controller';
import {
  CEREMONY_ROW_IDS,
  ceremonyFlagsOn,
  isCeremonyRowAdmitted,
} from './ceremony-catalogue';
import {
  CEREMONY_ROW_KEY,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import { IdentityLinkController } from './identity-link.controller';
import { MfaCeremonyController } from './mfa-ceremony.controller';
import { OAuthCeremonyController } from './oauth-ceremony.controller';
import { RecoveryController } from './recovery.controller';

// FR-016 (BP-RELEASE-AC-001): a ceremony the profile does not enable has no
// reachable success path; the server answers RELEASE.OPERATION.DISABLED (404).

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const NEVER = [
  'BP-IDENTITY-OAUTH-001',
  'BP-IDENTITY-PASSKEY-001',
  'BP-IDENTITY-LINK-001',
  'BP-IDENTITY-UNLINK-001',
  'BP-IDENTITY-REPAIR-001',
  'BP-APPLICATION-SUBMIT-001',
  'BP-SUPPORT-EXCEPTIONAL-ACCESS-001',
];

function ctx(
  target: object,
  handler: (...a: never[]) => unknown,
): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => target,
  } as unknown as ExecutionContext;
}

describe('FR-016 per-ceremony release gate', () => {
  const guard = new CeremonyReleaseGuard(new Reflector());

  it.each(NEVER.map((r) => [r]))(
    '%s is never admitted, even with both BFF flags on',
    (row) => {
      expect(isCeremonyRowAdmitted(row, ON)).toBe(false);
    },
  );

  it('password, recovery and MFA need BOTH flags exactly "true"', () => {
    for (const row of [
      'BP-IDENTITY-PASSWORD-001',
      'BP-IDENTITY-RECOVERY-001',
      'BP-IDENTITY-MFA-001',
    ]) {
      expect(isCeremonyRowAdmitted(row, ON)).toBe(true);
      expect(isCeremonyRowAdmitted(row, {})).toBe(false);
      expect(
        isCeremonyRowAdmitted(row, { ...ON, BFF_CEREMONIES_ENABLED: 'TRUE' }),
      ).toBe(false);
      expect(
        isCeremonyRowAdmitted(row, { BFF_CEREMONIES_ENABLED: 'true' }),
      ).toBe(false);
    }
    expect(ceremonyFlagsOn({ BFF_WEB_SESSION_ENABLED: 'true' })).toBe(false);
  });

  it('denies unknown rows and unbound handlers (fail closed)', () => {
    expect(isCeremonyRowAdmitted('BP-NOT-A-ROW', ON)).toBe(false);
    expect(isCeremonyRowAdmitted(undefined, ON)).toBe(false);
    class Unbound {
      h() {}
    }
    expect(() => guard.canActivate(ctx(Unbound, Unbound.prototype.h))).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });

  it('registers RELEASE.OPERATION.DISABLED as 404', () => {
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
  });

  it('binds every feature-05 handler to a catalogue row', () => {
    const reflector = new Reflector();
    const controllers = [
      RecoveryController,
      MfaCeremonyController,
      IdentityLinkController,
      ApplicationIntakeController,
      OAuthCeremonyController,
    ];
    expect(Array.from(controllers).length).toBeGreaterThan(0);
    for (const c of controllers) {
      for (const name of Object.getOwnPropertyNames(c.prototype)) {
        if (name === 'constructor' || name === 'snapshot') continue;
        const handler = (c.prototype as Record<string, unknown>)[name];
        if (typeof handler !== 'function') continue;
        const row = reflector.getAllAndOverride<string>(CEREMONY_ROW_KEY, [
          handler,
          c,
        ]);
        expect(CEREMONY_ROW_IDS).toContain(row);
      }
    }
  });

  it('denies every disabled controller handler directly, without fallback', () => {
    const disabled: Array<[object, (...a: never[]) => unknown]> = [
      [OAuthCeremonyController, OAuthCeremonyController.prototype.start],
      [OAuthCeremonyController, OAuthCeremonyController.prototype.callback],
      [IdentityLinkController, IdentityLinkController.prototype.link],
      [IdentityLinkController, IdentityLinkController.prototype.unlink],
      [IdentityLinkController, IdentityLinkController.prototype.split],
      [
        ApplicationIntakeController,
        ApplicationIntakeController.prototype.submit,
      ],
    ];
    const saved = { ...process.env };
    Object.assign(process.env, ON);
    try {
      expect(Array.from(disabled).length).toBeGreaterThan(0);
      for (const [c, h] of disabled) {
        expect(() => guard.canActivate(ctx(c, h))).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        );
      }
    } finally {
      process.env = saved;
    }
  });

  it('OAuth handlers refuse even if the guard were bypassed', () => {
    const c = new OAuthCeremonyController();
    expect(() => c.start({ provider: 'oidc' })).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });
});
