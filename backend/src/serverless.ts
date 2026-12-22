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

// INV-TRUTH-247: every admitted origin comes from the deployment's settings.
// With none configured, no cross-origin request is admitted.
const ALLOWED_ORIGINS = [process.env.FRONTEND_URL, process.env.MARKETING_URL]
  .map((o) => o?.trim().replace(/\/+$/, ''))
  .filter((o): o is string => !!o);

// Preview deployments are `<project>-<hash-or-git-branch>-<team-scope>.vercel.app`.
// The pattern exists only when BOTH the exact project slugs and the team scope
// are configured, so a look-alike project outside that scope never receives
// credentialed CORS (CWE-942). A value that is not a plain slug is refused
// before it can reach the regular expression.
const SLUG = /^[a-z0-9-]+$/;

function previewOriginPattern(): RegExp | undefined {
  const scope = process.env.VERCEL_PREVIEW_SCOPE?.trim() ?? '';
  const projects = (process.env.VERCEL_PREVIEW_PROJECTS ?? '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (!SLUG.test(scope) || !projects.length) return undefined;
  if (!projects.every((p) => SLUG.test(p))) return undefined;
  return new RegExp(
    `^https://(${projects.join('|')})-[a-z0-9-]+-${scope}\\.vercel\\.app$`,
  );
}

// Feature 51 FR-009: credentialed CORS is bound to BFF_PORTAL_ORIGIN (the exact
// origin the BFF cookie/CSRF policy uses) while the BFF is enabled; the lists
// above only ever grant non-credentialed reads then.
const corsPolicy = new ApiAuthorityCorsPolicy({
  staticOrigins: ALLOWED_ORIGINS,
  previewPattern: previewOriginPattern(),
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
