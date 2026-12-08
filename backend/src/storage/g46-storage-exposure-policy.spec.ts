// INV-VERIFY-024-CLASS: Enumerates every backend controller and runtime source to census storage read, signed-URL and public-URL paths and asserts each is refused under the V1 defaults.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import 'reflect-metadata';
import {
  HttpException,
  Logger,
  RequestMethod,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import {
  GUARDS_METADATA,
  METHOD_METADATA,
  PATH_METADATA,
} from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import {
  MultipartUploadAdmissionGuard,
  UploadAdmissionGuard,
} from '../common/guards/upload-admission.guard';
import { LegacyFilePathGuard } from '../common/guards/legacy-file-path.guard';
import { DurableProcessAdmissionGuard } from '../common/durable-process/durable-process-admission.guard';
import { FILES_USE_PROFILE_OWNER_FILE_001 } from '../common/capabilities/durable-process-files-use.capabilities';
import { ProviderCustodyAdmissionGuard } from '../integrations/provider-custody-admission.guard';
import { LmsFilesOffGuard } from '../lms/lms-files-off.guard';
import { LmsAssignmentLegacyPathDeniedGuard } from '../assignments/journey/lms-assignment-journey-admission.guard';
import { FileIssuanceAdmissionGuard } from '../files/file-issuance-admission.guard';
import { FilesUseProfileGuard } from '../files/usage/files-use-profile.guard';
import { FILE_BUCKET_POLICIES } from '../files/file-bucket-policy.helper';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import { StorageService } from './storage.service';
import { STORAGE_PROXY_BUCKET } from './storage-object-scope.helper';

/**
 * Route census helpers for release-refusal specs (PREFLIGHT G4.6). They
 * reflect real Nest route metadata from controller sources and run the
 * release-refusal guards each route declares, built from the shipped V1
 * defaults only: no test profile, flag or environment is injected.
 */

const SRC = join(__dirname, '..');

const REFUSAL_CODES: ReadonlySet<string> = new Set([
  'RELEASE.OPERATION.DISABLED',
  'OPERATION.NOT_PERMITTED',
  'LMS.ASSIGNMENT.LEGACY_PATH_DENIED',
]);

interface CensusRoute {
  file: string;
  controller: Function;
  handler: Function;
  method: string;
  path: string;
}

function controllerFiles(dir: string = SRC, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) controllerFiles(full, out);
    else if (name.endsWith('.controller.ts')) out.push(full);
  }
  return out;
}

function joinPath(base: unknown, sub: unknown): string {
  const parts = [base, sub]
    .map((p) => (Array.isArray(p) ? p[0] : p))
    .filter((p): p is string => typeof p === 'string' && p !== '' && p !== '/');
  return '/' + parts.map((p) => p.replace(/^\/+|\/+$/g, '')).join('/');
}

/** Every route declared in `files` whose `METHOD path` satisfies `keep`. */
function discoverRoutes(
  files: readonly string[],
  keep: (route: CensusRoute) => boolean,
): CensusRoute[] {
  const routes: CensusRoute[] = [];
  for (const file of files) {
    const mod = require(file) as Record<string, unknown>;
    for (const exported of Object.values(mod)) {
      if (typeof exported !== 'function') continue;
      const base = Reflect.getMetadata(PATH_METADATA, exported);
      if (base === undefined) continue;
      const proto = (exported as { prototype: Record<string, unknown> })
        .prototype;
      for (const name of Object.getOwnPropertyNames(proto)) {
        const handler = proto[name];
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const verb = Reflect.getMetadata(METHOD_METADATA, handler) as
          RequestMethod | undefined;
        const sub = Reflect.getMetadata(PATH_METADATA, handler);
        if (verb === undefined || sub === undefined) continue;
        const route: CensusRoute = {
          file: relative(SRC, file),
          controller: exported,
          handler: handler as Function,
          method: RequestMethod[verb],
          path: joinPath(base, sub),
        };
        if (keep(route)) routes.push(route);
      }
    }
  }
  return routes;
}

const routeKey = (route: CensusRoute) => `${route.method} ${route.path}`;

