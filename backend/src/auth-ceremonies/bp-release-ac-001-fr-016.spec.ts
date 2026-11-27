import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { PasskeyController } from '../auth/passkey.controller';
import { ApplicationIntakeController } from './application-intake.controller';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import { CeremonyReleaseGuard } from './ceremony-release.guard';
import { IdentityLinkController } from './identity-link.controller';
import { OAuthCeremonyController } from './oauth-ceremony.controller';

// FR-016 / BP-RELEASE-AC-001: a ceremony the profile does not enable has no
// reachable success path; the real release guard answers 404 disabled.

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const NEVER = [
  'BP-IDENTITY-OAUTH-001',
  'BP-IDENTITY-PASSKEY-001',
  'BP-IDENTITY-LINK-001',
  'BP-IDENTITY-UNLINK-001',
  'BP-IDENTITY-REPAIR-001',
  'BP-APPLICATION-SUBMIT-001',
];

describe('BP-RELEASE-AC-001 FR-016', () => {
  const guard = new CeremonyReleaseGuard(new Reflector());

  it('BP-RELEASE-AC-001 FR-016: OAuth, passkey, link, unlink, repair and application submit are never admitted even with both flags on', () => {
    for (const row of NEVER) expect(isCeremonyRowAdmitted(row, ON)).toBe(false);
  });

  it('BP-RELEASE-AC-001 FR-016: unknown rows and unbound handlers fail closed and the denial is a 404', () => {
    expect(isCeremonyRowAdmitted('BP-NOT-A-ROW', ON)).toBe(false);
    class Unbound {
      h() {}
    }
    const ctx = {
      getHandler: () => Unbound.prototype.h,
      getClass: () => Unbound,
    } as unknown as ExecutionContext;
    expect(() => guard.canActivate(ctx)).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
    expect(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]).toBe(404);
  });

  it('BP-RELEASE-AC-001 FR-016: every disabled ceremony handler is denied at the server with no fallback to another ceremony', () => {
    const targets: Array<[object, (...a: never[]) => unknown]> = [
      [OAuthCeremonyController, OAuthCeremonyController.prototype.start],
      [OAuthCeremonyController, OAuthCeremonyController.prototype.callback],
      [IdentityLinkController, IdentityLinkController.prototype.link],
      [IdentityLinkController, IdentityLinkController.prototype.unlink],
      [IdentityLinkController, IdentityLinkController.prototype.split],
      [
        ApplicationIntakeController,
        ApplicationIntakeController.prototype.submit,
      ],
      ...Object.getOwnPropertyNames(PasskeyController.prototype)
        .filter((n) => n !== 'constructor')
        .map((n): [object, (...a: never[]) => unknown] => [
          PasskeyController,
          (
            PasskeyController.prototype as unknown as Record<
              string,
              (...a: never[]) => unknown
            >
          )[n],
        ]),
    ];
    const saved = { ...process.env };
    Object.assign(process.env, ON);
    try {
      expect(Array.from(targets).length).toBeGreaterThan(0);
      for (const [c, h] of targets) {
        const ctx = {
          getHandler: () => h,
          getClass: () => c,
        } as unknown as ExecutionContext;
        expect(() => guard.canActivate(ctx)).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        );
      }
    } finally {
      process.env = saved;
    }
  });

  it('BP-RELEASE-AC-001 FR-016: the OAuth controller itself refuses even if the guard were bypassed', () => {
    const c = new OAuthCeremonyController();
    expect(() => c.start({ provider: 'oidc' })).toThrow(
      expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
    );
  });
});
