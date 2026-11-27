// INV-VERIFY-024-TOPOLOGY: Verifies AppModule APP_GUARD registration order puts the pre-gate throttler immediately before release admission.
/**
 * RA-REV-LOW-pregate (INV-AUTHZ-043): the per-IP pre-gate budget runs before
 * ReleaseAdmissionGuard, on throttler storage, so an anonymous flood past the
 * budget never reaches the release-authority gate's database snapshot.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
import { Controller, Get, type INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { getStorageToken, type ThrottlerStorage } from '@nestjs/throttler';
import request = require('supertest');
import { RELEASE_AUTHORITY_GATE } from '../../release-authority/release-authority-gate.helper';
import { ReleaseAdmissionGuard } from './release-admission.guard';
import {
  RELEASE_PREGATE_DEFAULTS,
  releasePreGateBudget,
} from './release-pregate-budget.helper';
import { ReleasePreGateThrottlerGuard } from './release-pregate-throttler.guard';

@Controller('widgets')
class WidgetsController {
  @Get()
  list() {
    return { ok: true };
  }
}

/** In-memory stand-in with the ThrottlerStorage contract. */
function memoryStorage(): ThrottlerStorage {
  const hits = new Map<string, number>();
  return {
    increment: async (key: string, _ttl: number, limit: number) => {
      const n = (hits.get(key) ?? 0) + 1;
      hits.set(key, n);
      return {
        totalHits: n,
        timeToExpire: 60,
        isBlocked: n > limit,
        timeToBlockExpire: 0,
      };
    },
  } as unknown as ThrottlerStorage;
}

describe('RA-REV-LOW-pregate per-IP budget before the release gate', () => {
  const original = { ...process.env };
  let app: INestApplication;
  const gate = { admitRestricted: jest.fn(async () => true) };

  beforeAll(async () => {
    process.env.RELEASE_PREGATE_LIMIT = '3';
    process.env.RELEASE_PREGATE_TTL_MS = '60000';
    const moduleRef = await Test.createTestingModule({
      controllers: [WidgetsController],
      providers: [
        { provide: getStorageToken(), useValue: memoryStorage() },
        { provide: RELEASE_AUTHORITY_GATE, useValue: gate },
        { provide: APP_GUARD, useClass: ReleasePreGateThrottlerGuard },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
      ],
    }).compile();
    app = moduleRef.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(async () => {
    process.env = original;
    await app.close();
  });

  it('RA-REV-LOW-pregate a flood past the budget is refused before the gate is consulted', async () => {
    process.env.NODE_ENV = 'production';
    gate.admitRestricted.mockClear();
    const statuses: number[] = [];
    for (let i = 0; i < 6; i += 1)
      statuses.push(
        (await request(app.getHttpServer()).get('/widgets')).status,
      );
    expect(statuses).toEqual([200, 200, 200, 429, 429, 429]);
    expect(gate.admitRestricted).toHaveBeenCalledTimes(3);
  });

  it('RA-REV-LOW-pregate is registered immediately before ReleaseAdmissionGuard in AppModule', () => {
    const src = readFileSync(join(__dirname, '../../app.module.ts'), 'utf8');
    const order = [...src.matchAll(/provide: APP_GUARD, useClass: (\w+)/g)].map(
      (m) => m[1],
    );
    expect(order.indexOf('ReleasePreGateThrottlerGuard')).toBe(
      order.indexOf('ReleaseAdmissionGuard') - 1,
    );
    expect(order.indexOf('ReleasePreGateThrottlerGuard')).toBe(0);
    // Both registered names are bound to the guard modules under test here.
    expect(src).toContain(
      "import { ReleasePreGateThrottlerGuard } from './common/guards/release-pregate-throttler.guard';",
    );
    expect(src).toContain(
      "import { ReleaseAdmissionGuard } from './common/guards/release-admission.guard';",
    );
  });

  it('RA-REV-LOW-pregate config: documented defaults, validated ranges, invalid never widens', () => {
    expect(releasePreGateBudget({})).toEqual({
      ...RELEASE_PREGATE_DEFAULTS,
      invalid: [],
    });
    expect(
      releasePreGateBudget({
        RELEASE_PREGATE_LIMIT: '50',
        RELEASE_PREGATE_TTL_MS: '1000',
      }),
    ).toEqual({ limit: 50, ttl_ms: 1000, invalid: [] });
    for (const bad of ['0', '-1', '1e9', 'abc', '100001']) {
      expect(releasePreGateBudget({ RELEASE_PREGATE_LIMIT: bad })).toEqual({
        ...RELEASE_PREGATE_DEFAULTS,
        invalid: ['RELEASE_PREGATE_LIMIT'],
      });
    }
    expect(
      releasePreGateBudget({ RELEASE_PREGATE_TTL_MS: '999' }).invalid,
    ).toEqual(['RELEASE_PREGATE_TTL_MS']);
  });
});