const reflector = new Reflector();
const REFUSERS = new Map<Function, () => CanActivate>([
  [ReleaseAdmissionGuard, () => new ReleaseAdmissionGuard(reflector)],
  [
    DurableProcessAdmissionGuard,
    () => new DurableProcessAdmissionGuard(reflector),
  ],
  [UploadAdmissionGuard, () => new UploadAdmissionGuard()],
  [MultipartUploadAdmissionGuard, () => new MultipartUploadAdmissionGuard()],
  [LegacyFilePathGuard, () => new LegacyFilePathGuard()],
  [FileIssuanceAdmissionGuard, () => new FileIssuanceAdmissionGuard(reflector)],
  [
    FilesUseProfileGuard,
    () => new FilesUseProfileGuard(reflector, FILES_USE_PROFILE_OWNER_FILE_001),
  ],
  [
    ProviderCustodyAdmissionGuard,
    () => new ProviderCustodyAdmissionGuard(reflector),
  ],
  [LmsFilesOffGuard, () => new LmsFilesOffGuard()],
  [
    LmsAssignmentLegacyPathDeniedGuard,
    () => new LmsAssignmentLegacyPathDeniedGuard(),
  ],
]);

function contextFor(route: CensusRoute): ExecutionContext {
  const request = { headers: {}, user: {}, params: {}, query: {} };
  return {
    getHandler: () => route.handler,
    getClass: () => route.controller,
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => ({}),
    }),
  } as never;
}

function refusalCode(
  guard: CanActivate,
  context: ExecutionContext,
): string | null {
  try {
    guard.canActivate(context);
    return null;
  } catch (error) {
    if (!(error instanceof HttpException)) return null;
    const body = error.getResponse() as { code?: unknown };
    return typeof body.code === 'string' && REFUSAL_CODES.has(body.code)
      ? body.code
      : null;
  }
}

/**
 * Every release refusal the V1 defaults apply to `route` at the guard layer.
 * The global `ReleaseAdmissionGuard` is always evaluated (it is an APP_GUARD),
 * then every guard the controller and the handler declare.
 */
function guardRefusals(route: CensusRoute): string[] {
  const context = contextFor(route);
  const guards = [
    ReleaseAdmissionGuard,
    ...((Reflect.getMetadata(GUARDS_METADATA, route.controller) ??
      []) as Function[]),
    ...((Reflect.getMetadata(GUARDS_METADATA, route.handler) ??
      []) as Function[]),
  ];
  const refusals: string[] = [];
  for (const guard of new Set(guards)) {
    const build = REFUSERS.get(guard);
    if (!build) continue;
    const code = refusalCode(build(), context);
    if (code) refusals.push(`${guard.name}:${code}`);
  }
  return refusals;
}

/**
 * PREFLIGHT G4.6 (FIRST_SCHOOL_PORTAL_V1, checklist line 115): public,
 * private, generated and read storage policies are separate, and no signed
 * URL is exposed without an accepted, bounded exposure. OWNER-FILE-001 and
 * OWNER-EXPORT-001 enable no portal upload, download or export in release 1,
 * so under the shipped V1 defaults (no test profile, flag or environment
 * injected):
 *
 * 1. public assets: no storage bucket is public, and the only code that
 *    builds a provider public URL is reached solely through refused routes;
 * 2. private and generated read paths: every storage / files /
 *    issued-documents route, and every route that serves stored bytes or
 *    mints a signed URL there, is refused by a route-layer V1 refusal in
 *    EVERY runtime, before any guard, pipe or provider call;
 * 3. the remaining byte- or URL-serving routes of other modules are refused
 *    in a release-restricted runtime that holds no admitted manifest;
 * 4. the set of runtime sources that mint a signed URL or a public URL is
 *    pinned, so a new minter fails this spec until it is classified here.
 */

function runtimeSources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) runtimeSources(full, out);
    else if (
      name.endsWith('.ts') &&
      !/\.(spec|test|spec-helper)\.ts$/.test(name) &&
      !name.endsWith('.d.ts')
    )
      out.push(full);
  }
  return out;
}

