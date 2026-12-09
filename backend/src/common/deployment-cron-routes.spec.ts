import 'reflect-metadata';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { INestApplication, InjectionToken, Type } from '@nestjs/common';
import {
  PARAMTYPES_METADATA,
  SELF_DECLARED_DEPS_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import {
  compiledRoutesOf,
  loadAppModule,
  routeGuards,
} from './testing/app-module-routes.spec-helper';
import { CronSecretGuard } from './guards/cron-secret.guard';

const sourceRoot = resolve(__dirname, '..');
const config: { crons: { path: string }[] } = JSON.parse(
  readFileSync(resolve(sourceRoot, '../vercel.json'), 'utf8'),
);

interface Route {
  owner: Type<object>;
  method: string;
  verb: 'get' | 'post';
  path: string;
  guards: Type<object>[];
}

const routes: Route[] = [];
// Route owners come from the compiled module graph the application boots,
// independently of whether an owner carries the security guard.
for (const compiled of compiledRoutesOf(loadAppModule({ fullSurface: true }))) {
  const owner = compiled.controller as Type<object>;
  const prefix: unknown = Reflect.getMetadata(PATH_METADATA, owner);
  if (typeof prefix !== 'string' || !prefix.startsWith('internal/')) continue;
  const [verbName, path] = compiled.binding.split(' ');
  const verb = verbName.toLowerCase();
  const method = Object.getOwnPropertyNames(owner.prototype).find(
    (name) =>
      Object.getOwnPropertyDescriptor(owner.prototype, name)?.value ===
      compiled.handler,
  );
  if ((verb !== 'get' && verb !== 'post') || method === undefined) continue;
  const guards = routeGuards(compiled) as Type<object>[];
  if (
    prefix.startsWith('internal/cron') ||
    guards.includes(CronSecretGuard) ||
    config.crons.some((cron) => cron.path === path)
  )
    routes.push({ owner, method, verb, path, guards });
}

// Replace business work only; route and guard metadata stay on the HTTP handler.
const effects = new Map<string, jest.SpyInstance<unknown, []>>();
for (const route of routes) {
  const prototype = route.owner.prototype as Record<string, () => unknown>;
  const original = prototype[route.method];
  const effect = jest
    .spyOn(prototype, route.method)
    .mockReturnValue({ ok: true });
  for (const key of Reflect.getMetadataKeys(original))
    Reflect.defineMetadata(key, Reflect.getMetadata(key, original), effect);
  effects.set(`${route.verb} ${route.path}`, effect);
}

describe('INV-SEC-144 every cron route authenticates before business work', () => {
  let app: INestApplication;
  const originalSecret = process.env.CRON_SECRET;

  beforeAll(async () => {
    const owners = [...new Set(routes.map((route) => route.owner))];
    const dependencies = new Set<InjectionToken>();
    for (const owner of owners) {
      const types: Type<object>[] =
        Reflect.getMetadata(PARAMTYPES_METADATA, owner) ?? [];
      for (const type of types) dependencies.add(type);
      const explicit: { param: InjectionToken }[] =
        Reflect.getMetadata(SELF_DECLARED_DEPS_METADATA, owner) ?? [];
      for (const { param } of explicit) dependencies.add(param);
    }
    const builder = Test.createTestingModule({
      controllers: owners,
      providers: [...dependencies].map((provide) => ({
        provide,
        useValue: {},
      })),
    });
    for (const guard of new Set(routes.flatMap((route) => route.guards))) {
      // Profile/operation admission is orthogonal. Never override cron auth.
      if (guard !== CronSecretGuard)
        builder.overrideGuard(guard).useValue({ canActivate: () => true });
    }
    const module = await builder.compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useLogger(false);
    await app.init();
  });

  afterEach(() => jest.clearAllMocks());
  afterAll(async () => {
    if (originalSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = originalSecret;
    jest.restoreAllMocks();
    await app.close();
  });

  it('maps every scheduled Vercel GET to exactly one CronSecretGuard route', () => {
    expect(config.crons.length).toBeGreaterThanOrEqual(10);
    expect(routes.length).toBeGreaterThanOrEqual(config.crons.length);
    for (const cron of config.crons) {
      const matches = routes.filter(
        (route) => route.verb === 'get' && route.path === cron.path,
      );
      expect(matches).toHaveLength(1);
      expect(matches[0].guards).toContain(CronSecretGuard);
    }
  });

  it.each(routes)(
    '$verb $path refuses missing, blank, wrong and absent credentials',
    async (route) => {
      expect(route.guards).toContain(CronSecretGuard);
      const effect = effects.get(`${route.verb} ${route.path}`);
      const call = () => request(app.getHttpServer())[route.verb](route.path);
      expect(effect).toBeDefined();
      for (const secret of [undefined, '', '   ']) {
        if (secret === undefined) delete process.env.CRON_SECRET;
        else process.env.CRON_SECRET = secret;
        await call()
          .set('Authorization', 'Bearer disposable-cron-placeholder')
          .expect(401);
        expect(effect).not.toHaveBeenCalled();
      }
      process.env.CRON_SECRET = 'disposable-cron-placeholder';
      await call().expect(401);
      await call()
        .set('Authorization', 'Bearer disposable-wrong-placeholder')
        .expect(401);
      expect(effect).not.toHaveBeenCalled();
      const response = await call()
        .set('Authorization', 'Bearer disposable-cron-placeholder')
        .expect(200);
      expect(response.body).toEqual({ ok: true });
      expect(effect).toHaveBeenCalledTimes(1);
    },
  );
});
