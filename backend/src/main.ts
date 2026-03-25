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

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Initialise Sentry as early as possible so all subsequent errors are captured.
  // SentryService degrades gracefully when @sentry/node is not installed or DSN is absent.
  const sentryService = new SentryService();
  await sentryService.init();

  const app = await NestFactory.create(AppModule);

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

  // Enable CORS for frontend development and production
  app.enableCors({
    origin: [
      'http://localhost:5173', // Vite dev server
      'http://localhost:8080', // Alternative dev port
      'http://127.0.0.1:5173',
      'http://127.0.0.1:8080',
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      'http://localhost:3001',
      'http://127.0.0.1:3001',
      process.env.FRONTEND_URL, // Production frontend URL
    ].filter(Boolean),
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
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
        // Log validation errors for debugging
        logger.error(`Validation errors: ${JSON.stringify(errors, null, 2)}`);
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

  // OpenAPI / Swagger documentation (Batch 2.0)
  const swaggerConfig = new DocumentBuilder()
    .setTitle('BrightPath API')
    .setDescription(
      'Multi-surface school management platform API. ' +
      'Serves web portal (React/MUI), native apps (Flutter), and PWA. ' +
      'All business data access goes through this API — no direct database calls from clients.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'Supabase JWT token' },
      'supabase-jwt',
    )
    .addServer('http://localhost:3000', 'Local development')
    .addServer('https://api.brightpath.school', 'Production')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document, {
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

  const port = process.env.PORT ?? 3000;
  await app.listen(port, '0.0.0.0');

  logger.log(`Backend server running on http://localhost:${port}`);
  logger.log(`Swagger docs at http://localhost:${port}/api/v1/docs`);
}
void bootstrap();
