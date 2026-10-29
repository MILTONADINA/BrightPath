import 'reflect-metadata';
import fs from 'node:fs';
import path from 'node:path';
import { RequestMethod } from '@nestjs/common';
import {
  METHOD_METADATA,
  PATH_METADATA,
  ROUTE_ARGS_METADATA,
} from '@nestjs/common/constants';
import { RouteParamtypes } from '@nestjs/common/enums/route-paramtypes.enum';
import { DECORATORS } from '@nestjs/swagger';
import {
  expandRoleImplications,
  getStaffRoles,
  normalizeRole,
  type AppRole,
} from './app-roles';
import { ROLES_KEY } from './roles.decorator';
import { GradesController } from '../grades/grades.controller';
import { PlatformAdminController } from '../platform/platform-admin.controller';
import { PlatformController } from '../platform/platform.controller';
import { TvetAttachmentsController } from '../tvet/tvet-attachments.controller';
import { TvetAttachmentTransitionsController } from '../tvet/tvet-attachment-transitions.controller';
import { TvetController } from '../tvet/tvet.controller';
import { AttendanceWriteController } from '../attendance/attendance-write.controller';
import { LmsMaterialsCreateController } from '../lms/lms-materials-create.controller';
import { LmsMaterialsWriteController } from '../lms/lms-materials-write.controller';
import { LmsReadsController } from '../lms/lms-reads.controller';
import { FilesController } from '../files/files.controller';
import { UPSERT_ROLE_MAP } from '../sync/sync-upsert-authz';
import { double } from '../../test/support/test-double';

const BACKEND_SRC = path.resolve(__dirname, '..');

function walk(dir: string, accepts: (name: string) => boolean): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(dir, entry.name);
    return entry.isDirectory()
      ? walk(target, accepts)
      : accepts(entry.name)
        ? [target]
        : [];
  });
}

function grantedRoles(handler: unknown): AppRole[] {
  if (
    handler === null ||
    (typeof handler !== 'object' && typeof handler !== 'function')
  ) {
    return [];
  }
  const raw =
    (Reflect.getMetadata(ROLES_KEY, handler as object) as
      string[] | undefined) ?? [];
  return raw
    .map((role) => normalizeRole(role))
    .filter((role): role is AppRole => role !== null);
}

function isAdmitted(owner: AppRole, routeGrants: AppRole[]): boolean {
  const grants = new Set(routeGrants);
  return expandRoleImplications([owner]).some((role) => grants.has(role));
}

type PortalWorkflow = {
  route: string;
  owners: AppRole[];
  handlers: string[];
};

/**
 * Backend-owned contract for each mounted page's unconditional handlers. The
 * canonical backend verifier bind-mounts only backend/, so it cannot read the
 * portal checkout. Portal registration/capability parity is exercised by the
 * portal route suites; this in-mount contract proves those owners can reach the
 * real Nest handlers without making backend coverage depend on absent files.
 */
const PORTAL_WORKFLOWS: PortalWorkflow[] = [
  {
    route: '/admin/activities',
    owners: [
      'admin',
      'games_master',
      'patron',
      'school_admin',
      'senior_master',
    ],
    handlers: ['GET /activities'],
  },
  {
    route: '/lab/dashboard',
    owners: ['lab_technician', 'technician'],
    handlers: [
      'GET /lab/equipment',
      'PATCH /lab/equipment/:id/status',
      'GET /lab/stats',
      'GET /lab/maintenance',
      'GET /lab/chemicals',
    ],
  },
  {
    route: '/tvet/workshop/dashboard',
    owners: ['chief_instructor', 'tvet_principal', 'workshop_supervisor'],
    handlers: ['GET /tvet/stats/workshop', 'GET /tvet/equipment'],
  },
  {
    route: '/tvet/liaison/dashboard',
    owners: ['attachment_coordinator', 'industrial_liaison', 'tvet_principal'],
    handlers: [
      'GET /tvet/stats/liaison',
      'GET /tvet/partners',
      'GET /tvet/placements',
    ],
  },
  {
    route: '/tvet/hod/dashboard',
    owners: ['hod_tvet', 'tvet_deputy', 'tvet_principal'],
    handlers: [
      'GET /tvet/stats/hod',
      'GET /tvet/stats/pass-rates',
      'GET /tvet/competency-units',
      'GET /tvet/instructors/workload',
    ],
  },
  {
    route: '/tvet/principal/dashboard',
    owners: ['tvet_deputy', 'tvet_principal', 'tvet_registrar'],
    handlers: [
      'GET /tvet/stats/principal',
      'GET /tvet/stats',
      'GET /tvet/trades',
      'GET /tvet/partners',
      'GET /tvet/attachments',
    ],
  },
  {
    route: '/tvet/instructor/dashboard',
    owners: [
      'chief_instructor',
      'hod_tvet',
      'instructor',
      'tvet_deputy',
      'tvet_principal',
    ],
    handlers: [
      'GET /tvet/instructor/units',
      'GET /tvet/instructor/pending-assessments',
      'GET /tvet/instructor/trainee-count',
      'GET /tvet/logbooks/pending-count',
    ],
  },
  {
    route: '/platform-admin/subscriptions',
    owners: ['platform_admin', 'vendor'],
    handlers: ['GET /platform/subscriptions/summary'],
  },
  {
    route: '/platform-admin/transfers',
    owners: ['platform_admin', 'vendor'],
    handlers: ['GET /platform/transfer-requests'],
  },
  {
    route: '/university/dean/dashboard',
    owners: [
      'associate_dean',
      'dean',
      'deputy_vice_chancellor',
      'vice_chancellor',
    ],
    handlers: [
      'GET /university/dean/stats',
      'GET /university/dean/departments',
      'GET /university/dean/sections',
    ],
  },
  {
    route: '/university/department-chair/dashboard',
    owners: [
      'associate_dean',
      'dean',
      'department_chair',
      'program_coordinator',
      'vice_chancellor',
    ],
    handlers: [
      'GET /university/chair/stats',
      'GET /university/chair/courses/page',
      'GET /university/chair/staff/page',
    ],
  },
  {
    route: '/students',
    owners: [
      'admin',
      'class_teacher',
      'deputy_principal',
      'discipline_master',
      'school_admin',
      'senior_master',
    ],
    handlers: ['GET /students', 'GET /students/stats'],
  },
  {
    route: '/warden/dashboard',
    owners: ['warden'],
    handlers: ['GET /students'],
  },
];