const SOURCES = runtimeSources(SRC);
const callers = (pattern: RegExp) =>
  SOURCES.filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map((file) => relative(SRC, file))
    .sort();

/** Every runtime source that mints a provider signed URL, and its exposure. */
const SIGNED_URL_MINTERS: Record<string, string> = {
  'common/storage-object.ts': 'structural bucket type only (no call)',
  'content/document-download.helper.ts': 'GET /documents/:id/download',
  'content/documents-upload.service.ts': 'POST /documents/upload-file',
  'files/files-storage.service.ts': 'POST /files/upload-url, /files/confirm',
  'files/supabase-file-object-store.adapter.ts': 'files lifecycle reads',
  'files/usage/files-read-storage.adapter.ts': 'GET /files/:id/read',
  'queues/processors/report.processor.ts': 'generated report-card job',
  'storage/storage.controller.ts': 'POST /storage/signed-url',
  'storage/storage.service.ts': 'POST /storage/signed-url',
};

/** Every runtime source that builds a provider PUBLIC url. */
const PUBLIC_URL_PUBLISHERS = [
  'assignments/assignment-file-uploads.service.ts',
  'common/storage-object.ts',
  'content/documents-upload.service.ts',
];

/** The ingress routes that reach a public-URL publisher. */
const PUBLIC_URL_INGRESS = [
  'POST /assignments/:assignmentId/files',
  'POST /assignments/submissions/:submissionId/files',
  'POST /documents/upload-file',
  'POST /storage/upload',
];

/** Private and generated read paths of the storage and files modules. */
const STORAGE_READ_PATHS = [
  'GET /storage/download',
  'POST /storage/signed-url',
  'GET /files/:id',
  'GET /files/:id/content',
  'GET /files/:id/lifecycle',
  'GET /files/:id/read',
  'GET /issued-documents',
  'GET /issued-documents/:id',
  'GET /issued-documents/:id/content',
  'POST /issued-documents',
  'POST /issued-documents/:id/generate',
  'POST /issued-documents/:id/issue',
  'GET /lms/materials/:id/download',
];

/** Byte- or URL-serving routes outside the storage and files modules. */
const OTHER_BYTE_READS = [
  'GET /documents/:id/download',
  'GET /lms/materials/:id/content',
  'GET /grades/transcript-issuances/:id/download',
  'GET /organization/billing/invoices/:id/download',
  'GET /audit-logs/exports/:id/download',
  'GET /exports/:id/content',
  'POST /lms/offline/packs/:id/download',
  'POST /privacy/rights-exports/redeem',
];

const STORAGE_MODULE = /^\/(storage|files|issued-documents)(\/|$)/;
const named = new Set([
  ...PUBLIC_URL_INGRESS,
  ...STORAGE_READ_PATHS,
  ...OTHER_BYTE_READS,
]);
const routes = discoverRoutes(
  controllerFiles(),
  (route) =>
    route.method !== 'DELETE' &&
    (STORAGE_MODULE.test(route.path) || named.has(routeKey(route))),
);
const byKey = new Map<string, CensusRoute>();
for (const route of routes) byKey.set(routeKey(route), route);
const storageModuleRoutes = routes.filter((r) => STORAGE_MODULE.test(r.path));

function restrictedRefusal(route: CensusRoute): string | null {
  const context: ExecutionContext = {
    getHandler: () => route.handler,
    getClass: () => route.controller,
    getType: () => 'http',
    switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
  } as never;
  const saved = { ...process.env };
  process.env.NODE_ENV = 'production';
  delete process.env.VERCEL;
  delete process.env.VERCEL_ENV;
  try {
    new ReleaseAdmissionGuard(new Reflector()).canActivate(context);
    return null;
  } catch (error) {
    if (!(error instanceof HttpException)) return null;
    const code = (error.getResponse() as { code?: unknown }).code;
    return typeof code === 'string' ? code : null;
  } finally {
    process.env = saved;
  }
}

