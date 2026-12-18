import {
  GLOBAL_MODULE_METADATA,
  MODULE_METADATA,
} from '@nestjs/common/constants';
import type { Provider } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { CommonModule } from './common.module';
import { HttpExceptionFilter } from './filters/http-exception.filter';
import { ResponseInterceptor } from './interceptors/response.interceptor';
import { SentryContextInterceptor } from './monitoring/sentry-context.interceptor';
import { EnumerationSignalFilter } from './security-signals/enumeration-signal.interceptor';
import { EncryptionService } from './encryption.service';

const providers = () =>
  Reflect.getMetadata(MODULE_METADATA.PROVIDERS, CommonModule) as Provider[];
const bound = (token: string) =>
  providers().flatMap((p) =>
    typeof p === 'object' && 'useClass' in p && p.provide === token
      ? [p.useClass]
      : [],
  );

describe('CommonModule', () => {
  it('is global, so its envelope, filters and encryption reach every module', () => {
    expect(Reflect.getMetadata(GLOBAL_MODULE_METADATA, CommonModule)).toBe(
      true,
    );
    expect(
      Reflect.getMetadata(MODULE_METADATA.EXPORTS, CommonModule),
    ).toContain(EncryptionService);
  });

  it('binds the response envelope and the Sentry scope as app interceptors', () => {
    expect(bound(APP_INTERCEPTOR)).toEqual([
      ResponseInterceptor,
      SentryContextInterceptor,
    ]);
  });

  // Nest selects one filter in reverse registration order: the enumeration
  // observer must be registered AFTER the catch-all to see HttpExceptions.
  it('registers the catch-all exception filter before the enumeration observer', () => {
    expect(bound(APP_FILTER)).toEqual([
      HttpExceptionFilter,
      EnumerationSignalFilter,
    ]);
  });
});
