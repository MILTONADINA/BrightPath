import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import * as express from 'express';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);

  // Enable CORS for frontend development and production
  app.enableCors({
    origin: [
      'http://localhost:5173', // Vite dev server
      'http://localhost:8080', // Alternative dev port
      'http://127.0.0.1:5173',
      'http://127.0.0.1:8080',
      'http://localhost:8081',
      'http://127.0.0.1:8081',
      process.env.FRONTEND_URL, // Production frontend URL
    ].filter(Boolean) as string[],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  });

  // Global validation pipe for DTOs
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: (errors) => {
        // Log validation errors for debugging
        console.error(
          '[ValidationPipe] Validation errors:',
          JSON.stringify(errors, null, 2),
        );
        const { BadRequestException } = require('@nestjs/common');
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

  // Ensure body parsing is enabled for Apollo Server 4
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  logger.log(`🚀 Backend server running on http://localhost:${port}`);
}
void bootstrap();