describe('G4.6 storage exposure policy under FIRST_SCHOOL_PORTAL_V1 defaults', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  describe('public assets', () => {
    it('catalogues every storage bucket as private', () => {
      expect(FILE_BUCKET_POLICIES.length).toBeGreaterThan(0);
      for (const bucket of FILE_BUCKET_POLICIES) {
        expect({ bucket: bucket.name, isPublic: bucket.isPublic }).toEqual({
          bucket: bucket.name,
          isPublic: false,
        });
      }
    });

    it('pins every runtime source that builds a provider public URL', () => {
      expect(callers(/\.getPublicUrl\(|putStorageObject\(/)).toEqual(
        PUBLIC_URL_PUBLISHERS,
      );
    });

    it.each(PUBLIC_URL_INGRESS)(
      'public-URL ingress %s is refused in every runtime',
      (name) => {
        const route = byKey.get(name);
        expect(route).toBeDefined();
        expect(guardRefusals(route as CensusRoute)).not.toEqual([]);
      },
    );
  });

  describe('private and generated read paths', () => {
    it('the census reaches every named storage read path', () => {
      for (const name of STORAGE_READ_PATHS) expect(byKey.has(name)).toBe(true);
      expect(storageModuleRoutes.length).toBeGreaterThanOrEqual(
        STORAGE_READ_PATHS.length,
      );
    });

    it.each(
      [
        ...new Set([
          ...storageModuleRoutes.map(routeKey),
          ...STORAGE_READ_PATHS,
        ]),
      ]
        .sort()
        .map((name) => [name] as const),
    )('%s meets a route-layer V1 refusal in every runtime', (name) => {
      const route = byKey.get(name) as CensusRoute;
      expect({ route: name, refusals: guardRefusals(route) }).toEqual({
        route: name,
        refusals: expect.arrayContaining([expect.any(String)]),
      });
    });

    it('the signed-URL service signs only the private reservation bucket, never a caller bucket', async () => {
      const buckets: string[] = [];
      const prisma = {
        file_upload_intents: {
          findFirst: async () => ({ path: 'tenant-1/attachment/2026/o.pdf' }),
        },
        file_records: {
          findFirst: async () => ({
            lifecycle_state: 'USABLE',
            custody_state: 'USABLE',
            deleted_at: null,
          }),
        },
      };
      const supabase = {
        getClient: () => ({
          storage: {
            from: (bucket: string) => {
              buckets.push(bucket);
              return {
                createSignedUrl: async () => ({
                  data: { signedUrl: 'https://provider/sign/x' },
                  error: null,
                }),
              };
            },
          },
        }),
      };
      const moduleRef = await Test.createTestingModule({
        providers: [
          StorageService,
          { provide: PrismaService, useValue: prisma },
          { provide: SupabaseService, useValue: supabase },
        ],
      }).compile();
      await moduleRef.get(StorageService).createSignedUrl(
        {
          tenantId: 'tenant-1',
          scope: { tenantWide: false, organizationIds: ['school-1'] },
        },
        { reservationId: '6f1d2c4e-8a9b-4c3d-9e2f-1a2b3c4d5e6f' },
      );
      expect(buckets).toEqual([STORAGE_PROXY_BUCKET]);
      expect(
        FILE_BUCKET_POLICIES.find((b) => b.name === STORAGE_PROXY_BUCKET),
      ).toMatchObject({ isPublic: false });
    });
  });

  describe('byte- and URL-serving routes of other modules', () => {
    it.each(OTHER_BYTE_READS)(
      '%s is refused in a release runtime with no admitted manifest',
      (name) => {
        const route = byKey.get(name);
        expect(route).toBeDefined();
        expect(restrictedRefusal(route as CensusRoute)).toBe(
          'RELEASE_AUTHORITY_UNAVAILABLE',
        );
      },
    );
  });

  describe('signed-URL minters', () => {
    it('pins every runtime source that mints a signed URL to a classified exposure', () => {
      expect(callers(/createSignedUrl\(/)).toEqual(
        Object.keys(SIGNED_URL_MINTERS).sort(),
      );
    });
  });
});
