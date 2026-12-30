import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ApiOperation, DocumentBuilder } from '@nestjs/swagger';
import request from 'supertest';
import { PrismaService } from '../prisma/prisma.service';
import { createBrightPathOpenApiDocument } from '../openapi-response-envelope';
import { ReleaseCatalogueModule } from './release-catalogue.module';
import { ReleaseCatalogueStartupService } from './release-catalogue-startup.service';
import {
  catalogueDigest,
  RELEASE_CATALOGUE_DIGEST,
  RELEASE_CATALOGUE_ENTRIES_TOKEN,
} from './release-catalogue.tokens';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  excludeNonAdmittedHandlers,
  parseReleaseBuildAllowlist,
} from './adr007-release-exclusion.helper';
import { discoverReleaseControllers } from './adr007-release-inventory.helper';

it.each([false, true])(
  'RELEASE-AUTH-AC-001 narrowed app uses real startup totality (leftover=%s)',
  async (leftover) => {
    @Controller()
    class ProfileController {
      @Get('health')
      @ApiOperation({ operationId: 'meta.health.liveness' })
      admitted() {
        return { status: 'ok' };
      }

      @Get('health/readiness')
      @ApiOperation({ operationId: 'candidate.readiness' })
      candidate() {
        return { candidate: true };
      }

      @Get('unmapped-candidate')
      @ApiOperation({ operationId: 'candidate.unmapped' })
      unmapped() {
        return { candidate: true };
      }
    }
    @Module({
      imports: [ReleaseCatalogueModule],
      controllers: [ProfileController],
    })
    class ProfileModule {}
    const previous = process.env.RELEASE_BUILD_ALLOWLIST_JSON;
    const previousVercel = process.env.VERCEL;
    process.env.VERCEL = '1';
    process.env.RELEASE_BUILD_ALLOWLIST_JSON = JSON.stringify([
      'meta.health.liveness',
    ]);
    const testing = await Test.createTestingModule({ imports: [ProfileModule] })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    const app = testing.createNestApplication({ logger: false });
    try {
      app.setGlobalPrefix('api/v1');
      const document = createBrightPathOpenApiDocument(
        app,
        new DocumentBuilder().build(),
      );
      expect(Object.keys(document.paths)).toEqual([
        '/api/v1/health',
        '/api/v1/admin/test-data/cleanup',
      ]);
      expect(
        document.paths['/api/v1/admin/test-data/cleanup'].delete,
      ).toMatchObject({
        operationId: 'AdminController_cleanupTestData',
        deprecated: true,
      });
      expect(document.paths['/api/v1/health'].get?.operationId).toBe(
        'meta.health.liveness',
      );
      expect(JSON.stringify(document)).not.toContain('candidate.readiness');
      expect(JSON.stringify(document)).not.toContain('candidate.unmapped');
      // The allowlist never narrows the catalogue (or its digest): a signed
      // profile binds to the complete catalogue, so the environment must not
      // change what the signature covers. Only mounted handlers are removed.
      expect(
        app.get<readonly CatalogueEntry[]>(RELEASE_CATALOGUE_ENTRIES_TOKEN),
      ).toBe(RELEASE_CATALOGUE_ENTRIES);
      expect(app.get<string>(RELEASE_CATALOGUE_DIGEST)).toBe(
        catalogueDigest(RELEASE_CATALOGUE_ENTRIES),
      );
      expect(
        discoverReleaseControllers([ProfileController])[0].handlers,
      ).toHaveLength(1);
      if (leftover) {
        Get('health/readiness')(
          ProfileController.prototype,
          'candidate',
          Object.getOwnPropertyDescriptor(
            ProfileController.prototype,
            'candidate',
          )!,
        );
        await expect(app.init()).rejects.toThrow(
          /RELEASE\.CATALOGUE\.REFUSED.*MISSING_MAPPING/,
        );
        expect(app.get(ReleaseCatalogueStartupService).report()?.ok).toBe(
          false,
        );
        return;
      }
      await app.init();
      expect(app.get(ReleaseCatalogueStartupService).report()).toMatchObject({
        ok: true,
        entry_count: 1,
        compiled_count: 1,
      });
      await request(app.getHttpServer()).get('/api/v1/health').expect(200);
      await request(app.getHttpServer())
        .get('/api/v1/health/readiness')
        .expect(404);
      await request(app.getHttpServer())
        .get('/api/v1/unmapped-candidate')
        .expect(404);
      await request(app.getHttpServer())
        .delete('/api/v1/admin/test-data/cleanup')
        .expect(404);
    } finally {
      await app.close();
      if (previous === undefined)
        delete process.env.RELEASE_BUILD_ALLOWLIST_JSON;
      else process.env.RELEASE_BUILD_ALLOWLIST_JSON = previous;
      if (previousVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = previousVercel;
    }
  },
);

it('RELEASE-AUTH-AC-001 malformed profiles, duplicate IDs and unknown operations fail closed', () => {
  expect(() => parseReleaseBuildAllowlist('{}')).toThrow(
    'INVALID_RELEASE_BUILD_ALLOWLIST',
  );
  expect(() => parseReleaseBuildAllowlist('[1]')).toThrow(
    'INVALID_RELEASE_BUILD_ALLOWLIST',
  );
  expect(() => excludeNonAdmittedHandlers([], [], ['unknown'])).toThrow(
    'UNKNOWN_RELEASE_OPERATION',
  );
  expect(() => excludeNonAdmittedHandlers([], [], ['same', 'same'])).toThrow(
    'DUPLICATE_RELEASE_OPERATION',
  );
  expect(parseReleaseBuildAllowlist(undefined)).toBeNull();
  expect(parseReleaseBuildAllowlist('[]')).toEqual([]);
});
