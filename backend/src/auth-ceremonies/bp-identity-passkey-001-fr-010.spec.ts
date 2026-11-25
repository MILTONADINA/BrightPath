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

// FR-010 / BP-IDENTITY-PASSKEY-001: O-05-1 is DECIDED (passkeys never in release
// 1; the BrightPath-run verifier is retired), so no passkey route can succeed.

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };

describe('BP-IDENTITY-PASSKEY-001 FR-010', () => {
  const reflector = new Reflector();
  const handlers = Object.getOwnPropertyNames(
    PasskeyController.prototype,
  ).filter((n) => n !== 'constructor');

  it('BP-IDENTITY-PASSKEY-001 FR-010: the passkey row is never admitted and the controller is bound to it', () => {
    expect(isCeremonyRowAdmitted('BP-IDENTITY-PASSKEY-001', ON)).toBe(false);
    expect(isCeremonyRowAdmitted('BP-IDENTITY-PASSKEY-001', {})).toBe(false);
    expect(reflector.get(CEREMONY_ROW_KEY, PasskeyController)).toBe(
      'BP-IDENTITY-PASSKEY-001',
    );
  });

  it('BP-IDENTITY-PASSKEY-001 FR-010: the release gate runs before any credential guard', () => {
    expect(
      (Reflect.getMetadata(GUARDS_METADATA, PasskeyController) as unknown[])[0],
    ).toBe(CeremonyReleaseGuard);
  });

  it('BP-IDENTITY-PASSKEY-001 FR-010: every register, authenticate, list and delete handler is denied even with the BFF flags on', () => {
    expect(handlers.length).toBeGreaterThan(0);
    const saved = { ...process.env };
    Object.assign(process.env, ON);
    try {
      for (const name of handlers) {
        const handler = (
          PasskeyController.prototype as unknown as Record<
            string,
            () => unknown
          >
        )[name];
        const ctx = {
          getHandler: () => handler,
          getClass: () => PasskeyController,
        } as unknown as ExecutionContext;
        expect(() =>
          new CeremonyReleaseGuard(reflector).canActivate(ctx),
        ).toThrow(
          expect.objectContaining({
            code: ErrorCode.RELEASE_OPERATION_DISABLED,
          }),
        );
      }
    } finally {
      process.env = saved;
    }
  });
});
