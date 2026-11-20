import { GUARDS_METADATA } from '@nestjs/common/constants';
import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';
import {
  CEREMONY_ROW_KEY,
  CeremonyReleaseGuard,
} from './ceremony-release.guard';
import { OAuthCeremonyController } from './oauth-ceremony.controller';

// FR-009 / BP-IDENTITY-OAUTH-001: O-05-1 is DECIDED (never in release 1), so the
// profile does not enable OAuth; state/PKCE/nonce/code binding cannot be reached.

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };
const disabled = expect.objectContaining({
  code: ErrorCode.RELEASE_OPERATION_DISABLED,
});

describe('BP-IDENTITY-OAUTH-001 FR-009', () => {
  const reflector = new Reflector();
  const handlers = Object.getOwnPropertyNames(
    OAuthCeremonyController.prototype,
  ).filter((n) => n !== 'constructor');

  it('BP-IDENTITY-OAUTH-001 FR-009: the OAuth row is never admitted, with or without the BFF flags', () => {
    expect(isCeremonyRowAdmitted('BP-IDENTITY-OAUTH-001', ON)).toBe(false);
    expect(isCeremonyRowAdmitted('BP-IDENTITY-OAUTH-001', {})).toBe(false);
  });

  it('BP-IDENTITY-OAUTH-001 FR-009: every OAuth handler is bound to the row and denied by the release guard first', () => {
    expect(handlers).toEqual(expect.arrayContaining(['start', 'callback']));
    expect(
      (
        Reflect.getMetadata(
          GUARDS_METADATA,
          OAuthCeremonyController,
        ) as unknown[]
      )[0],
    ).toBe(CeremonyReleaseGuard);
    const saved = { ...process.env };
    Object.assign(process.env, ON);
    try {
      for (const name of handlers) {
        const handler = (
          OAuthCeremonyController.prototype as unknown as Record<
            string,
            () => unknown
          >
        )[name];
        const ctx = {
          getHandler: () => handler,
          getClass: () => OAuthCeremonyController,
        } as unknown as ExecutionContext;
        expect(
          reflector.getAllAndOverride(CEREMONY_ROW_KEY, [
            handler,
            OAuthCeremonyController,
          ]),
        ).toBe('BP-IDENTITY-OAUTH-001');
        expect(() =>
          new CeremonyReleaseGuard(reflector).canActivate(ctx),
        ).toThrow(disabled);
      }
    } finally {
      process.env = saved;
    }
  });

  it('BP-IDENTITY-OAUTH-001 FR-009: a replayed or swapped callback and a start request are refused before any session or token exists', () => {
    const c = new OAuthCeremonyController();
    expect(() =>
      c.callback({
        state: 'swapped',
        code: 'replayed',
        intent_id: 'intent-oauth-01',
      }),
    ).toThrow(disabled);
    expect(() =>
      c.callback({ state: 'a', code: 'b', intent_id: 'intent-oauth-02' }),
    ).toThrow(disabled);
    expect(() => c.start({ provider: 'oidc' })).toThrow(disabled);
  });
});
