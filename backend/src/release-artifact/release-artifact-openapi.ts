/**
 * LB-06-F15 / RELEASE-AUTH-AC-001: the OpenAPI document the release artifact
 * publishes, built exactly as `swagger:export` builds `backend/openapi.json`.
 *
 * The document is produced from the BUILT application's own module graph
 * (preview mode: no provider is constructed, no listener is bound), so its path
 * set is measured from the same compiled controllers the artifact registers. A
 * document assembled from source or from a hand-written path list would be
 * evidence about the repository, not about the artifact.
 *
 * The builder configuration mirrors `maybeSetupSwagger()` in `app-setup.ts`.
 * That file also owns runtime concerns (helmet, CORS, body parsers) this build
 * step must not execute, so the description/security/server block is repeated
 * here; `release-artifact-graph.spec.ts` pins the result against the committed
 * `backend/openapi.json` so the copy cannot drift unnoticed.
 */
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, type OpenAPIObject } from '@nestjs/swagger';
import { BFF_COOKIE } from '../auth/bff-http-policy.helper';
import { BFF_SESSION_SECURITY } from '../auth/bff-web-session.swagger';
import { createBrightPathOpenApiDocument } from '../openapi-response-envelope';

export const OPENAPI_TITLE = 'BrightPath API';
export const OPENAPI_VERSION = '1.0';
export const OPENAPI_DESCRIPTION =
  'Multi-surface school management platform API. ' +
  'Serves web portal (React/MUI), native apps (Flutter), and PWA. ' +
  'All business data access goes through this API — no direct database calls from clients. ' +
  'A tenant without an active subscription is denied business operations with HTTP 402 ' +
  'and error.code "SUBSCRIPTION.INACTIVE" (SubscriptionGuard); other 402s carry their own ' +
  'domain code (e.g. "PAYMENT.INSUFFICIENT_FUNDS"). Operations marked ' +
  '`x-subscription-guard-exempt` never return the subscription 402.';
export const OPENAPI_BEARER_SCHEME = 'supabase-jwt';
export const OPENAPI_LOCAL_SERVER = 'http://localhost:3000';
export const OPENAPI_DEFAULT_PRODUCTION_SERVER =
  'https://brightpath-backend-delta.vercel.app';

/** Same expression `app-setup.ts` uses for its production server entry. */
export function productionServerUrl(env: NodeJS.ProcessEnv): string {
  return (
    env.API_PUBLIC_URL?.replace(/\/+$/, '') || OPENAPI_DEFAULT_PRODUCTION_SERVER
  );
}

/** Build the document shared by Swagger UI, `openapi.json` and the artifact. */
export function buildReleaseOpenApiDocument(
  app: INestApplication,
): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle(OPENAPI_TITLE)
    .setDescription(OPENAPI_DESCRIPTION)
    .setVersion(OPENAPI_VERSION)
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Supabase JWT token',
      },
      OPENAPI_BEARER_SCHEME,
    )
    .addCookieAuth(
      BFF_COOKIE,
      {
        type: 'apiKey',
        in: 'cookie',
        name: BFF_COOKIE,
        description:
          'ADR-005 portal session cookie, set by POST /api/v1/auth/web-session/login',
      },
      BFF_SESSION_SECURITY,
    )
    .addServer(OPENAPI_LOCAL_SERVER, 'Local development')
    .addServer(productionServerUrl(process.env), 'Production')
    .build();
  return createBrightPathOpenApiDocument(app, config);
}
