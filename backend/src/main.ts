import 'dotenv/config';
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger, BadRequestException } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import * as express from 'express';
import * as fs from 'fs';
import helmet from 'helmet';
import { SentryService } from './common/monitoring/sentry.service';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { WINSTON_MODULE_NEST_PROVIDER } from 'nest-winston';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Initialise Sentry as early as possible so all subsequent errors are captured.
  // SentryService degrades gracefully when @sentry/node is not installed or DSN is absent.
  const sentryService = new SentryService();
  await sentryService.init();

  const app = await NestFactory.create(AppModule);

  // Ensure onModuleDestroy hooks fire on SIGTERM/SIGINT (Docker stop, Render deploys)
  app.enableShutdownHooks();

  // Structured logging interceptor — every request logged with tenantId, userId, duration
  app.useGlobalInterceptors(new LoggingInterceptor());

  // HTTP security headers (Batch 1.1)
  app.use(
    helmet({
      frameguard: { action: 'deny' },
      noSniff: true,
      hidePoweredBy: true,
      dnsPrefetchControl: { allow: false },
      ieNoOpen: true,
      hsts: {
        maxAge: 31536000,
        includeSubDomains: true,
        preload: true,
      },
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: false, // JSON API — CSP unnecessary. Enable selectively for Swagger UI if needed.
      crossOriginEmbedderPolicy: false, // Required for mobile clients
      crossOriginOpenerPolicy: { policy: 'same-origin' },
      crossOriginResourcePolicy: { policy: 'cross-origin' }, // Required for mobile/cross-origin clients
    }),
  );

  // API responses should not be cached by proxies/CDNs (prevents stale data + data leakage)
  app.use(
    (
      _req: unknown,
      res: { setHeader: (k: string, v: string) => void },
      next: () => void,
    ) => {
      res.setHeader(
        'Cache-Control',
        'no-store, no-cache, must-revalidate, proxy-revalidate',
      );
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
      res.setHeader('Surrogate-Control', 'no-store');
      next();
    },
  );

  // Enable CORS — production restricts to FRONTEND_URL only
  const isProduction = process.env.NODE_ENV === 'production';
  const frontendUrl = process.env.FRONTEND_URL?.replace(/\/+$/, ''); // strip trailing slash
  app.enableCors({
    origin: isProduction
      ? [frontendUrl, process.env.MARKETING_URL].filter(Boolean)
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
        ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Accept',
      'X-Requested-With',
      'X-BrightPath-Surface',
      'X-Idempotency-Key',
    ],
  });

  // Global validation pipe for DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        logger.error(`Validation failed for ${errors.length} fields`);
        return new BadRequestException({
          message: 'Validation failed',
          errors: errors.map((e) => ({
            field: e.property,
            constraints: e.constraints,
          })),
        });
      },
    }),
  );

  // API versioning (Batch 6.4) — all endpoints prefixed with /api/v1
  app.setGlobalPrefix('api/v1');

  // Ensure body parsing is enabled
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // OpenAPI / Swagger documentation
  // Disabled in production unless SWAGGER_ENABLED=true (e.g. for staging)
  const enableSwagger =
    process.env.NODE_ENV !== 'production' ||
    process.env.SWAGGER_ENABLED === 'true';

  if (enableSwagger) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('BrightPath API')
      .setDescription(
        'Multi-surface school management platform API. ' +
          'Serves web portal (React/MUI), native apps (Flutter), and PWA. ' +
          'All business data access goes through this API — no direct database calls from clients.',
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
      .addServer('http://localhost:3000', 'Local development')
      .addServer('https://brightpath-1-8lx7.onrender.com', 'Production')
      .build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api/docs', app, document, {
      swaggerOptions: {
        persistAuthorization: true,
        docExpansion: 'none',
        filter: true,
        tagsSorter: 'alpha',
      },
    });

    // Export OpenAPI spec to file (for Dart SDK generation)
    if (process.env.SWAGGER_EXPORT === 'true') {
      fs.writeFileSync('./openapi.json', JSON.stringify(document, null, 2));
      logger.log('OpenAPI spec exported to openapi.json');
    }

    logger.log('Swagger docs available at /api/docs');
  }

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Backend server running on http://localhost:${port}`);
}
void bootstrap();
