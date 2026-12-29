/** feature-62 SR-002, SR-003, SR-007 at the department membership routes. */
import { Test } from '@nestjs/testing';
import { ForbiddenException, type Type } from '@nestjs/common';
import { world } from '../../approver-grants/approver-grants.spec-helper';
import { compileForRequest } from './approver-binding.spec-helper';
import {
  RESPONSE_DTO_KEY,
  projectResponse,
} from '../../common/validation/response-projection';
import type { ActorRequest } from './school-record-actor.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { PrismaModule } from '../../prisma/prisma.module';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { DepartmentsModule } from '../departments.module';
import { DepartmentsService } from '../departments.service';
import { GovernedDepartmentsService } from './governed-departments.service';
import { DepartmentCapabilityDrafters } from './department-capability.drafters';
import { DepartmentMembershipController } from './department-membership.controller';
import { DepartmentMembershipDraftDto } from './department-membership.dto';
import { DepartmentMembershipModule } from './department-membership.module';
import { DepartmentMembershipService } from './department-membership.service';
import {
  SchoolRecordListQueryDto,
  SchoolRecordPublishDto,
} from './school-record.dto';
import {
  releaseAnswer,
  releaseManifestScenarios,
  validate,
} from './school-record-route.spec-helper';
import {
  DenyAllSchoolRecordApprovers,
  DenyAllSchoolRecordDrafters,
} from './school-record.types';
import { W, uuid } from './school-record-world.spec-helper';

const draft = {
  intent_id: uuid(500),
  staff_id: W.member,
  department_id: W.deptA,
  effective_from: '2026-01-01T00:00:00.000Z',
  reason: 'Timetable',
};

describe('department membership routes', () => {
  it('SR-AC5 refuses malformed input and unknown fields through the DTOs', async () => {
    await expect(
      validate(DepartmentMembershipDraftDto, draft),
    ).resolves.toMatchObject(draft);
    for (const bad of [
      { ...draft, staff_id: 'nobody' },
      { ...draft, reason: '' },
      { ...draft, effective_from: 'soon' },
      { ...draft, intent_id: undefined },
      { ...draft, tenant_id: W.tenant },
      { ...draft, school_id: W.schoolB },
    ]) {
      await expect(validate(DepartmentMembershipDraftDto, bad)).rejects.toThrow(
        'Bad Request',
      );
    }
    await expect(
      validate(SchoolRecordPublishDto, {
        intent_id: uuid(1),
        school_id: W.schoolB,
      }),
    ).rejects.toThrow('Bad Request');
    await expect(
      validate(SchoolRecordListQueryDto, { limit: '101' }, 'query'),
    ).rejects.toThrow('Bad Request');
  });

  it('SR-AC5 answers only the declared fields of a version and a page', () => {
    const version = {
      id: uuid(1),
      school_id: W.schoolA,
      payload: { staff_id: W.member },
      intent_digest: 'internal',
    };
    const shown = {
      id: uuid(1),
      school_id: W.schoolA,
      payload: { staff_id: W.member },
    };
    for (const handler of ['draft', 'publish', 'list'] as const) {
      const dto: Type<unknown> = Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        DepartmentMembershipController.prototype[handler],
      );
      const value =
        handler === 'list'
          ? {
              data: [version],
              meta: { limit: 1, nextCursor: null },
              pagination: 'LIVE_KEYSET',
            }
          : version;
      expect(projectResponse(dto, value)).toEqual(
        handler === 'list'
          ? {
              data: [shown],
              meta: { limit: 1, nextCursor: null },
              pagination: 'LIVE_KEYSET',
            }
          : shown,
      );
    }
  });

  it('SR-AC5 is refused in a release runtime on every route', async () => {
    for (const handler of ['draft', 'publish', 'list']) {
      await expect(
        releaseAnswer(DepartmentMembershipController, handler),
      ).resolves.toMatchObject({
        catalogue: 'RELEASE.OPERATION.DISABLED',
        request: { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
      });
    }
  });

  releaseManifestScenarios(DepartmentMembershipController, [
    'draft',
    'publish',
    'list',
  ]);

  it('SR-AC2 takes the actor from the verified principal and refuses one without a tenant', async () => {
    const service = {
      draft: jest.fn(),
      publish: jest.fn(),
      list: jest.fn(),
    };
    const moduleRef = await Test.createTestingModule({
      controllers: [DepartmentMembershipController],
      providers: [{ provide: DepartmentMembershipService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const controller = moduleRef.get(DepartmentMembershipController);
    const req: ActorRequest = {
      user: {
        sub: W.drafterUser,
        userId: W.drafterUser,
        tenant_id: W.tenant,
      },
    };
    const who = { tenantId: W.tenant, userId: W.drafterUser };
    const body = Object.assign(new DepartmentMembershipDraftDto(), draft);
    controller.draft(W.schoolA, body, req);
    controller.publish(W.schoolA, uuid(501), body, req);
    controller.list(W.schoolA, {}, req);
    expect(service.draft).toHaveBeenCalledWith(who, {
      ...body,
      school_id: W.schoolA,
    });
    expect(service.publish).toHaveBeenCalledWith(who, uuid(501), {
      school_id: W.schoolA,
      intent_id: body.intent_id,
    });
    expect(service.list).toHaveBeenCalledWith(who, { school_id: W.schoolA });
    expect(() => controller.list(W.schoolA, {}, {})).toThrow(
      ForbiddenException,
    );
  });

  it('SR-AC3 the departments module serves the readers that see governed memberships', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [DepartmentsModule, PrismaModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(moduleRef.get(DepartmentsService)).toBeInstanceOf(
      GovernedDepartmentsService,
    );
  });

  it('SR-AC2 the ports refuse by default and the module binds only refusing sources', async () => {
    await expect(
      new DenyAllSchoolRecordApprovers().isNamedApprover(),
    ).resolves.toBe(false);
    await expect(
      new DenyAllSchoolRecordDrafters().draftingSchools(),
    ).resolves.toEqual([]);
    await expect(
      new DepartmentCapabilityDrafters().draftingSchools(W.tenant, uuid(1)),
    ).resolves.toEqual([]);
    const held = new DepartmentCapabilityDrafters({
      grantsFor: () =>
        Promise.resolve([
          { capability: 'department.manage', organization_id: W.schoolA },
          { capability: 'department.read', organization_id: W.schoolB },
        ]),
    });
    await expect(held.draftingSchools(W.tenant, uuid(1))).resolves.toEqual([
      W.schoolA,
    ]);
    // The approver check reads the request, so one is registered.
    const scoped = await compileForRequest(
      DepartmentMembershipModule,
      world().db,
    );
    // Request-scoped since the approver grant is bound: resolved per request.
    const service = await scoped.resolve(DepartmentMembershipService);
    await expect(
      service.publish({ tenantId: W.tenant, userId: uuid(1) }, uuid(2), {
        school_id: W.schoolA,
        intent_id: uuid(3),
      }),
    ).rejects.toMatchObject({
      response: { code: 'SCHOOL_RECORD.APPROVER_NOT_NAMED' },
    });
  });
});
