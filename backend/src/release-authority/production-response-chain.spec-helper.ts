/** INV-SEC-236: source-bound production response-chain registrations. */
import { type Provider } from '@nestjs/common';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CommonModule } from '../common/common.module';
import { ReleaseAuthorityModule } from './release-authority.module';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';

function globalInterceptors(module: object): Provider[] {
  const providers = Reflect.getMetadata(
    MODULE_METADATA.PROVIDERS,
    module,
  ) as Provider[];
  return providers.filter(
    (provider) =>
      typeof provider === 'object' &&
      'provide' in provider &&
      provider.provide === APP_INTERCEPTOR,
  );
}

export function productionInterceptors(): Provider[] {
  const source = readFileSync(join(__dirname, '..', 'app.module.ts'), 'utf8');
  // Nest registers root providers before imported-module providers. Include
  // the root fence only if the real bootstrap registers it; never repair the
  // chain in the test. CommonModule precedes ReleaseAuthorityModule in AppModule.
  const rootFence =
    /\{ provide: APP_INTERCEPTOR, useExisting: ReleaseAuthorityFenceInterceptor \}/.test(
      source,
    );
  return [
    ...(rootFence
      ? [
          {
            provide: APP_INTERCEPTOR,
            useExisting: ReleaseAuthorityFenceInterceptor,
          },
        ]
      : []),
    ...globalInterceptors(CommonModule),
    ...globalInterceptors(ReleaseAuthorityModule),
  ];
}
