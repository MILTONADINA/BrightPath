/**
 * Feature 21 FR-009.a below the guards: no service or controller check reads a
 * person with no role as staff. A service cannot see an impersonated session,
 * so it restricts; only a guard, which can, admits staff by the grant store.
 */
import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { assessmentOrganizationScopeWhere } from '../../assessments/assessment-read.helper';
import { evaluateBroadcastPolicy } from '../../communication/communication-policy';
import { isExamLearnerOnly } from '../../exams/exams-learner-visibility.helper';
import { IDENTITY_RELATIONSHIPS_FLAG_ENV } from '../../identity/learner-relationship-live-set.helper';
import { requiresDriverAssignment } from '../../transport/transport-driver-scope.helper';
import { TvetIndustryFacade } from '../../tvet/tvet-industry.facade';
import { TvetLogbookController } from '../../tvet/tvet-logbook.controller';
import { FilesService } from '../../files/files.service';
import { assertReportCardStudentAccess } from '../../academic/report-cards/report-card-class-authz.helper';
import { authorizedEventRows } from '../../events/event-feed-authorization.helper';
import { FilesStorageService } from '../../files/files-storage.service';
import {
  payerInvoiceRefusal,
  resolveAccessibleStudentIds,
} from '../../finance/payments-scope.util';
import {
  assertOwnStudentScope,
  decisionStatus,
  decisionUpdatePatch,
} from '../../institution/services/secondary-university-idor-guard';
import { PrismaService } from '../../prisma/prisma.service';
import { isStudentOnlyCaller } from '../../tvet/tvet-attachments.helpers';
import { isInstructorOnlyCaller } from '../../tvet/tvet-instructor-scope.helper';
import {
  ParentChildGuard,
  validateParentChildAccess,
} from './parent-child.guard';

const LEARNER = '60000000-0000-4000-8000-000000000001';

function world(): GrantWorld {
  const built = grantWorld({
    students: [
      {
        id: LEARNER,
        tenant_id: TENANT,
        organization_id: SCHOOL,
        profile_id: null,
        deleted_at: null,
      },
    ],
    guardians: [],
    user_roles: [],
    learner_relationships: [],
    organizations: [],
    invoices: [],
    grades: [
      {
        id: 'grade',
        tenant_id: TENANT,
        student_id: LEARNER,
        deleted_at: null,
        verified_at: new Date(),
      },
    ],
    file_records: [
      {
        id: 'file',
        tenant_id: TENANT,
        deleted_at: null,
        uploaded_by: 'someone-else',
        entity_type: 'student',
        entity_id: LEARNER,
      },
    ],
  });
  return built;
}
const db = (built: GrantWorld) => Object.assign(new PrismaService(), built.db);

/** A provider over the world; its other collaborators are empty doubles. */
async function over<T>(
  built: GrantWorld,
  type: new (...args: never[]) => T,
  doubles = new Map<unknown, object>(),
) {
  const module = await Test.createTestingModule({ providers: [type] })
    .useMocker((token) => {
      const double = doubles.get(token);
      if (double) return double;
      if (token === PrismaService) return db(built);
      if (token === FilesStorageService)
        return { toResponse: () => ({ id: 'file' }) };
      return {};
    })
    .compile();
  return module.get<T>(type);
}

