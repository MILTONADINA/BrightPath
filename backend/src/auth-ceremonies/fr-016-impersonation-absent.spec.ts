import { MODULE_METADATA } from '@nestjs/common/constants';
import { AuthModule } from '../auth/auth.module';
import { AuthImpersonationController } from '../auth/auth-impersonation.controller';
import { isCeremonyRowAdmitted } from './ceremony-catalogue';

// FR-016 / O-05-2: /auth/impersonation/* is absent from the release-1 build
// (not merely denied); BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled.

describe('FR-016 support impersonation is absent in release 1', () => {
  it('does not register the impersonation controller', () => {
    const controllers = Reflect.getMetadata(
      MODULE_METADATA.CONTROLLERS,
      AuthModule,
    ) as unknown[];
    expect(controllers).not.toContain(AuthImpersonationController);
  });

  it('never admits exceptional access', () => {
    expect(
      isCeremonyRowAdmitted('BP-SUPPORT-EXCEPTIONAL-ACCESS-001', {
        BFF_WEB_SESSION_ENABLED: 'true',
        BFF_CEREMONIES_ENABLED: 'true',
      }),
    ).toBe(false);
  });
});