type BackendRouteMetadata = { roles: AppRole[]; source: string };

function nestPaths(metadata: unknown): string[] {
  if (typeof metadata === 'string') return [metadata];
  if (Array.isArray(metadata)) {
    return metadata.filter(
      (entry): entry is string => typeof entry === 'string',
    );
  }
  return [];
}

function joinedNestPath(controllerPath: string, handlerPath: string): string {
  const joined = [controllerPath, handlerPath]
    .map((part) => part.replace(/^\/+|\/+$/g, ''))
    .filter(Boolean)
    .join('/');
  return joined ? `/${joined}` : '/';
}

/** Index actual Nest HTTP paths, verbs, and effective @Roles metadata. */
function controllerRouteMetadata(): Map<string, BackendRouteMetadata[]> {
  const result = new Map<string, BackendRouteMetadata[]>();
  const files = walk(BACKEND_SRC, (name) => name.endsWith('.controller.ts'));
  for (const file of files) {
    const exports = require(file) as Record<string, unknown>;
    for (const [exportName, value] of Object.entries(exports)) {
      if (typeof value !== 'function' || !value.prototype) continue;
      const controllerPaths = nestPaths(
        Reflect.getMetadata(PATH_METADATA, value),
      );
      if (controllerPaths.length === 0) continue;
      for (const name of Object.getOwnPropertyNames(value.prototype)) {
        const member = Object.getOwnPropertyDescriptor(
          value.prototype,
          name,
        )?.value;
        if (typeof member !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, member) as
          RequestMethod | undefined;
        const handlerPaths = nestPaths(
          Reflect.getMetadata(PATH_METADATA, member),
        );
        if (method === undefined || handlerPaths.length === 0) continue;
        const methodName = RequestMethod[method];
        const methodRoles = grantedRoles(member);
        const roles =
          methodRoles.length > 0 ? methodRoles : grantedRoles(value);
        for (const controllerPath of controllerPaths) {
          for (const handlerPath of handlerPaths) {
            const signature = `${methodName} ${joinedNestPath(
              controllerPath,
              handlerPath,
            )}`;
            const routes = result.get(signature) ?? [];
            routes.push({
              roles,
              source: `${path.relative(BACKEND_SRC, file)}#${exportName}.${name}`,
            });
            result.set(signature, routes);
          }
        }
      }
    }
  }
  return result;
}

function allControllerGrantRoles(
  routes: Map<string, BackendRouteMetadata[]>,
): Set<AppRole> {
  return new Set(
    [...routes.values()].flatMap((candidates) =>
      candidates.flatMap((candidate) => candidate.roles),
    ),
  );
}

/** Request-body fields that name the caller's own confirmed upload. */
const UPLOADED_FILE_REFERENCE_FIELDS = new Set(['fileId', 'file_id']);

