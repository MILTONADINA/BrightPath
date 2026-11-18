import type { Type } from '@nestjs/common';
import { METHOD_METADATA } from '@nestjs/common/constants';
import { AuthDevController } from './auth-dev.controller';
import { AuthHookController } from './auth-hook.controller';
import { AuthIdentityController } from './auth-identity.controller';
import { AuthImpersonationController } from './auth-impersonation.controller';
import { AuthSessionController } from './auth-session.controller';
import { AuthUsernameController } from './auth-username.controller';
import { AuthVerificationController } from './auth-verification.controller';
import { AuthController } from './auth.controller';
import { BffWebSessionController } from './bff-web-session.controller';
import { PasskeyController } from './passkey.controller';
import { RolesContextsController } from './roles-contexts.controller';
import { RolesPermissionsController } from './roles-permissions.controller';
import { RolesController } from './roles.controller';
import { SignupIntentsController } from './signup-intents.controller';
import { HealthAdminChecksController } from '../common/health-admin-checks.controller';
import { HealthAdminController } from '../common/health-admin.controller';
import { HealthController } from '../common/health.controller';
import {
  declaredResponseKeys,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';

/**
 * Feature 53 FR-001 (D3 adoption in the auth and common modules): every route
 * of these controllers declares an explicit Swagger response schema, read from
 * the LIVE decorator metadata rather than from source text.
 */
const API_RESPONSE_METADATA = 'swagger/apiResponse';

const CONTROLLERS: Type<unknown>[] = [
  AuthDevController,
  AuthHookController,
  AuthIdentityController,
  AuthImpersonationController,
  AuthSessionController,
  AuthUsernameController,
  AuthVerificationController,
  AuthController,
  BffWebSessionController,
  PasskeyController,
  RolesContextsController,
  RolesPermissionsController,
  RolesController,
  SignupIntentsController,
  HealthAdminChecksController,
  HealthAdminController,
  HealthController,
];

/** Routes whose body is streamed, redirected or cookie-bound (left alone). */
const UNPROJECTED_BY_DESIGN = new Set([
  'AuthHookController.recordLoginAttempt', // 204, no body
  'AuthSessionController.recordLogin', // 204, no body
  'AuthUsernameController.lookupEmailByUsername', // always 410
  'AuthUsernameController.resolveUsername', // always 410
  'BffWebSessionController.login', // cookie flow (open question)
  'BffWebSessionController.status',
  'BffWebSessionController.refresh',
  'BffWebSessionController.logout',
]);

function routesOf(controller: Type<unknown>) {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => ({ name, handler: proto[name] }))
    .filter(
      ({ handler }) =>
        typeof handler === 'function' &&
        Reflect.getMetadata(METHOD_METADATA, handler) !== undefined,
    )
    .map(({ name, handler }) => ({
      id: `${controller.name}.${name}`,
      handler: handler as object,
    }));
}

const ROUTES = CONTROLLERS.flatMap(routesOf);

describe('FR-001 auth and common routes declare an explicit response schema', () => {
  it('FR-001 finds the routes of every in-scope controller (scan cannot read as clean)', () => {
    expect(ROUTES.length).toBeGreaterThanOrEqual(50);
    for (const controller of CONTROLLERS) {
      expect(routesOf(controller).length).toBeGreaterThan(0);
    }
  });

  it.each(ROUTES.map((route) => [route.id, route.handler] as const))(
    'FR-001 %s documents a success or no-content response',
    (_id, handler) => {
      const responses = Reflect.getMetadata(API_RESPONSE_METADATA, handler) as
        | Record<string, unknown>
        | undefined;
      expect(responses && Object.keys(responses).length).toBeTruthy();
    },
  );

  it.each(
    ROUTES.filter((route) => !UNPROJECTED_BY_DESIGN.has(route.id)).map(
      (route) => [route.id, route.handler] as const,
    ),
  )('FR-001 %s binds a response DTO that declares keys', (_id, handler) => {
    const dto = Reflect.getMetadata(RESPONSE_DTO_KEY, handler) as
      | Type<unknown>
      | undefined;
    expect(dto).toBeDefined();
    expect(declaredResponseKeys(dto as Type<unknown>).length).toBeGreaterThan(
      0,
    );
  });
});
