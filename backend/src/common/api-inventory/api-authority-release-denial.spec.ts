import { Controller, Get, Post, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ApiOkResponse, DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { Public } from '../../auth/public.decorator';
import { ReleaseAuthorityProbe } from '../decorators/release-authority-probe.decorator';
import { ReleaseAdmissionGuard } from '../guards/release-admission.guard';
import {
  apiAuthoritySha256,
  buildApiAuthorityInventoryReport,
} from './api-authority-inventory.report';
import type {
  ApiAuthorityOpenApiDocument,
  ApiAuthorityInventoryEvidence,
} from './api-authority-inventory.types';

@Controller('inv')
class ApiAuthorityInventoryDenialController {
  @Get('product')
  @ApiOkResponse({ description: 'ok' })
  product() {
    return { ok: true };
  }

  @Public()
  @Post('public-effect')
  @ApiOkResponse({ description: 'ok' })
  publicEffect() {
    return { ok: true };
  }

  @ReleaseAuthorityProbe()
  @Get('probe')
  @ApiOkResponse({ description: 'ok' })
  probe() {
    return { ok: true };
  }
}

describe('FR-003 inventory and the release-admission boundary agree', () => {
  const original = { ...process.env };
  let app: INestApplication;
  let document: ApiAuthorityOpenApiDocument;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ApiAuthorityInventoryDenialController],
      providers: [{ provide: APP_GUARD, useClass: ReleaseAdmissionGuard }],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('inv').build(),
    ) as unknown as ApiAuthorityOpenApiDocument;
  });

  afterAll(async () => {
    process.env = original;
    await app.close();
  });

  const evidence = (): ApiAuthorityInventoryEvidence => ({
    artifact_digest: apiAuthoritySha256(JSON.stringify(document)),
    behavior: [],
    release: [],
    handler_contract_violations: [],
  });

  it('FR-003 a route present in the inventory but not admitted is denied by the guard and never reported as available', async () => {
    process.env.NODE_ENV = 'production';
    const report = buildApiAuthorityInventoryReport({
      document,
      evidence: evidence(),
      controllerRouteKeys: null,
      decision: null,
    });
    expect(report.entry_count).toBe(3);

    for (const [method, path] of [
      ['get', '/inv/product'],
      ['post', '/inv/public-effect'],
    ] as const) {
      const res = await request(app.getHttpServer())[method](path);
      // The deployed guard denies the route, and the report agrees.
      expect(res.status).toBe(503);
      expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
      const entry = report.entries.find(
        (e) => e.operation_key === `${method.toUpperCase()} ${path}`,
      );
      expect(entry?.schema_present.current).toBe(true);
      expect(entry?.admission).toBe('DENIED_NO_SIGNED_DECISION');
      expect(entry?.behavior_evidence_current.current).toBe(false);
      expect(entry?.release_evidence_current.current).toBe(false);
    }
    expect(
      report.entries.some(
        (e) => e.admission === 'ADMITTED_BY_SIGNED_RELEASE_DECISION',
      ),
    ).toBe(false);
  });

  it('FR-003 @Public metadata is not release authority: the public route is denied like any other', async () => {
    process.env.NODE_ENV = 'production';
    const res = await request(app.getHttpServer()).post('/inv/public-effect');
    expect(res.status).toBe(503);
  });

  it('FR-003 the same routes stay reachable in a test runtime, which the report does not treat as admission', async () => {
    process.env.NODE_ENV = 'test';
    const res = await request(app.getHttpServer()).get('/inv/product');
    expect(res.status).toBe(200);
    const report = buildApiAuthorityInventoryReport({
      document,
      evidence: evidence(),
      controllerRouteKeys: null,
      decision: null,
    });
    expect(report.entries.every((e) => e.admission.startsWith('DENIED_'))).toBe(
      true,
    );
  });
});