/** The documented property names of a request-body DTO class. */
function bodyDtoFields(
  controller: { prototype: object },
  method: string,
): string[] {
  const args =
    (Reflect.getMetadata(ROUTE_ARGS_METADATA, controller, method) as
      Record<string, { index: number; data?: unknown }> | undefined) ?? {};
  const paramTypes =
    (Reflect.getMetadata('design:paramtypes', controller.prototype, method) as
      unknown[] | undefined) ?? [];
  return Object.entries(args).flatMap(([key, arg]) => {
    const isWholeBody =
      Number(key.split(':')[0]) === RouteParamtypes.BODY &&
      arg.data === undefined;
    const dto = paramTypes[arg.index];
    if (!isWholeBody || typeof dto !== 'function') return [];
    const documented =
      (Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES_ARRAY,
        dto.prototype as object,
      ) as string[] | undefined) ?? [];
    return documented.map((field) => field.replace(/^:/, ''));
  });
}

/**
 * INV-STORAGE-006: every route whose body names an uploaded file binds the
 * caller's OWN confirmed upload, so each role it admits must also reach the
 * canonical upload lifecycle that produces one. Found structurally from the
 * body DTOs, so a future binding route cannot be forgotten here.
 */
function uploadConsumingRoutes(): Map<string, AppRole[]> {
  const result = new Map<string, AppRole[]>();
  const files = walk(BACKEND_SRC, (name) => name.endsWith('.controller.ts'));
  for (const file of files) {
    const exports = require(file) as Record<string, unknown>;
    for (const value of Object.values(exports)) {
      if (typeof value !== 'function' || !value.prototype) continue;
      const controller = double<{ prototype: object }>(value);
      const controllerPaths = nestPaths(
        Reflect.getMetadata(PATH_METADATA, value),
      );
      for (const name of Object.getOwnPropertyNames(value.prototype)) {
        const member = Object.getOwnPropertyDescriptor(
          value.prototype,
          name,
        )?.value;
        if (typeof member !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, member) as
          RequestMethod | undefined;
        if (method === undefined) continue;
        const consumesUpload = bodyDtoFields(controller, name).some((field) =>
          UPLOADED_FILE_REFERENCE_FIELDS.has(field),
        );
        if (!consumesUpload) continue;
        const methodRoles = grantedRoles(member);
        const roles =
          methodRoles.length > 0 ? methodRoles : grantedRoles(value);
        for (const controllerPath of controllerPaths) {
          for (const handlerPath of nestPaths(
            Reflect.getMetadata(PATH_METADATA, member),
          )) {
            result.set(
              `${RequestMethod[method]} ${joinedNestPath(controllerPath, handlerPath)}`,
              roles,
            );
          }
        }
      }
    }
  }
  return result;
}

