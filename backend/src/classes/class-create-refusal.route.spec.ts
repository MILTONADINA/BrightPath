/**
 * P1-3, FR-016: a create the server refused before any write releases its
 * Idempotency-Key, so the form that was right can be sent again once the cause
 * is fixed. Over the real replay interceptor.
 */
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { RolesGuard } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { IdempotencyInterceptor } from '../common/interceptors/idempotency.interceptor';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { PrismaService } from '../prisma/prisma.service';
import { createScopedClass } from './class-scoped-write.helper';
import { ClassesController } from './classes.controller';
import { ClassesService } from './classes.service';

const id = (n: number) => `00000000-0000-4000-8000-0000000000${n}`;

function keyStore() {
  type Stored = Record<string, unknown>;
  type Where = { key: string; response?: { equals: unknown } };
  const rows = new Map<string, Stored>();
  const hit = ({ key, response }: Where) => {
    const row = rows.get(key);
    if (!row || !response) return row;
    return JSON.stringify(row.response) === JSON.stringify(response.equals)
      ? row
      : undefined;
  };
  return {
    create: ({ data }: { data: Stored }) => {
      const key = data.key as string;
      if (rows.has(key))
        return Promise.reject(
          Object.assign(new Error('dup'), { code: 'P2002' }),
        );
      rows.set(key, { ...data });
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    update: ({ where, data }: { where: Where; data: Stored }) =>
      Promise.resolve(Object.assign(rows.get(where.key) as Stored, data)),
    updateMany: ({ where, data }: { where: Where; data: Stored }) => {
      const row = hit(where);
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: Where }) => {
      const row = hit(where);
      if (row) rows.delete(where.key);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
  };
}

const signIn: CanActivate = {
  canActivate: (context: ExecutionContext) => {
    const req = context.switchToHttp().getRequest<Record<string, unknown>>();
    req.user = { sub: id(11), tenant_id: id(12) };
    req.organizationScope = { tenantWide: true, organizationIds: [] };
    return true;
  },
};

it('releases the key of a refused create, then creates the class once', async () => {
  const found = () => jest.fn().mockResolvedValue({ id: 'found' });
  const create = jest.fn().mockResolvedValue({ id: id(19), name: 'Grade 1' });
  const tx = { classes: { create }, class_sections: { create: jest.fn() } };
  const prisma = {
    idempotency_keys: keyStore(),
    academic_years: { findFirst: found() },
    grade_levels: { findFirst: found() },
    organizations: { findFirst: found() },
    $transaction: (work: (client: typeof tx) => unknown) => work(tx),
  };
  prisma.grade_levels.findFirst.mockResolvedValueOnce(null);
  const module = await Test.createTestingModule({
    controllers: [ClassesController],
    providers: [
      { provide: PrismaService, useValue: prisma },
      { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
      {
        provide: ClassesService,
        useValue: {
          create: (...args: [never, never]) =>
            createScopedClass(prisma as never, ...args),
        },
      },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(signIn)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication({ logger: false });
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  const intent = id(13);
  const send = () =>
    request(app.getHttpServer())
      .post('/classes')
      .set('Idempotency-Key', intent)
      .send({
        name: 'Grade 1',
        organization_id: id(14),
        academic_year_id: id(15),
        grade_level_id: id(16),
        intent_id: intent,
      });
  try {
    expect((await send()).status).toBe(404);
    expect(create).not.toHaveBeenCalled();
    expect((await send()).status).toBe(201);
    expect((await send()).status).toBe(201);
    expect(create).toHaveBeenCalledTimes(1);
  } finally {
    await app.close();
  }
});
