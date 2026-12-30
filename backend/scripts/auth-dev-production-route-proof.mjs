// INV-SEC-102 / SEC-006: run AFTER nest build, against the emitted AuthModule.
// No AppModule, provider credentials, database connection or live service is used.
import assert from 'node:assert/strict';
import { Server } from 'node:http';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthModule } from '../dist/auth/auth.module.js';
import { AuthDevController } from '../dist/auth/auth-dev.controller.js';
import { SupabaseGuard } from '../dist/auth/supabase.guard.js';
import { PrismaService } from '../dist/prisma/prisma.service.js';

async function main() {
  assert.equal(process.env.NODE_ENV, 'production');
  assert.equal(process.env.AUTH_DEV_ROLE_ROUTE_ENABLED, 'true');
  assert.notEqual(process.env.SWAGGER_EXPORT, 'true');
  let guardCalls = 0;
  let writes = 0;
  /** @type {unknown} */
  const declared = Reflect.getMetadata('controllers', AuthModule);
  assert.ok(Array.isArray(declared));
  const containsDev = declared.some(
    (controller) => controller === AuthDevController,
  );
  const moduleRef = await Test.createTestingModule({
    controllers: containsDev ? [AuthDevController] : [],
    providers: [
      {
        provide: PrismaService,
        useValue: {
          $queryRaw: () => Promise.resolve([]),
          $executeRaw: () => Promise.resolve(++writes),
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: () => {
        guardCalls += 1;
        return false;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  try {
    app.setGlobalPrefix('api/v1');
    await app.init();
    /** @type {unknown} */
    const server = app.getHttpServer();
    assert.ok(server instanceof Server);
    const response = await request(server)
      .post('/api/v1/auth/dev/assign-role')
      .send({ role: 'owner' });
    /** @type {unknown} */
    const body = response.body;
    assert.ok(typeof body === 'object' && body !== null && 'message' in body);
    assert.equal(response.status, 404);
    assert.equal(body.message, 'Cannot POST /api/v1/auth/dev/assign-role');
    assert.equal(guardCalls, 0);
    assert.equal(writes, 0);
    assert.equal(containsDev, false);
    console.log(
      'PASS: SEC-006 emitted production AuthModule: router 404, guard calls=0, writes=0, dev controller absent',
    );
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