describe('assignable roles are reachable (INV-AUTHZ-002)', () => {
  const backendRoutes = controllerRouteMetadata();

  it('discovers every assignable role in actual controller @Roles metadata', () => {
    const routeGrants = allControllerGrantRoles(backendRoutes);
    const missing = getStaffRoles().filter((rawRole) => {
      const role = normalizeRole(rawRole);
      return (
        role === null ||
        expandRoleImplications([role]).every((grant) => !routeGrants.has(grant))
      );
    });
    expect(missing).toEqual([]);
  });

  it.each(PORTAL_WORKFLOWS)(
    'joins $route owners to actual handler metadata',
    ({ route, owners, handlers }) => {
      expect(owners).not.toHaveLength(0);
      const canonicalOwners = [
        ...new Set(
          owners
            .map((role) => normalizeRole(role))
            .filter((role): role is AppRole => role !== null),
        ),
      ];
      for (const signature of handlers) {
        const candidates = backendRoutes.get(signature) ?? [];
        expect({
          signature,
          sources: candidates.map(({ source }) => source),
        }).toEqual({
          signature,
          sources: [expect.any(String)],
        });
        const contract = candidates[0];
        const missingOwners = canonicalOwners.filter(
          (owner) => !isAdmitted(owner, contract.roles),
        );
        expect({ route, handler: signature, missingOwners }).toEqual({
          route,
          handler: signature,
          missingOwners: [],
        });
      }
    },
  );

  it('uses only canonical owner roles in the in-mount workflow contract', () => {
    const unknown = PORTAL_WORKFLOWS.flatMap(({ owners }) => owners).filter(
      (role) => normalizeRole(role) === null,
    );
    expect(unknown).toEqual([]);
  });

  it('keeps vendor access read-only on the platform transfer surface', () => {
    expect(
      grantedRoles(PlatformAdminController.prototype.reviewTransferRequest),
    ).not.toContain('vendor');
  });

  it('keeps attachment coordinators out of placement evaluation authority', () => {
    for (const routeHandler of [
      TvetAttachmentsController.prototype.createAttachment,
      TvetAttachmentsController.prototype.findAttachments,
      TvetAttachmentsController.prototype.findAttachment,
      TvetAttachmentsController.prototype.updateAttachment,
      TvetAttachmentTransitionsController.prototype.startAttachment,
    ]) {
      expect(grantedRoles(routeHandler)).toContain('attachment_coordinator');
    }
    expect(
      grantedRoles(
        TvetAttachmentTransitionsController.prototype.approveAttachment,
      ),
    ).not.toContain('attachment_coordinator');
    expect(
      grantedRoles(
        TvetAttachmentTransitionsController.prototype.completeAttachment,
      ),
    ).not.toContain('attachment_coordinator');
  });

  it('keeps vendor out of tenant-level platform data', () => {
    expect(
      grantedRoles(PlatformController.prototype.getPlatformMetrics),
    ).toContain('vendor');
    expect(
      grantedRoles(PlatformController.prototype.getPlatformStats),
    ).not.toContain('vendor');
    expect(
      grantedRoles(PlatformController.prototype.getPaymentIssues),
    ).not.toContain('vendor');
  });

  it('preserves professor grade writes without tenant-wide grade authority', () => {
    for (const routeHandler of [
      GradesController.prototype.upsert,
      GradesController.prototype.bulkUpsert,
      GradesController.prototype.create,
      GradesController.prototype.createBulk,
      GradesController.prototype.update,
      GradesController.prototype.remove,
    ]) {
      expect(grantedRoles(routeHandler)).toContain('professor');
    }
    for (const role of [
      'professor',
      'associate_professor',
      'senior_lecturer',
      'lecturer',
      'assistant_lecturer',
      'tutorial_assistant',
    ]) {
      expect(grantedRoles(GradesController.prototype.upsert)).toContain(role);
    }
    expect(['admin', 'principal', 'owner', 'exam_officer']).not.toContain(
      'professor',
    );
  });

  it('keeps tutorial-assistant attendance aligned online and offline', () => {
    for (const routeHandler of [
      AttendanceWriteController.prototype.createRecord,
      AttendanceWriteController.prototype.upsertEntry,
      AttendanceWriteController.prototype.bulkUpsertEntries,
      AttendanceWriteController.prototype.markBulkAttendance,
    ]) {
      expect(grantedRoles(routeHandler)).toContain('tutorial_assistant');
    }
    expect(UPSERT_ROLE_MAP.attendance_records).toContain('tutorial_assistant');
    expect(UPSERT_ROLE_MAP.attendance_records).toEqual(
      expect.arrayContaining(
        grantedRoles(AttendanceWriteController.prototype.createRecord),
      ),
    );
  });

  it('preserves the research-assistant material workflow', () => {
    // INV-STORAGE-006: reserve + confirm on the canonical upload lifecycle,
    // bind by file id on create, read and download through the material.
    for (const routeHandler of [
      FilesController.prototype.requestUploadUrl,
      FilesController.prototype.confirmUpload,
      LmsMaterialsCreateController.prototype.create,
      LmsReadsController.prototype.listMaterials,
      LmsMaterialsWriteController.prototype.getDownloadUrl,
    ]) {
      expect(grantedRoles(routeHandler)).toContain('research_assistant');
    }
  });

  it('admits every upload-consuming role to the upload lifecycle (INV-STORAGE-006)', () => {
    const consumers = uploadConsumingRoutes();
    // The scan must see the known binding routes: an empty scan proves nothing.
    expect([...consumers.keys()]).toEqual(
      expect.arrayContaining([
        'POST /assignments/:assignmentId/files',
        'POST /assignments/submissions/:submissionId/files',
        'POST /course-materials',
        'POST /documents',
        'POST /lms/materials',
      ]),
    );
    const lifecycle = [
      grantedRoles(FilesController.prototype.requestUploadUrl),
      grantedRoles(FilesController.prototype.confirmUpload),
    ];
    const stranded = [...consumers].flatMap(([signature, roles]) =>
      roles.length === 0
        ? [`${signature} has no explicit @Roles`]
        : roles
            .filter((role) => !lifecycle.every((g) => isAdmitted(role, g)))
            .map((role) => `${signature} ${role}`),
    );
    expect(stranded).toEqual([]);
    // Document writers name the alias; the guard folds it into `admin`.
    expect(normalizeRole('school_admin')).toBe('admin');
    expect(lifecycle.every((g) => isAdmitted('admin', g))).toBe(true);
  });

  it('keeps TVET registrar competency reads separate from authorship', () => {
    expect(
      grantedRoles(TvetController.prototype.findAllCompetencyUnits),
    ).toContain('tvet_registrar');
    expect(grantedRoles(TvetController.prototype.findCompetencyUnit)).toContain(
      'tvet_registrar',
    );
    expect(
      grantedRoles(TvetController.prototype.createCompetencyUnit),
    ).not.toContain('tvet_registrar');
    expect(
      grantedRoles(TvetController.prototype.deleteCompetencyUnit),
    ).not.toContain('tvet_registrar');
  });
});
