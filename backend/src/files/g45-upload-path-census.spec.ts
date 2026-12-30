// INV-VERIFY-024-CLASS: Enumerates every backend controller to discover upload-lifecycle routes and asserts each is refused in the release profile.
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
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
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
import { FileIssuanceAdmissionGuard } from './file-issuance-admission.guard';
import { FilesUseProfileGuard } from './usage/files-use-profile.guard';
import { FileScanResultService } from './lifecycle/file-scan-result.service';

/**
 * PREFLIGHT G4.5 (FIRST_SCHOOL_PORTAL_V1): OWNER-FILE-001 enables no upload,
 * and API_DESIGN_SPEC section 3 / INV-STORAGE-003 require that no client can
 * reserve, transfer, confirm, scan, promote or attach a file except through an
 * admitted lifecycle. This census scans EVERY backend controller source, keeps
 * each one that binds a multipart file or names an upload / storage / file /
 * scan-result / purge route, reflects its real routes and proves that each
 * such route meets at least one release refusal in the V1 profile (the
 * shipped compiled defaults, no test profile). A new upload route without a
 * refusal fails this test.
 */

const SRC = join(__dirname, '..');
const UPLOAD_SOURCE =
  /UploadedFiles?\(|FileInterceptor|FilesInterceptor|FileFieldsInterceptor|AnyFilesInterceptor|['"/](upload|signed-url|scan-result|file-purge)|@Controller\(\s*['"](files|storage|internal\/files)/;
const UPLOAD_PATH =
  /upload|signed-url|scan-result|file-purge|(^|\/)(files|storage)(\/|$)/i;
const REFUSAL_CODES = new Set([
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

function controllerFiles(dir: string, out: string[] = []): string[] {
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

function bindsUploadedFile(controller: Function, name: string): boolean {
  const args = (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, name) ??
    {}) as Record<string, unknown>;
  return Object.keys(args).some((key) => {
    const type = Number(key.split(':')[0]);
    return type === RouteParamtypes.FILE || type === RouteParamtypes.FILES;
  });
}

function discoverUploadRoutes(files: readonly string[]): CensusRoute[] {
  const routes: CensusRoute[] = [];
  for (const file of files) {
    const mod = require(file) as Record<string, unknown>;
    for (const exported of Object.values(mod)) {
      if (typeof exported !== 'function') continue;
      const base = Reflect.getMetadata(PATH_METADATA, exported);
      if (base === undefined) continue;
      const proto = (exported as { prototype: Record<string, unknown> })
        .prototype;
      for (const key of Object.getOwnPropertyNames(proto)) {
        const handler = proto[key];
        if (key === 'constructor' || typeof handler !== 'function') continue;
        const verb = Reflect.getMetadata(METHOD_METADATA, handler) as
          RequestMethod | undefined;
        const sub = Reflect.getMetadata(PATH_METADATA, handler);
        if (verb === undefined || sub === undefined) continue;
        const path = joinPath(base, sub);
        if (!bindsUploadedFile(exported, key) && !UPLOAD_PATH.test(path))
          continue;
        routes.push({
          file: relative(SRC, file),
          controller: exported,
          handler: handler as Function,
          method: RequestMethod[verb],
          path,
        });
      }
    }
  }
  return routes;
}

/** Release-refusal guards, built with the shipped V1 defaults only. */
const reflector = new Reflector();
const REFUSERS = new Map<Function, () => CanActivate>([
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
  const request = {
    headers: { 'content-type': 'multipart/form-data; boundary=x' },
    user: {},
  };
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

/** Every refusal the V1 profile applies to this route at the guard layer. */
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
  for (const guard of guards) {
    const build =
      guard === ReleaseAdmissionGuard
        ? () => new ReleaseAdmissionGuard(reflector)
        : REFUSERS.get(guard);
    if (!build) continue;
    const code = refusalCode(build(), context);
    if (code) refusals.push(`${guard.name}:${code}`);
  }
  return refusals;
}

/** Machine routes whose refusal is the first statement of the service. */
const SERVICE_REFUSALS: Record<string, () => Promise<string | null>> = {
  'POST /internal/files/:id/scan-result': async () => {
    const touched: string[] = [];
    const prisma = new Proxy(
      {},
      { get: (_t, key) => (touched.push(String(key)), undefined) },
    );
    const service = new FileScanResultService(prisma as never);
    try {
      await service.record('00000000-0000-4000-8000-000000000001', {} as never);
      return null;
    } catch (error) {
      const code =
        error instanceof HttpException
          ? ((error.getResponse() as { code?: string }).code ?? null)
          : null;
      return touched.length === 0 && code && REFUSAL_CODES.has(code)
        ? `service:${code}`
        : null;
    }
  },
};

const sources = controllerFiles(SRC).filter((file) =>
  UPLOAD_SOURCE.test(readFileSync(file, 'utf8')),
);
const routes = discoverUploadRoutes(sources);
const key = (route: CensusRoute) => `${route.method} ${route.path}`;

describe('G4.5 every upload-lifecycle route is refused in FIRST_SCHOOL_PORTAL_V1', () => {
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest
      .spyOn(Logger.prototype, 'warn')
      .mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('the census reaches every known upload ingress, lifecycle and job route', () => {
    const keys = new Set(routes.map(key));
    for (const expected of [
      'POST /storage/upload',
      'POST /storage/signed-url',
      'POST /documents/upload-file',
      'POST /documents',
      'POST /files/upload-url',
      'POST /files/confirm',
      'POST /files/reservations',
      'POST /files/reservations/:id/confirm',
      'POST /files/reservations/:ref/reacquire',
      'POST /files/:id/promote',
      'POST /files/:id/scan',
      'POST /files/:id/attach',
      'POST /files/:id/attachments',
      'POST /files/:id/reject',
      'GET /files/:id/content',
      'POST /internal/files/:id/scan-result',
      'POST /internal/files/cleanup',
      'GET /internal/cron/file-purge',
      'POST /lms/materials/upload',
      'POST /course-materials',
      'POST /assignments/:assignmentId/files',
      'POST /assignments/submissions/:submissionId/files',
    ]) {
      expect(keys).toContain(expected);
    }
  });

  it.each(routes.map((route) => [key(route), route] as const))(
    '%s meets a V1 release refusal before any domain effect',
    async (name, route) => {
      const refusals = guardRefusals(route);
      if (refusals.length === 0 && SERVICE_REFUSALS[name]) {
        const refused = await SERVICE_REFUSALS[name]();
        if (refused) refusals.push(refused);
      }
      expect({ route: name, file: route.file, refusals }).toEqual(
        expect.objectContaining({
          refusals: expect.arrayContaining([expect.any(String)]),
        }),
      );
    },
  );
});
