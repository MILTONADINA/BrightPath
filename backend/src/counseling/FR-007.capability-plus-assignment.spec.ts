// INV-VERIFY-024-CLASS: Enumerates every counseling controller and asserts none names COUNSELING_ROLES or a role label.
import { grantWorld } from '../auth/role-grants/named-grant-route.spec-helper';
import { readdirSync, readFileSync } from 'node:fs';
import {
  ExecutionContext,
  ForbiddenException,
  HttpException,
} from '@nestjs/common';
import { GUARDS_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { AuditService } from '../audit/audit.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import { RolesGuard } from '../auth/roles.guard';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';
import { COUNSELING_CAPABILITIES } from '../common/capabilities/counseling.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  COUNSELING_CAPABILITY_KEY,
  CounselingCapabilityGuard,
} from './counseling-capability.guard';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import { CounselingLegacyAccessService } from './counseling-legacy-access.service';
import { CounselingModule } from './counseling.module';

/**
 * FR-007: every counseling operation is authorized by an explicit capability
 * plus a current case assignment or purpose, never by a role label such as
 * COUNSELOR, PRINCIPAL, SENIOR_MASTER or ADMIN.
 *
 * Two enforcement shapes exist. The legacy routes (sessions, welfare records,
 * statistics) declare one capability per handler through
 * CounselingCapabilityGuard. The case-scoped routes run RolesGuard with
 * @SkipRoles() on every handler (authentication only, no role list) and check
 * the capability plus assignment in the service via requireCaseAccess.
 */
const TENANT = '10000000-0000-4000-8000-000000007001';
const SCHOOL = '20000000-0000-4000-8000-000000007001';
const CASE_ID = '60000000-0000-4000-8000-000000007001';
const ACTOR = '30000000-0000-4000-8000-000000007001';
const SESSION_ID = '80000000-0000-4000-8000-000000007001';

type Ctor = new (...args: never[]) => unknown;

const controllers = Reflect.getMetadata(
  'controllers',
  CounselingModule,
) as Ctor[];

function routedHandlers(controller: Ctor): [string, object][] {
  const proto = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(proto)
    .filter((name) => name !== 'constructor')
    .map((name) => [name, proto[name]] as [string, unknown])
    .filter(
      (entry): entry is [string, object] =>
        typeof entry[1] === 'function' &&
        Reflect.getMetadata(PATH_METADATA, entry[1]) !== undefined,
    );
}

const classGuards = (controller: Ctor): unknown[] =>
  (Reflect.getMetadata(GUARDS_METADATA, controller) ?? []) as unknown[];

