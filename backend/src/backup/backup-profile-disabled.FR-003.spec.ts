import 'reflect-metadata';
import {
  type ExecutionContext,
  type INestApplication,
  HttpStatus,
} from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { BackupController } from './backup.controller';
import { BackupService } from './backup.service';
import {
  BACKUP_OPERATION_KEY,
  BackupProfileGuard,
  ENABLED_BACKUP_OPERATIONS,
  type BackupOperationId,
} from './backup-profile.guard';

/**
 * Feature 81 FR-003 / O-81-1 (DECIDED): the tenant-facing /backup/* routes do
 * not enter FIRST_SCHOOL_PORTAL_V1. Every caller, a school administrator
 * included, gets the registered disabled-operation response (O-53-4: 404
 * RELEASE.OPERATION.DISABLED) before any role check or domain read.
 */

const OPERATIONS: Array<[keyof BackupController, BackupOperationId]> = [
  ['getStatus', 'backup.status'],
  ['exportData', 'backup.export'],
  ['restoreData', 'backup.restore'],
];

function contextFor(handler: (...args: never[]) => unknown): ExecutionContext {
  return {
    getHandler: () => handler,
    getClass: () => BackupController,
  } as unknown as ExecutionContext;
}

function expectDisabled(fn: () => unknown): void {
  let thrown: unknown;
  try {
    fn();
  } catch (error) {
    thrown = error;
  }
  expect(thrown).toBeInstanceOf(DomainException);
  const domain = thrown as DomainException;
  expect(domain.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  expect(domain.getStatus()).toBe(HttpStatus.NOT_FOUND);
}

/** Test-only admission: a later profile listing exactly these operations. */
class AdmittingBackupProfileGuard extends BackupProfileGuard {
  protected readonly admitted: ReadonlySet<string>;
  constructor(reflector: Reflector, admitted: BackupOperationId[]) {
    super(reflector);
    this.admitted = new Set(admitted);
  }
}

describe('FR-003 O-81-1 backup routes are disabled in FIRST_SCHOOL_PORTAL_V1', () => {
  const reflector = new Reflector();

  describe('(a) the guard answers RELEASE.OPERATION.DISABLED (404)', () => {
    it('admits no backup operation in the release profile', () => {
      expect(ENABLED_BACKUP_OPERATIONS.size).toBe(0);
    });

    it.each(OPERATIONS)('%s (%s) is denied', (handler) => {
      const guard = new BackupProfileGuard(reflector);
      const method = BackupController.prototype[handler] as (
        ...args: never[]
      ) => unknown;
      expectDisabled(() => guard.canActivate(contextFor(method)));
    });

    it('fails closed on an undeclared handler', () => {
      const guard = new BackupProfileGuard(reflector);
      const undeclared = function undeclaredHandler() {
        return undefined;
      };
      const ctx = {
        getHandler: () => undeclared,
        getClass: () => class UndeclaredController {},
      } as unknown as ExecutionContext;
      expectDisabled(() => guard.canActivate(ctx));
    });
  });

  describe('(b) controller metadata', () => {
    it.each(OPERATIONS)('%s declares operation id %s', (handler, id) => {
      const method = BackupController.prototype[handler] as object;
      expect(Reflect.getMetadata(BACKUP_OPERATION_KEY, method)).toBe(id);
    });

    it('every route handler declares an operation id', () => {
      const proto = BackupController.prototype as unknown as Record<
        string,
        unknown
      >;
      const handlers = Object.getOwnPropertyNames(proto).filter(
        (name) =>
          name !== 'constructor' &&
          typeof proto[name] === 'function' &&
          Reflect.getMetadata('path', proto[name] as object) !== undefined,
      );
      expect(handlers.sort()).toEqual(OPERATIONS.map(([h]) => h).sort());
      for (const name of handlers) {
        expect(
          Reflect.getMetadata(BACKUP_OPERATION_KEY, proto[name] as object),
        ).toEqual(expect.any(String));
      }
    });

    it('runs BackupProfileGuard after authentication and ahead of RolesGuard', () => {
      const guards = Reflect.getMetadata(
        GUARDS_METADATA,
        BackupController,
      ) as unknown[];
      const profile = guards.indexOf(BackupProfileGuard);
      expect(guards.indexOf(SupabaseGuard)).toBe(0);
      expect(profile).toBeGreaterThan(-1);
      expect(profile).toBeLessThan(guards.indexOf(RolesGuard));
    });
  });

  describe('through the HTTP pipeline', () => {
    let app: INestApplication;
    const service = {
      getStatus: jest.fn().mockResolvedValue({ lastBackupAt: null }),
      exportData: jest.fn().mockResolvedValue({ exportedAt: 'x' }),
      restoreData: jest.fn().mockResolvedValue({ restored: {} }),
    };
    const rolesCanActivate = jest.fn(() => true);
    const authenticate = {
      canActivate: (ctx: ExecutionContext) => {
        const req = ctx.switchToHttp().getRequest<Record<string, unknown>>();
        req.user = { sub: 'admin-1', tenant_id: 'tenant-1' };
        req.organizationScope = { tenantWide: true, organizationIds: [] };
        return true;
      },
    };

    async function boot(profileGuard?: BackupProfileGuard): Promise<void> {
      let builder = Test.createTestingModule({
        controllers: [BackupController],
        providers: [{ provide: BackupService, useValue: service }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue(authenticate)
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: rolesCanActivate });
      if (profileGuard) {
        builder = builder
          .overrideGuard(BackupProfileGuard)
          .useValue(profileGuard);
      }
      const moduleRef = await builder.compile();
      app = moduleRef.createNestApplication();
      await app.init();
    }

    beforeEach(() => jest.clearAllMocks());
    afterEach(async () => {
      await app?.close();
    });

    it('(c) a school administrator gets 404 RELEASE.OPERATION.DISABLED and no service or role check runs', async () => {
      await boot();
      const server = app.getHttpServer();
      const responses = [
        await request(server).get('/backup/status'),
        await request(server).post('/backup/export'),
        await request(server)
          .post('/backup/restore')
          .set('Idempotency-Key', 'k-1')
          .send({ confirmation: 'RESTORE_TENANT_DATA' }),
      ];
      for (const res of responses) {
        expect(res.status).toBe(404);
        expect(JSON.stringify(res.body)).toContain(
          ErrorCode.RELEASE_OPERATION_DISABLED,
        );
      }
      expect(service.getStatus).not.toHaveBeenCalled();
      expect(service.exportData).not.toHaveBeenCalled();
      expect(service.restoreData).not.toHaveBeenCalled();
      expect(rolesCanActivate).not.toHaveBeenCalled();
    });

    it('(d) a test-only non-empty admitted set lets the admitted route through', async () => {
      await boot(
        new AdmittingBackupProfileGuard(new Reflector(), ['backup.status']),
      );
      const server = app.getHttpServer();

      const status = await request(server).get('/backup/status');
      expect(status.status).toBe(200);
      expect(service.getStatus).toHaveBeenCalledWith('tenant-1');
      expect(rolesCanActivate).toHaveBeenCalled();

      const exported = await request(server).post('/backup/export');
      expect(exported.status).toBe(404);
      expect(service.exportData).not.toHaveBeenCalled();
    });
  });
});
