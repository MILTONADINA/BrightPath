import {
  type CanActivate,
  type ExecutionContext,
  Logger,
  ValidationPipe,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { type RoleScopedRequest } from '../auth/roles.guard';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../common/guards/release-operation.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { ReleaseCatalogueGateService } from '../release-catalogue/release-catalogue-gate.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../release-catalogue/release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { ReleaseDisableStateService } from '../release-control/release-disable-state.service';
import { BoardingWelfareAssignmentsController } from './boarding-welfare-assignments.controller';
import { BoardingPlacementAssignmentsController } from './boarding-placement-assignments.controller';
import { HrStaffAssignmentsController } from '../staff/hr-staff-assignments.controller';
import { BoardingWelfareAssignmentsService } from './boarding-welfare-assignments.service';
import { BoardingPlacementAssignmentsService } from './boarding-placement-assignments.service';
import { HrStaffAssignmentsService } from '../staff/hr-staff-assignments.service';
import { hrAssignmentFixture } from '../staff/hr-staff-assignments.spec-helper';
import { AssignmentHistoryService } from './assignment-history.service';
import { RefusingAssignmentApprover } from './assignment-approver.port';
import { ReleaseAuthorityFenceInterceptor } from '../release-authority/release-authority-fence.interceptor';
import {
  attachSchoolSnapshot,
  type SignedReleaseGate,
} from './release-gate.spec-helper';

export const httpIds = {
  school: '20000000-0000-4000-8000-000000000001',
  tenant: '20000000-0000-4000-8000-000000000002',
  actor: '20000000-0000-4000-8000-000000000003',
  person: '20000000-0000-4000-8000-000000000004',
  target: '20000000-0000-4000-8000-000000000005',
  other: '20000000-0000-4000-8000-000000000006',
};
export const httpFamilies = [
  {
    name: 'welfare',
    route: 'boarding',
    family: 'boarding.welfare.assignments',
    listed: 'boarding.welfare_assignments',
    capability: 'WELFARE_READ',
  },
  {
    name: 'placement',
    route: 'boarding',
    family: 'boarding.placement.assignments',
    listed: 'boarding.placement_assignments',
    capability: 'BOARDING_PLACE',
  },
  {
    name: 'hr',
    route: 'staff',
    family: 'employment.assignments',
    listed: 'employment.assignments',
    capability: '',
  },
] as const;
export type HttpFamily = (typeof httpFamilies)[number];

export function decisionBody(family: HttpFamily) {
  return {
    intent_id: '60000000-0000-4000-8000-000000000001',
    action: 'ISSUE',
    reason: 'School recorded assignment',
    evidence_ref: 'paper-1',
    evidence_provenance: 'School recorded nomination',
    effective_from: '2026-01-01',
    ...(family.name === 'hr'
      ? {
          employment_id: httpIds.target,
          kind: 'class',
          target_id: httpIds.target,
        }
      : {
          dormitory_id: httpIds.target,
          staff_user_id: httpIds.person,
          capability: family.capability,
        }),
  };
}

export async function assignmentHttpFixture(
  defaultDeny = false,
  throttle = false,
  entries = RELEASE_CATALOGUE_ENTRIES,
  applicationGuards = false,
  /** The real authority gate over a signed test manifest, both stages. */
  gate?: SignedReleaseGate,
) {
  const f = hrAssignmentFixture();
  f.tx.staff.findFirst.mockResolvedValue({
    id: 'staff-1',
    user_id: httpIds.person,
  });
  // The one school of the one owning tenant; any other pair finds no row.
  const organizations = {
    findFirst: jest.fn(
      ({ where }: { where: { id: string; tenant_id: string } }) =>
        Promise.resolve(
          where.id === httpIds.school && where.tenant_id === httpIds.tenant
            ? { id: where.id }
            : null,
        ),
    ),
  };
  const database = Object.assign(f.prisma, { organizations });
  const port = { isNamedApprover: jest.fn(() => Promise.resolve(true)) };
  const boundPort = defaultDeny ? new RefusingAssignmentApprover() : port;
  const identity = {
    tenantId: httpIds.tenant,
    actorId: httpIds.actor,
    schools: [httpIds.school],
    authenticated: true,
  };
  const authenticate: CanActivate = {
    canActivate(context: ExecutionContext) {
      if (!identity.authenticated) return false;
      const req = context.switchToHttp().getRequest<RoleScopedRequest>();
      req.user = { sub: identity.actorId, tenant_id: identity.tenantId };
      req.organizationScope = {
        tenantWide: false,
        organizationIds: identity.schools,
      };
      if (gate)
        attachSchoolSnapshot(
          req,
          identity.actorId,
          identity.tenantId,
          identity.schools[0],
        );
      return true;
    },
  };
  const module = await Test.createTestingModule({
    imports: [
      ThrottlerModule.forRoot([{ name: 'long', ttl: 60000, limit: 120 }]),
    ],
    controllers: [
      BoardingWelfareAssignmentsController,
      BoardingPlacementAssignmentsController,
      HrStaffAssignmentsController,
    ],
    providers: [
      { provide: PrismaService, useValue: database },
      ...[
        BoardingWelfareAssignmentsService,
        BoardingPlacementAssignmentsService,
        HrStaffAssignmentsService,
        AssignmentHistoryService,
      ].map((service) => ({
        provide: service,
        inject: [PrismaService],
        useFactory: (prisma: PrismaService) => new service(prisma, boundPort),
      })),
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: entries,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: {
          admittedOperationIds: () => Promise.resolve(new Set<string>()),
        },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: () => Promise.resolve(false),
          isDisabledFresh: () => Promise.resolve(false),
        },
      },
      ReleaseAdmissionGuard,
      ReleaseOperationGuard,
      ThrottlerGuard,
      ...(gate?.providers ?? []),
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue(authenticate)
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  const app = module.createNestApplication();
  app.setGlobalPrefix('api/v1');
  // With applicationGuards, the application's order (app.module.ts): admission,
  // then operation. A listed route defers past the second guard alone.
  app.useGlobalGuards(
    ...(applicationGuards ? [module.get(ReleaseAdmissionGuard)] : []),
    module.get(ReleaseOperationGuard),
  );
  if (throttle) app.useGlobalGuards(module.get(ThrottlerGuard));
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalInterceptors(
    ...(gate ? [module.get(ReleaseAuthorityFenceInterceptor)] : []),
    new ResponseInterceptor(),
  );
  await app.init();
  const prisma = module.get(PrismaService);
  const history = module.get(AssignmentHistoryService);
  return {
    ...f,
    prisma,
    organizations,
    port,
    identity,
    app,
    history,
    module,
    reflector: module.get(Reflector),
  };
}

export function muteAssignmentHttpLogs() {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
}
