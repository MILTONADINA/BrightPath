import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { DepartmentsController } from '../../departments/departments.controller';
import { DepartmentsService } from '../../departments/departments.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentCapabilityGuard } from '../../departments/department-capability.guard';
import { DepartmentReleaseProfileGuard } from '../../departments/department-release-profile.guard';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { ResponseInterceptor } from '../interceptors/response.interceptor';
import { BrightPathValidationPipe } from './brightpath-validation.pipe';

/**
 * Spec-only harness (feature 53 FR-002 / FR-004 / FR-005 / FR-007): the REAL
 * DepartmentsController behind the real global pipe, filter and interceptor.
 * Only the service (the first thing that could write) and the guards
 * (credential intake is feature 51) are replaced, so a test can assert that a
 * rejected request never reached the service.
 */
export const DEPARTMENTS_FIXTURE_TENANT = 'tenant-departments-1';
export const DEPARTMENTS_FIXTURE_LEAF = 'org-departments-1';

export interface DepartmentsServiceSpies {
  create: jest.Mock;
  createBulk: jest.Mock;
  findAll: jest.Mock;
  findOne: jest.Mock;
  update: jest.Mock;
  remove: jest.Mock;
  getStats: jest.Mock;
}

export function departmentsServiceSpies(): DepartmentsServiceSpies {
  return {
    create: jest.fn(),
    createBulk: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    getStats: jest.fn(),
  };
}

/** Every service call the harness could observe, summed. */
export function serviceCallCount(spies: DepartmentsServiceSpies): number {
  return Object.values(spies).reduce<number>(
    (total: number, spy: jest.Mock) => total + spy.mock.calls.length,
    0,
  );
}

export async function createDepartmentsContractApp(
  spies: DepartmentsServiceSpies,
): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    controllers: [DepartmentsController],
    providers: [
      { provide: DepartmentsService, useValue: spies },
      { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
      { provide: APP_FILTER, useClass: HttpExceptionFilter },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context
          .switchToHttp()
          .getRequest<{ user?: { sub: string; tenant_id: string } }>();
        req.user = {
          sub: 'user-departments-1',
          tenant_id: DEPARTMENTS_FIXTURE_TENANT,
        };
        return true;
      },
    })
    // The department family's release-profile and leaf-capability guards
    // replaced RolesGuard; the capability guard is what establishes the leaf
    // scope the controller passes on, so the double grants one fixture leaf.
    .overrideGuard(DepartmentReleaseProfileGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(DepartmentCapabilityGuard)
    .useValue({
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest<{
          departmentScope?: unknown;
        }>();
        req.departmentScope = {
          tenantId: DEPARTMENTS_FIXTURE_TENANT,
          organizationIds: [DEPARTMENTS_FIXTURE_LEAF],
          actorUserId: 'user-departments-1',
        };
        return true;
      },
    })
    .compile();
  const app = moduleRef.createNestApplication();
  app.useGlobalPipes(new BrightPathValidationPipe());
  await app.init();
  return app;
}

export interface FailureField {
  path: string;
  code: string;
  constraint: string;
  message?: string;
}

export function failureFields(body: {
  error?: { details?: { fields?: FailureField[] } };
}): FailureField[] {
  return body.error?.details?.fields ?? [];
}
