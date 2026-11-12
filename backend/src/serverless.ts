import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import express from 'express';
import { AppModule } from './app.module';
import { configureApp } from './app-setup';
import { SentryService } from './common/monitoring/sentry.service';
import { isExplicitDevelopmentOrTest } from './common/runtime-environment';
import {
  ApiAuthorityCorsPolicy,
  apiAuthorityBffCorsBinding,
} from './common/api-authority-cors-policy.helper';

// Vercel Fluid Compute serverless entry for the NestJS API.
// The Nest app is bootstrapped once per warm instance (Fluid Compute reuses
// the instance across concurrent requests), then each invocation forwards the
// raw (req, res) to the underlying Express adapter. Shares configureApp() with
// the long-running server entry (main.ts) so security headers / validation /
// the /api/v1 prefix are identical across both deployment shapes.
//
// CORS is handled HERE (not via NestJS enableCors) because the NestJS cors
// middleware does not reliably answer the OPTIONS preflight through Vercel's
// serverless routing — preflights came back 204 with no Access-Control-* headers,
// which blocked every authenticated (Authorization-bearing) request from the
// portal/marketing origins. We therefore set the CORS headers explicitly and
// short-circuit OPTIONS, and pass `skipCors` so configureApp does not also try.
//
// Note: there is no app.listen() and no enableShutdownHooks() here — the
// platform owns the request lifecycle and graceful shutdown.

const expressApp = express();
let bootstrapPromise: Promise<void> | null = null;

const ALLOWED_ORIGINS = [
  process.env.FRONTEND_URL,
  process.env.MARKETING_URL,
  // Production aliases as a safety net so CORS never breaks if env is unset.
  'https://bright-path-ten.vercel.app',
  'https://marketing-plum-sigma.vercel.app',
]
  .filter((o): o is string => !!o)
  .map((o) => o.replace(/\/+$/, ''));

// Vercel preview deployments. Preview hostnames are
// `<project>-<hash-or-git-branch>-<team-scope>.vercel.app`. We anchor on BOTH
// the exact project slugs AND our team scope, so an attacker cannot register a
// look-alike project (e.g. bright-path-evil.vercel.app — which the previous
// `(bright-path|marketing)[a-z0-9-]*` matched) and receive credentialed CORS
// (CWE-942). An attacker cannot deploy under our team scope. Production aliases
// are handled by ALLOWED_ORIGINS above.
const VERCEL_PREVIEW_SCOPE =
  process.env.VERCEL_PREVIEW_SCOPE ?? 'miltons-projects-42574343';
const PREVIEW_ORIGIN_RE = new RegExp(
  `^https://(bright-path-ten|marketing-plum-sigma)-[a-z0-9-]+-${VERCEL_PREVIEW_SCOPE}\\.vercel\\.app$`,
);

// Feature 51 FR-009: credentialed CORS is bound to BFF_PORTAL_ORIGIN (the exact
// origin the BFF cookie/CSRF policy uses) while the BFF is enabled; the lists
// above only ever grant non-credentialed reads then.
const corsPolicy = new ApiAuthorityCorsPolicy({
  staticOrigins: ALLOWED_ORIGINS,
  previewPattern: PREVIEW_ORIGIN_RE,
  // Local development servers — never honored in production (SEC-3): a
  // hostile page on a victim's machine is still a localhost origin, and CORS
  // here is credentialed.
  allowLoopback: isExplicitDevelopmentOrTest(),
  bff: apiAuthorityBffCorsBinding(process.env),
});

async function bootstrap(): Promise<void> {
  await new SentryService().init();
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
    // FR-013: provider callback signatures are checked over the raw bytes.
    { rawBody: true },
  );
  configureApp(app, { skipCors: true });
  await app.init();
}

export default async function handler(
  req: express.Request,
  res: express.Response,
): Promise<void> {
  const decision = corsPolicy.decide(req.headers.origin);
  if (decision) {
    res.setHeader('Access-Control-Allow-Origin', decision.allowOrigin);
    if (decision.credentials) {
      res.setHeader('Access-Control-Allow-Credentials', 'true');
    }
    res.setHeader('Vary', 'Origin');
  }

  // Answer the preflight directly — fast, and guarantees the headers browsers
  // require before sending an Authorization-bearing request. A preflight from
  // an origin that is not configured gets no Access-Control-* header at all.
  if (req.method === 'OPTIONS') {
    if (decision || !req.headers.origin) {
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,Accept,X-Requested-With,X-BrightPath-Surface,X-Request-Id,Idempotency-Key,X-Idempotency-Key' +
          (decision?.credentials ? ',X-BP-CSRF' : ''),
      );
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    res.statusCode = 204;
    res.end();
    return;
  }

  bootstrapPromise ??= bootstrap();
  await bootstrapPromise;
  expressApp(req, res);
}
