import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import { PasskeyController } from '../auth/passkey.controller';
import { CeremonyReleaseGuard } from './ceremony-release.guard';
import { OAuthCeremonyController } from './oauth-ceremony.controller';

// US-05.7 independent test: with OAuth and passkey disabled, invoke each route
// directly: denied with the single registered response and no SMS fallback.

const ON = { BFF_WEB_SESSION_ENABLED: 'true', BFF_CEREMONIES_ENABLED: 'true' };

describe('US-05.7 OAuth and passkey only when the profile approves', () => {
  const routes: Array<[object, string]> = [
    [OAuthCeremonyController, 'start'],
    [OAuthCeremonyController, 'callback'],
    ...Object.getOwnPropertyNames(PasskeyController.prototype)
      .filter((n) => n !== 'constructor')
      .map((n) => [PasskeyController, n] as [object, string]),
  ];

  it.each(routes.map(([c, n]) => [(c as { name: string }).name, n, c]))(
    '%s.%s is denied without fallback',
    (_cn, name, controller) => {
      const saved = { ...process.env };
      Object.assign(process.env, ON);
      try {
        const handler = (controller as { prototype: Record<string, unknown> })
          .prototype[name as string];
        const ctx = {
          getHandler: () => handler,
          getClass: () => controller,
        } as unknown as ExecutionContext;
        let thrown: unknown;
        try {
          new CeremonyReleaseGuard(new Reflector()).canActivate(ctx);
        } catch (e) {
          thrown = e;
        }
        expect(thrown).toMatchObject({
          code: ErrorCode.RELEASE_OPERATION_DISABLED,
        });
        expect(
          JSON.stringify((thrown as { getResponse(): unknown }).getResponse()),
        ).not.toMatch(/sms|email|otp/i);
      } finally {
        process.env = saved;
      }
    },
  );
});
