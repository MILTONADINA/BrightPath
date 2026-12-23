/**
 * Feature 21 FR-009.a below the guards: no service or controller check reads a
 * person with no role as staff. A service cannot see an impersonated session,
 * so it restricts; only a guard, which can, admits staff by the grant store.
 */
import { ForbiddenException } from '@nestjs/common';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import {
  grantWorld,
  PERSON,
  SCHOOL,
  TENANT,
  type GrantWorld,
} from '../../auth/role-grants/named-grant-route.spec-helper';
import { FilesService } from '../../files/files.service';
import { assertReportCardStudentAccess } from '../../academic/report-cards/report-card-class-authz.helper';
import { authorizedEventRows } from '../../events/event-feed-authorization.helper';
import { FilesStorageService } from '../../files/files-storage.service';
import { resolveAccessibleStudentIds } from '../../finance/payments-scope.util';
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
async function over<T>(built: GrantWorld, type: new (...args: never[]) => T) {
  const module = await Test.createTestingModule({ providers: [type] })
    .useMocker((token) => {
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
