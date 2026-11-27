import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { PasskeyController } from '../auth/passkey.controller';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import {
  CEREMONY_ROW_KEY,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';

// FR-010 (BP-IDENTITY-PASSKEY-001, O-05-1): the BrightPath-run WebAuthn
// verifier is not an approved factor authority; every passkey route is denied
// by the release gate before the controller's credential guard, so the
// presence of WebAuthn routes cannot admit an unapproved factor authority.

describe('FR-010 passkey ceremony stays disabled', () => {
  const reflector = new Reflector();
  const handlers = Object.getOwnPropertyNames(
    PasskeyController.prototype,
  ).filter((n) => n !== 'constructor');

  it('binds the passkey controller to BP-IDENTITY-PASSKEY-001', () => {
    expect(reflector.get(CEREMONY_ROW_KEY, PasskeyController)).toBe(
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('runs the release gate first among controller guards', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      PasskeyController,
    ) as unknown[];
    expect(guards[0]).toBe(CeremonyReleaseGuard);
  });

  it('never admits passkeys, even with both BFF flags on', () => {
    expect(
      isCeremonyRowAdmitted('BP-IDENTITY-PASSKEY-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });

  it.each(handlers.map((h) => [h]))(
    'denies %s with RELEASE.OPERATION.DISABLED',
    (name) => {
      const handler = (
        PasskeyController.prototype as unknown as Record<string, () => unknown>
      )[name];
      const ctx = {
        getHandler: () => handler,
        getClass: () => PasskeyController,
      } as unknown as ExecutionContext;
      expect(() =>
        new CeremonyReleaseGuard(reflector).canActivate(ctx),
      ).toThrow(
        expect.objectContaining({ code: ErrorCode.RELEASE_OPERATION_DISABLED }),
      );
    },
  );
});
