import 'reflect-metadata';
import { Controller, Delete, Get, Patch, Post, Put } from '@nestjs/common';
import { DiscoveryService, MetadataScanner } from '@nestjs/core';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import {
  BACKEND_ARTIFACT_MEMBER,
  RELEASE_CATALOGUE_ENTRIES,
} from './release-catalogue.entries';
import { ReleaseCatalogueStartupService } from './release-catalogue-startup.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from './release-catalogue-gate.helper';

/**
 * FR-008 (BP-RELEASE-OPERATIONS-001): startup fails closed on a missing,
 * duplicate, unrecognized, cyclic, family-only or wrong-artifact mapping over
 * the bindings compiled into the process; development/test is report-only.
 * US-39.3 independent test: delete one mapping and call that route directly;
 * startup fails and the direct call is denied (BP-BLUEPRINT-0020-R01-AC-001).
 */

const DECORATORS = {
  GET: Get,
  POST: Post,
  PUT: Put,
  PATCH: Patch,
  DELETE: Delete,
} as const;
type Method = keyof typeof DECORATORS;

/** Build one real Nest controller per binding, decorated exactly as Nest would. */
function controllerFor(
  binding: string,
  index: number,
): { metatype: unknown; instance: object } {
  const [method, path] = binding.split(' ') as [Method, string];
  const cls = class {} as {
    new (): object;
    prototype: Record<string, unknown>;
  };
  Object.defineProperty(cls, 'name', { value: `Fixture${index}Controller` });
  const name = 'handle';
  cls.prototype[name] = function handle() {};
  const descriptor = Object.getOwnPropertyDescriptor(cls.prototype, name)!;
  DECORATORS[method](path.replace(/^\/api\/v1/, ''))(
    cls.prototype,
    name,
    descriptor,
  );
  Controller()(cls);
  return { metatype: cls, instance: new cls() };
}

function startup(
  compiledBindings: readonly string[],
  entries: readonly CatalogueEntry[] = RELEASE_CATALOGUE_ENTRIES,
) {
  const wrappers = compiledBindings.map(controllerFor);
  const discovery = {
    getControllers: () => wrappers,
  } as unknown as DiscoveryService;
  return new ReleaseCatalogueStartupService(
    discovery,
    new MetadataScanner(),
    entries,
    [BACKEND_ARTIFACT_MEMBER],
  );
}

const ALL = RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding);
const PRODUCTION = { NODE_ENV: 'production' };
const TEST = { NODE_ENV: 'test' };

describe('FR-008 startup totality over compiled bindings', () => {
  it('FR-008 the shipped catalogue is total over its own compiled release set', () => {
    const report = startup(ALL).check(PRODUCTION);
    expect(report.ok).toBe(true);
    expect(report.findings).toEqual([]);
    expect(report.compiled_count).toBe(ALL.length);
  });

  it('FR-008 BP-BLUEPRINT-0020-R01-AC-001 deleting one mapping fails startup and the direct call is denied', () => {
    const deleted = 'GET /api/v1/sync/conflicts/:table/:id';
    const entries = RELEASE_CATALOGUE_ENTRIES.filter(
      (e) => e.binding !== deleted,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /RELEASE\.CATALOGUE\.REFUSED.*MISSING_MAPPING/,
    );
    const verdict = decideCatalogueGate({
      binding: deleted,
      index: buildGateIndex(entries),
      admitted: new Set(),
    });
    expect(verdict).toMatchObject({
      allow: false,
      code: 'RELEASE.OPERATION.DISABLED',
      reason: 'UNLISTED_BINDING',
    });
  });

  it.each([
    ['public', 'GET /api/v1/health'],
    ['job/bootstrap', 'POST /api/v1/release-control/activations'],
    ['file/generic sync', 'POST /api/v1/sync/offline-pack'],
    ['recovery', 'GET /api/v1/release-control/receipts'],
  ])(
    'FR-008 BP-BLUEPRINT-0020-R01-AC-001 deleting the %s mapping rejects startup',
    (_label, binding) => {
      const entries = RELEASE_CATALOGUE_ENTRIES.filter(
        (e) => e.binding !== binding,
      );
      expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
        /RELEASE\.CATALOGUE\.REFUSED/,
      );
    },
  );

  it('FR-008 an extra compiled route with no entry fails startup in the release artifact', () => {
    expect(() =>
      startup([...ALL, 'GET /api/v1/attendance/sessions']).check(PRODUCTION),
    ).toThrow(/MISSING_MAPPING/);
  });

  it('FR-008 an entry whose binding is not compiled is UNRECOGNIZED and fails startup', () => {
    const compiled = ALL.filter((b) => b !== 'POST /api/v1/contact');
    expect(() => startup(compiled).check(PRODUCTION)).toThrow(
      /UNRECOGNIZED_BINDING/,
    );
  });

  it('FR-008 a duplicate binding fails startup', () => {
    const dup = {
      ...RELEASE_CATALOGUE_ENTRIES[0],
      catalogue_operation_id: 'meta.health.liveness_copy',
    };
    expect(() =>
      startup(ALL, [...RELEASE_CATALOGUE_ENTRIES, dup]).check(PRODUCTION),
    ).toThrow(/DUPLICATE_BINDING/);
  });

  it('FR-008 a wrong-artifact mapping fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e, i) =>
      i === 0 ? { ...e, artifact_member: 'edge:mpesa-webhook' } : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /WRONG_ARTIFACT/,
    );
  });

  it('FR-008 a family-only mapping fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e, i) =>
      i === 0 ? { ...e, binding: 'GET /api/v1/health/*' } : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /FAMILY_ONLY_BINDING/,
    );
  });

  it('FR-008 a cyclic dependency fails startup', () => {
    const entries = RELEASE_CATALOGUE_ENTRIES.map((e) =>
      e.catalogue_operation_id === 'release.control.admit_manifest'
        ? { ...e, dependencies: ['release.control.rollback_manifest'] }
        : e,
    );
    expect(() => startup(ALL, entries).check(PRODUCTION)).toThrow(
      /CYCLIC_DEPENDENCY/,
    );
  });

  it('FR-008 development and test are report-only and count unmapped bindings', () => {
    const report = startup([
      ...ALL,
      'GET /api/v1/attendance/sessions',
      'GET /api/v1/students',
    ]).check(TEST);
    expect(report.ok).toBe(false);
    expect(report.unmapped_count).toBe(2);
  });

  it('FR-008 a Vercel runtime is release-restricted even when NODE_ENV says test', () => {
    expect(() =>
      startup([...ALL, 'GET /api/v1/students']).check({
        NODE_ENV: 'test',
        VERCEL: '1',
      }),
    ).toThrow();
  });
});
