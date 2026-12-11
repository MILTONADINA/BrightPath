import { INestApplication, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import helmet from 'helmet';
import { BrightPathValidationPipe } from './common/validation/brightpath-validation.pipe';
import { createBodyCapMiddleware } from './common/security-content/body-cap.middleware';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { createBrightPathOpenApiDocument } from './openapi-response-envelope';
import { isReleaseRestrictedRuntime } from './common/guards/release-admission.guard';
import { BFF_COOKIE } from './auth/bff-http-policy.helper';
import { BFF_SESSION_SECURITY } from './auth/bff-web-session.swagger';
import { resolveTrustProxyHops } from './server-runtime.helper';
import { isExplicitDevelopmentOrTest } from './common/runtime-environment';
import {
  ApiAuthorityCorsPolicy,
  apiAuthorityBffCorsBinding,
} from './common/api-authority-cors-policy.helper';
import { LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES } from './integrations/lms-video-webhook.helper';
import {
  COMM_PROVIDER_CALLBACK_PATH,
  commProviderCallbackRawParser,
} from './communication/provider-callback/comm-provider-callback-raw-parser.helper';
import { providerCallbackRawParser } from './common/provider-callback-raw-parser.helper';
import { SENSITIVE_NO_STORE_CACHE_CONTROL } from './common/interceptors/response.interceptor';
import { answerUnregisteredRoutesAsDisabled } from './release-catalogue/adr007-unregistered-route.helper';
import { machineRouteIntake } from './common/machine-route-intake.helper';
import { mountDecoyRouteTripwire } from './security/tripwire/decoy-route-tripwire.helper';

// Single source of truth for runtime app configuration, shared by the
// long-running server entry (`main.ts` → app.listen, used locally and by any
// container host) and the Vercel serverless entry (`api/index.ts` → app.init).
// Keeping both entries identical avoids drift in security headers, CORS,
// validation, and the global prefix between the two deployment shapes.

const SWAGGER_PROD_SERVER =
  process.env.API_PUBLIC_URL?.replace(/\/+$/, '') ||
  'https://brightpath-backend-delta.vercel.app';

/** Apply every global pipe/interceptor/middleware to a created Nest app. */
export function configureApp(
  app: INestApplication,
  opts: { skipCors?: boolean; allowSwaggerExport?: boolean } = {},
): void {
  const logger = new Logger('AppSetup');

  // Structured logging interceptor — every request logged with tenantId, userId, duration
  app.useGlobalInterceptors(new LoggingInterceptor());

  // Behind a proxy (Vercel, or Cloudflare Tunnel + Caddy when self-hosted), trust
  // exactly the configured number of X-Forwarded-For hops (default 1) so req.ip
  // is the real client IP. Without this the rate limiter (ThrottlerGuard) and
  // request logging key on the proxy IP, so every client shares one bucket —
  // making per-IP limits either useless or accidentally global. A malformed
  // TRUST_PROXY_HOPS throws here, so the process fails closed at boot.
  const expressInstance = app.getHttpAdapter?.()?.getInstance?.() as
    { set?: (k: string, v: unknown) => void } | undefined;
  expressInstance?.set?.('trust proxy', resolveTrustProxyHops(process.env));

  // HTTP security headers (Batch 1.1)
  app.use(
    helmet({
      frameguard: { action: 'deny' },
      noSniff: true,
      hidePoweredBy: true,
      dnsPrefetchControl: { allow: false },
      ieNoOpen: true,
      // O-79-1 (feature 79): no HSTS preload until the LB-29 domain and
      // subdomain lifecycle is approved; the shorter interim max-age is open.
      hsts: { maxAge: 31536000, includeSubDomains: true, preload: false },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: false, // JSON API — CSP unnecessary.
      crossOriginEmbedderPolicy: false, // Required for mobile clients
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  // API responses should not be cached by proxies/CDNs.
  app.use(
    (
      _req: unknown,
      res: { setHeader: (k: string, v: string) => void },
      next: () => void,
    ) => {
      res.setHeader('Cache-Control', SENSITIVE_NO_STORE_CACHE_CONTROL);
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Surrogate-Control', 'no-store');
      next();
    },
  );

  // CORS. On serverless (Vercel) the function entry (serverless.ts) owns CORS,
  // including the OPTIONS preflight, so it is skipped here to avoid duplicate /
  // conflicting headers. The long-running container entry (main.ts) keeps the
  // NestJS-managed CORS below.
  if (!opts.skipCors) {
    const isProduction = !isExplicitDevelopmentOrTest();
    const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, '');
    const staticOrigins = (
      isProduction
        ? [frontendUrl, process.env.MARKETING_URL]
        : [
            'http://localhost:5173',
            'http://localhost:8080',
            'http://127.0.0.1:5173',
            'http://127.0.0.1:8080',
            'http://localhost:8081',
            'http://127.0.0.1:8081',
            'http://localhost:3001',
            'http://127.0.0.1:3001',
            frontendUrl,
          ]
    ).filter((o): o is string => Boolean(o));
    // FR-009: this entry always answers credentialed CORS, so while the BFF is
    // enabled only the exact BFF_PORTAL_ORIGIN is admitted here.
    const corsPolicy = new ApiAuthorityCorsPolicy({
      staticOrigins,
      allowLoopback: false,
      bff: apiAuthorityBffCorsBinding(process.env),
    });
    app.enableCors({
      // F-073: use the function-origin callback so a DISALLOWED origin gets
      // NEITHER Access-Control-Allow-Origin NOR Access-Control-Allow-Credentials.
      // The previous static-array form emitted ACAC:true even to origins it did
      // not echo (a no-op for browsers, but sloppy and misleading). This matches
      // the serverless entry's CORS behavior. Requests with no Origin header
      // (same-origin, curl, server-to-server) are allowed through unchanged.
      origin: (
        origin: string | undefined,
        cb: (err: Error | null, allow?: boolean) => void,
      ) => {
        if (!origin || corsPolicy.decideCredentialed(origin)) {
          cb(null, true);
        } else {
          cb(null, false);
        }
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'Accept',
        'X-Requested-With',
        'X-BrightPath-Surface',
        'X-Request-Id',
        'Idempotency-Key',
        'X-Idempotency-Key',
      ],
    });
  }

  // Global validation pipe for DTOs (feature 53 FR-002/FR-007): whitelist,
  // forbidNonWhitelisted and transform with typed VALIDATION.* failures.
  app.useGlobalPipes(new BrightPathValidationPipe());

  // API versioning — all endpoints prefixed with /api/v1
  app.setGlobalPrefix('api/v1');

  // O-53-4: in a release-restricted runtime a path no mounted handler matches
  // (build-absent or never existing) answers 404 RELEASE.OPERATION.DISABLED.
  answerUnregisteredRoutesAsDisabled(app);

  // ADR-013 (delegated decision, not owner-signed): decoy-route tripwire, off
  // unless BRIGHTPATH_TRIPWIRES_ENABLED=true. It only observes and calls
  // next(); a decoy gets the same not-found answer as any unknown path.
  mountDecoyRouteTripwire(app, process.env);

  // Classify before a parser can reject; this grants no execution authority.
  app.use(machineRouteIntake(app));
  // Body parsing
  // Feature 55 FR-002: provider callbacks are verified over their exact raw
  // bytes, so this prefix (and only this prefix) keeps the body as a Buffer.
  // Mounted before express.json so the JSON parser never re-serialises it.
  // Operator routes under .../callbacks/receipts keep ordinary JSON parsing.
  const rawCallbackBody = providerCallbackRawParser('64kb');
  // SEC-057: only the provider attendance receiver is raw, not neighbouring
  // user-session integrations. The adapter authenticates before JSON/DTO work.
  app.use('/api/v1/integrations/:provider/attendance', rawCallbackBody);
  app.use(
    '/api/v1/integrations/callbacks',
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) =>
      req.path.startsWith('/receipts/')
        ? next()
        : rawCallbackBody(req, res, next),
  );
  // FR-023: provider callbacks are verified over their exact raw bytes.
  app.use('/api/v1/payments/providers', providerCallbackRawParser('64kb'));
  // Feature 09 FR-013 / feature 55 FR-002: the communication status callback is
  // verified over its exact raw bytes before anything parses them, so a
  // malformed body never meets the JSON parser ahead of the signature check;
  // no Content-Encoding is decoded and a parser failure gets the same refusal.
  app.use(COMM_PROVIDER_CALLBACK_PATH, commProviderCallbackRawParser());
  // Feature 72 FR-003: the video provider webhook must see the exact signed
  // bytes, so its path gets a capped raw parser before the global JSON parser.
  app.use(
    '/api/v1/integrations/video/webhooks',
    providerCallbackRawParser(LMS_VIDEO_WEBHOOK_MAX_BODY_BYTES),
  );
  // Body parsing. The per-route cap (feature 79 FR-015, O-79-6: 1 MB default,
  // larger caps justified per route) parses JSON/urlencoded bodies first and
  // answers 413 before any guard, pipe or handler; the 10mb parsers below stay
  // as the transport ceiling and skip an already-consumed body.
  app.use(createBodyCapMiddleware());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  maybeSetupSwagger(app, logger, opts.allowSwaggerExport === true);
}

/** Swagger is never runtime-discoverable while production is contained. */
function maybeSetupSwagger(
  app: INestApplication,
  logger: Logger,
  allowSwaggerExport: boolean,
): void {
  const exportMode =
    allowSwaggerExport && process.env.SWAGGER_EXPORT === 'true';
  const enableSwagger = exportMode || !isReleaseRestrictedRuntime(process.env);
  if (!enableSwagger) return;

  const swaggerConfig = new DocumentBuilder()
    .setTitle('BrightPath API')
    .setDescription(
      'Multi-surface school management platform API. ' +
        'Serves web portal (React/MUI), native apps (Flutter), and PWA. ' +
        'All business data access goes through this API — no direct database calls from clients. ' +
        'A tenant without an active subscription is denied business operations with HTTP 402 ' +
        'and error.code "SUBSCRIPTION.INACTIVE" (SubscriptionGuard); other 402s carry their own ' +
        'domain code (e.g. "PAYMENT.INSUFFICIENT_FUNDS"). Operations marked ' +
        '`x-subscription-guard-exempt` never return the subscription 402.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Supabase JWT token',
      },
      'supabase-jwt',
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
    .addServer('http://localhost:3000', 'Local development')
    .addServer(SWAGGER_PROD_SERVER, 'Production')
    .build();

  const document = createBrightPathOpenApiDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: {
      persistAuthorization: true,
      docExpansion: 'none',
      filter: true,
      tagsSorter: 'alpha',
    },
  });

  // Export OpenAPI spec to file (for Dart SDK generation) — server entry only.
  if (exportMode) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as typeof import('fs');
    fs.writeFileSync('./openapi.json', JSON.stringify(document, null, 2));
    logger.log('OpenAPI spec exported to openapi.json');
  }

  logger.log('Swagger docs available at /api/docs');
}
