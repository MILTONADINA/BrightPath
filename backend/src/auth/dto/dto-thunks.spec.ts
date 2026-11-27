import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { defaultMetadataStorage } from 'class-transformer/cjs/storage';
import { validateSync } from 'class-validator';
import * as m0 from './principal-capabilities.dto';
import * as m1 from './auth-impersonation-response.dto';
import * as m2 from './web-native-credentials.dto';
import * as m3 from './security-keys-supply-chain.dto';
import * as m4 from './auth.dto';

const MODULES: Record<string, Record<string, unknown>> = {
  'principal-capabilities.dto': m0 as never,
  'auth-impersonation-response.dto': m1 as never,
  'web-native-credentials.dto': m2 as never,
  'security-keys-supply-chain.dto': m3 as never,
  'auth.dto': m4 as never,
};

type Ctor = (new () => object) & { prototype: object };

function propsOf(cls: Ctor): string[] {
  const swagger = (Reflect.getMetadata(
    'swagger/apiModelPropertiesArray',
    cls.prototype,
  ) ?? []) as string[];
  return swagger.map((p) => p.replace(/^:/, ''));
}

function isThunk(fn: unknown): boolean {
  const src = Function.prototype.toString.call(fn);
  return !src.startsWith('class') && !src.includes('[native code]');
}

describe('DTO decorator thunks resolve and the DTOs transform/validate without throwing', () => {
  for (const [file, mod] of Object.entries(MODULES)) {
    const classes = Object.entries(mod).filter(
      (e): e is [string, Ctor] =>
        typeof e[1] === 'function' &&
        /^[A-Z]/.test(e[0]) &&
        !!(e[1] as Ctor).prototype,
    );
    it(`${file}: swagger type thunks point at real types`, () => {
      expect(classes.length).toBeGreaterThan(0);
      for (const [, cls] of classes) {
        for (const prop of propsOf(cls)) {
          const meta = Reflect.getMetadata(
            'swagger/apiModelProperties',
            cls.prototype,
            prop,
          ) as { type?: unknown };
          if (typeof meta?.type === 'function' && isThunk(meta.type)) {
            const resolved = (meta.type as () => unknown)();
            expect(resolved).toBeDefined();
          }
        }
      }
    });
    it(`${file}: class-transformer type thunks and validation predicates run`, () => {
      expect(Array.from(classes).length).toBeGreaterThan(0);
      for (const [, cls] of classes) {
        const sample: Record<string, unknown> = {};
        for (const prop of propsOf(cls)) sample[prop] = [{}];
        const sampleOne: Record<string, unknown> = {};
        for (const prop of propsOf(cls)) sampleOne[prop] = {};
        for (const input of [{}, sample, sampleOne]) {
          const inst = plainToInstance(cls, input);
          expect(inst).toBeInstanceOf(cls);
          expect(() => validateSync(inst)).not.toThrow();
        }
        for (const prop of propsOf(cls)) {
          const t = defaultMetadataStorage.findTypeMetadata(cls, prop);
          if (t)
            expect(
              t.typeFunction({ object: {}, property: prop }),
            ).toBeDefined();
        }
      }
    });
  }
});