describe('FR-009.a a person with no role below the guards', () => {
  it('is not staff to the parent and child check', async () => {
    await expect(
      validateParentChildAccess(db(world()), PERSON, LEARNER, [], TENANT),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('keeps a label holder unchanged in the parent and child check', async () => {
    await expect(
      validateParentChildAccess(
        db(world()),
        PERSON,
        LEARNER,
        ['teacher'],
        TENANT,
      ),
    ).resolves.toBeUndefined();
  });

  it('is scoped like a parent or learner on a per-student institution record', async () => {
    await expect(
      assertOwnStudentScope(db(world()), PERSON, LEARNER, [], TENANT),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('may not decide an admissions status', () => {
    expect(decisionStatus([], 'accepted')).toBe('pending');
    expect(decisionUpdatePatch([], { status: 'accepted' })).toEqual({
      notes: undefined,
    });
    expect(decisionStatus(['admin'], 'accepted')).toBe('accepted');
  });

  it('is scoped to their own students for payments, not unrestricted', async () => {
    const built = world();
    await expect(
      resolveAccessibleStudentIds(db(built), PERSON, TENANT, []),
    ).resolves.toEqual([]);
    await expect(
      resolveAccessibleStudentIds(db(built), PERSON, TENANT, ['bursar']),
    ).resolves.toBeNull();
  });

  it('is not an exempt leader of the training assessments', () => {
    expect(isInstructorOnlyCaller({ userId: PERSON, roles: [] })).toBe(true);
    expect(isInstructorOnlyCaller({ userId: PERSON, roles: ['admin'] })).toBe(
      false,
    );
  });

  // The role gate is stood down: the controller is asked directly.
  it.each<[string, string[] | undefined, string | undefined]>([
    ['no role', [], PERSON],
    ['no role attached', undefined, PERSON],
    ['an instructor', ['instructor'], PERSON],
    ['an admin', ['admin'], undefined],
    ['a teacher', ['teacher'], undefined],
  ])(
    'counts pending logbooks for %s by the right bound',
    async (_who, authorizedRoles, boundTo) => {
      const count = jest.fn().mockResolvedValue(0);
      const controller = await over(
        world(),
        TvetLogbookController,
        new Map([[TvetIndustryFacade, { getPendingLogbooksCount: count }]]),
      );
      await controller.getPendingLogbooksCount(
        Object.assign({} as Request, {
          user: { sub: PERSON, tenant_id: TENANT },
          authorizedRoles,
        }),
      );
      expect(count).toHaveBeenCalledWith(TENANT, boundTo);
    },
  );

  it('reads no assessment of the tenant at large', async () => {
    await expect(
      assessmentOrganizationScopeWhere(db(world()), TENANT, {
        userId: PERSON,
        roles: [],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('sees published exams only', () => {
    expect(isExamLearnerOnly([])).toBe(true);
    expect(isExamLearnerOnly(['teacher'])).toBe(false);
  });

  it('is not waved past the payer check of an invoice', async () => {
    const refusal = (roles: string[]) =>
      payerInvoiceRefusal(db(world()), PERSON, TENANT, roles, 'invoice', {
        [IDENTITY_RELATIONSHIPS_FLAG_ENV]: 'on',
      });
    await expect(refusal([])).resolves.not.toBeNull();
    await expect(refusal(['bursar'])).resolves.toBeNull();
  });

  it('is held to driver assignments on transport reads', () => {
    expect(requiresDriverAssignment([])).toBe(true);
    expect(requiresDriverAssignment(['driver'])).toBe(true);
    expect(requiresDriverAssignment(['driver', 'admin'])).toBe(false);
  });

  it('may not broadcast', () => {
    const flags = {
      parents_can_message_teachers: true,
      parents_can_message_principal: true,
      teachers_can_message_parents: true,
      require_mass_message_approval: false,
      allow_cross_department: true,
      principal_can_broadcast: true,
      hod_can_broadcast_department: true,
    };
    expect(evaluateBroadcastPolicy(flags, [], 'all').decision).toBe('deny');
    expect(evaluateBroadcastPolicy(flags, ['admin'], 'all').decision).toBe(
      'allow',
    );
  });

  it('is held to their own logbook on the training routes', () => {
    expect(isStudentOnlyCaller([])).toBe(true);
    expect(isStudentOnlyCaller(['teacher'])).toBe(false);
  });

  it("does not read another learner's file", async () => {
    const service = await over(world(), FilesService);
    await expect(
      service.getFile('file', TENANT, { userId: PERSON, roles: [] }),
    ).rejects.toMatchObject({ code: expect.stringContaining('FILE') });
  });

  // Already closed by their own school scope or role test; kept as proof.
  it('gets no report card', async () => {
    await expect(
      assertReportCardStudentAccess(
        db(world()),
        TENANT,
        LEARNER,
        'term',
        PERSON,
        [],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it.each([SCHOOL, null])(
    'gets no grade event hint for school %s',
    async (organization_id) => {
      const rows = await authorizedEventRows(
        db(world()),
        { tenantId: TENANT, userId: PERSON },
        [],
        [
          {
            cursor: 1n,
            id: 'event',
            tenant_id: TENANT,
            organization_id,
            user_id: null,
            event_type: 'grade_posted',
            entity_type: 'grade',
            entity_id: 'grade',
            payload: {},
            created_at: new Date(),
            expires_at: new Date(Date.now() + 60_000),
          },
        ],
      );
      expect(rows).toEqual([]);
    },
  );

  it('is not proven staff while impersonating', async () => {
    // The impersonated subject is staff of the school by role grant.
    const request = {
      user: { sub: PERSON, tenant_id: TENANT, impersonationSessionId: 'x' },
      params: { studentId: LEARNER },
    };
    const guard = await over(world(), ParentChildGuard);
    const context = new ExecutionContextHost(
      [request],
      ParentChildGuard,
      guard.canActivate,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });
});