const ROLE_LABEL =
  /COUNSELING_ROLES|@Roles\(|UserRole\.|['"](COUNSELOR|PRINCIPAL|SENIOR_MASTER|ADMIN|SUPER_ADMIN)['"]/;

describe('FR-007: capability plus assignment, never a role label', () => {
  it('the module registers counseling controllers to check', () => {
    expect(controllers.length).toBeGreaterThanOrEqual(14);
  });

  it('no counseling controller or handler carries role-list metadata', () => {
    expect(Array.from(controllers).length).toBeGreaterThan(0);
    for (const controller of controllers) {
      expect(Reflect.getMetadata(ROLES_KEY, controller)).toBeUndefined();
      for (const [name, handler] of routedHandlers(controller)) {
        expect({
          controller: controller.name,
          name,
          roles: Reflect.getMetadata(ROLES_KEY, handler),
        }).toEqual({ controller: controller.name, name, roles: undefined });
      }
    }
  });

  it('no counseling controller source names COUNSELING_ROLES or a role label', () => {
    const files = readdirSync(__dirname).filter((file) =>
      file.endsWith('.controller.ts'),
    );
    expect(files.length).toBeGreaterThanOrEqual(14);
    for (const file of files) {
      const source = readFileSync(`${__dirname}/${file}`, 'utf8')
        // Comments may name the retired role list; code may not.
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/\/\/.*$/gm, '');
      expect({ file, roleLabel: ROLE_LABEL.test(source) }).toEqual({
        file,
        roleLabel: false,
      });
    }
  });

  it('every handler behind CounselingCapabilityGuard declares one capability from the closed vocabulary', () => {
    const vocabulary = new Set<string>(COUNSELING_CAPABILITIES);
    const gated = controllers.filter((controller) =>
      classGuards(controller).includes(CounselingCapabilityGuard),
    );
    expect(gated.length).toBeGreaterThanOrEqual(4);
    for (const controller of gated) {
      expect(classGuards(controller)).not.toContain(RolesGuard);
      for (const [name, handler] of routedHandlers(controller)) {
        const declared = Reflect.getMetadata(
          COUNSELING_CAPABILITY_KEY,
          handler,
        ) as string | undefined;
        expect({ controller: controller.name, name, declared }).toEqual({
          controller: controller.name,
          name,
          declared: expect.stringMatching(/^counseling\./),
        });
        expect(vocabulary.has(declared as string)).toBe(true);
      }
    }
  });

  it('every handler behind RolesGuard skips the role list, so RolesGuard authenticates only', () => {
    const rolesGated = controllers.filter((controller) =>
      classGuards(controller).includes(RolesGuard),
    );
    expect(Array.from(rolesGated).length).toBeGreaterThan(0);
    for (const controller of rolesGated) {
      expect(
        Reflect.getMetadata(SKIP_ROLES_KEY, controller) ?? false,
      ).toBeFalsy();
      for (const [name, handler] of routedHandlers(controller)) {
        expect({
          controller: controller.name,
          name,
          skip: Reflect.getMetadata(SKIP_ROLES_KEY, handler),
        }).toEqual({ controller: controller.name, name, skip: true });
      }
    }
  });

  it('every named capability handle is in the closed counseling vocabulary', () => {
    const vocabulary = new Set<string>(COUNSELING_CAPABILITIES);
    expect(Object.values(COUNSELING_CAPABILITY).length).toBeGreaterThan(0);
    for (const id of Object.values(COUNSELING_CAPABILITY)) {
      expect(vocabulary.has(id)).toBe(true);
    }
    for (const id of COUNSELING_CAPABILITIES) {
      expect(id).toMatch(/^counseling\.[a-z]+\.[a-z]+$/);
    }
  });

  it('the production capability source grants nothing without a stored named grant', async () => {
    const source = new CounselingCapabilityService(
      grantWorld().db as PrismaService,
    );
    expect(Array.from(COUNSELING_CAPABILITIES).length).toBeGreaterThan(0);
    for (const id of COUNSELING_CAPABILITIES) {
      await expect(source.has(TENANT, SCHOOL, ACTOR, id)).resolves.toBe(false);
      await expect(
        source.organizationsWith(TENANT, ACTOR, id),
      ).resolves.toEqual([]);
    }
  });

  describe('CounselingCapabilityGuard', () => {
    const request = () => ({
      user: { sub: ACTOR, tenant_id: TENANT },
    });
    const contextFor = (req: unknown) =>
      ({
        getHandler: () => undefined,
        getClass: () => undefined,
        switchToHttp: () => ({ getRequest: () => req }),
      }) as unknown as ExecutionContext;
    const guardFor = (declared: string | undefined, schools: string[]) => {
      const reflector = { getAllAndOverride: jest.fn(() => declared) };
      const capability = {
        organizationsWith: jest.fn().mockResolvedValue(schools),
      };
      return {
        guard: new CounselingCapabilityGuard(
          reflector as unknown as Reflector,
          capability as unknown as CounselingCapabilityService,
        ),
        capability,
      };
    };

    it('refuses a handler that declares no capability, without asking the grant source', async () => {
      const { guard, capability } = guardFor(undefined, [SCHOOL]);
      await expect(guard.canActivate(contextFor(request()))).rejects.toThrow(
        ForbiddenException,
      );
      expect(capability.organizationsWith).not.toHaveBeenCalled();
    });

    it('refuses when the capability is held in no school', async () => {
      const { guard } = guardFor('counseling.session.read', []);
      await expect(guard.canActivate(contextFor(request()))).rejects.toThrow(
        ForbiddenException,
      );
    });

    it('scopes the request to exactly the schools holding the grant', async () => {
      const { guard, capability } = guardFor('counseling.session.read', [
        SCHOOL,
      ]);
      const req = request() as Record<string, unknown>;
      await expect(guard.canActivate(contextFor(req))).resolves.toBe(true);
      expect(capability.organizationsWith).toHaveBeenCalledWith(
        TENANT,
        ACTOR,
        'counseling.session.read',
      );
      expect(req.organizationScope).toEqual({
        tenantWide: false,
        organizationIds: [SCHOOL],
      });
    });
  });

  describe('capability without assignment is denied', () => {
    function caseDb(assigned: boolean) {
      return {
        counseling_cases: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: CASE_ID, organization_id: SCHOOL }),
        },
        counseling_case_assignments: {
          findFirst: jest
            .fn()
            .mockResolvedValue(assigned ? { id: 'assignment' } : null),
        },
      };
    }
    const deps = (granted: boolean) => ({
      capability: {
        has: jest.fn().mockResolvedValue(granted),
      } as unknown as CounselingCapabilityService,
      audit: { log: jest.fn() } as unknown as AuditService,
    });
    const call = {
      tenantId: TENANT,
      actorId: ACTOR,
      caseId: CASE_ID,
      capability: COUNSELING_CAPABILITY.CASE_READ,
      operation: 'counseling.case.read',
    };

    it('case routes: the capability alone, with no current assignment, is the existence-hiding 404', async () => {
      let thrown: unknown;
      try {
        await requireCaseAccess(caseDb(false) as never, deps(true), call);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(HttpException);
      expect((thrown as HttpException).getStatus()).toBe(404);
      expect((thrown as HttpException).getResponse()).toMatchObject({
        code: ErrorCode.COUNSELING_CASE_NOT_FOUND,
      });
    });

    it('case routes: an assignment without the capability is the same 404 and the assignment is not read', async () => {
      const db = caseDb(true);
      await expect(
        requireCaseAccess(db as never, deps(false), call),
      ).rejects.toBeInstanceOf(HttpException);
      expect(db.counseling_case_assignments.findFirst).not.toHaveBeenCalled();
    });

    it('case routes: capability plus a current assignment in the case school is admitted', async () => {
      const db = caseDb(true);
      await expect(
        requireCaseAccess(db as never, deps(true), call),
      ).resolves.toEqual({ id: CASE_ID, organization_id: SCHOOL });
      expect(db.counseling_case_assignments.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: TENANT,
            organization_id: SCHOOL,
            case_id: CASE_ID,
            professional_principal_id: ACTOR,
            effective_to: null,
          }),
        }),
      );
    });

    it('legacy session routes: the capability scope alone, for a session not assigned to the caller, is refused', async () => {
      const prisma = {
        staff: { findFirst: jest.fn().mockResolvedValue({ id: 'staff-1' }) },
        counseling_sessions: { findFirst: jest.fn().mockResolvedValue(null) },
      };
      const audit = { log: jest.fn() };
      const access = new CounselingLegacyAccessService(
        prisma as unknown as PrismaService,
        audit as unknown as AuditService,
      );
      await expect(
        access.requireOwnSession(
          TENANT,
          { tenantWide: false, organizationIds: [SCHOOL] },
          ACTOR,
          SESSION_ID,
        ),
      ).rejects.toBeInstanceOf(HttpException);
      expect(prisma.counseling_sessions.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: SESSION_ID,
            counselor_id: 'staff-1',
          }),
        }),
      );
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({
          changes: expect.objectContaining({ scope: 'session_denied' }),
        }),
      );
    });
  });
});
