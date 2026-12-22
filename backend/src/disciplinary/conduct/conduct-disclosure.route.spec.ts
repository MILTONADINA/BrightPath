import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { PATH_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { Request } from 'express';
import { ConductAllegationReadController } from './conduct-allegation-read.controller';
import { ConductAllegationReadService } from './conduct-allegation-read.service';
import {
  assertNoDangerousnessLabel,
  CONDUCT_PARTITIONS,
  projectConductForExport,
} from './conduct-disclosure.policy';
import { ConductGateError } from './conduct-errors';
import { ConductIntakeController } from './conduct-intake.controller';
import { ConductCaseFactController } from './conduct-case-fact.controller';
import { ConductDecisionSupportController } from './conduct-decision-support.controller';
import { ConductHearingReceiptController } from './conduct-hearing-receipt.controller';
import { DisciplinaryController } from '../disciplinary.controller';
import { DisciplinaryActionsController } from '../disciplinary-actions.controller';
import { DisciplinaryHearingsController } from '../disciplinary-hearings.controller';
import { DisciplinarySanctionsController } from '../disciplinary-sanctions.controller';
import { DisciplinaryCounselingController } from '../disciplinary-counseling.controller';
import { PrismaService } from '../../prisma/prisma.service';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';

/**
 * FR-021 — conduct data is disclosed only under minimum disclosure: a role
 * grants nothing, a partition needs an exact current grant for the same
 * principal, tenant and school, and conduct data never reaches an export or a
 * dangerousness label. Route-level tests drive the real controller and service.
 */
function requestFor(tenantId: string, sub: string): Request {
  const req: Partial<Request> = { user: { tenant_id: tenantId, sub } };
  return req as Request;
}

const ALLEGATION_ID = '22222222-2222-4222-8222-222222222222';

const allegationRow = (overrides: Record<string, unknown> = {}) => ({
  id: ALLEGATION_ID,
  student_id: 's1',
  organization_id: 'org-1',
  learner_status: 'allegation',
  narrative: 'Reported as shoving a peer in the yard',
  reporter_user_id: 'reporter-1',
  ...overrides,
});

const grantRow = (overrides: Record<string, unknown> = {}) => ({
  partition: 'allegation',
  principal_id: 'user-1',
  tenant_id: 'tenant-1',
  organization_id: 'org-1',
  expires_at: null,
  ...overrides,
});

function prismaWith(opts: {
  allegation?: object | null;
  student?: object | null;
  grants?: object[];
  roles?: object[];
}) {
  // Only read methods exist on the stub; a write would fail and the test with it.
  return {
    // ADR-006: the caller holds discipline authority in school org-1 only.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          opts.roles ?? [{ role: 'admin', organization_id: 'org-1' }],
        ),
    },
    conduct_allegations: {
      findFirst: jest.fn(
        async ({
          where,
        }: {
          where: { organization_id?: { in: string[] } };
        }) => {
          const row =
            opts.allegation === undefined ? allegationRow() : opts.allegation;
          if (row === null) return null;
          // The scope predicate is part of the query: a school outside it is not found.
          const scoped = where.organization_id?.in;
          return scoped === undefined ||
            scoped.includes(
              (row as { organization_id: string }).organization_id,
            )
            ? row
            : null;
        },
      ),
    },
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.student === undefined ? { id: 's1' } : opts.student,
        ),
    },
    conduct_purpose_grants: {
      findMany: jest.fn().mockResolvedValue(opts.grants ?? []),
    },
  };
}

async function build(prisma: object) {
  const moduleRef = await Test.createTestingModule({
    controllers: [ConductAllegationReadController],
    providers: [
      ConductAllegationReadService,
      { provide: PrismaService, useValue: prisma },
    ],
  })
    .overrideGuard(SupabaseGuard)
    .useValue({ canActivate: () => true })
    .overrideGuard(RolesGuard)
    .useValue({ canActivate: () => true })
    .compile();
  return moduleRef.get(ConductAllegationReadController);
}

describe('FR-021 minimum disclosure of conduct data (route level)', () => {
  it('FR-008 a school admin without a purpose grant gets only the withheld-by-class list', async () => {
    // A school-admin role grants nothing: no grant row means every partition is
    // withheld by class, and the reader sees only the allegation id and status.
    const prisma = prismaWith({ grants: [] });
    const controller = await build(prisma);

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'school-admin-1'),
    );

    expect(result.denied_partitions).toEqual([...CONDUCT_PARTITIONS]);
    expect(result.granted_partitions).toEqual([]);
    expect(result.view).toEqual({
      allegationId: ALLEGATION_ID,
      learnerStatus: 'allegation',
    });
    expect(result.view).not.toHaveProperty('narrative');
    expect(result.view).not.toHaveProperty('witnessNames');
  });

  it('a role with no purpose grant sees only the allegation id and learner status', async () => {
    const prisma = prismaWith({ grants: [] });
    const controller = await build(prisma);

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'user-1'),
    );

    expect(result.view).toEqual({
      allegationId: ALLEGATION_ID,
      learnerStatus: 'allegation',
    });
    expect(result.granted_partitions).toEqual([]);
    expect(prisma.conduct_purpose_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-1',
          principal_id: 'user-1',
          organization_id: 'org-1',
          withdrawals: { none: {} },
          OR: [{ expires_at: null }, { expires_at: { gt: expect.any(Date) } }],
        },
      }),
    );
  });

  it('a current allegation grant discloses the narrative and reporter only', async () => {
    const controller = await build(
      prismaWith({ grants: [grantRow({ partition: 'allegation' })] }),
    );

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'user-1'),
    );

    expect(result.view.narrative).toContain('shoving');
    expect(result.view.reporterUserId).toBe('reporter-1');
    expect(result.view).not.toHaveProperty('safeguardingNote');
    expect(result.view).not.toHaveProperty('outcomeSummary');
    expect(result.view).not.toHaveProperty('appealSummary');
    expect(result.granted_partitions).toEqual(['allegation']);
  });

  it('an expired grant discloses nothing', async () => {
    const controller = await build(
      prismaWith({
        grants: [grantRow({ expires_at: new Date('2020-01-01T00:00:00Z') })],
      }),
    );

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'user-1'),
    );

    expect(result.view).not.toHaveProperty('narrative');
    expect(result.denied_partitions).toContain('allegation');
  });

  it('a grant held by another principal discloses nothing even if returned', async () => {
    const controller = await build(
      prismaWith({ grants: [grantRow({ principal_id: 'user-2' })] }),
    );

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'user-1'),
    );

    expect(result.view).not.toHaveProperty('narrative');
    expect(result.granted_partitions).toEqual([]);
  });

  it('a grant for another school discloses nothing even if returned', async () => {
    const controller = await build(
      prismaWith({ grants: [grantRow({ organization_id: 'org-2' })] }),
    );

    const result = await controller.readAllegation(
      ALLEGATION_ID,
      requestFor('tenant-1', 'user-1'),
    );

    expect(result.view).not.toHaveProperty('narrative');
  });

  it('an allegation outside the caller tenant is not found, with no grant lookup', async () => {
    const prisma = prismaWith({ allegation: null });
    const controller = await build(prisma);

    await expect(
      controller.readAllegation(
        ALLEGATION_ID,
        requestFor('tenant-2', 'user-1'),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_purpose_grants.findMany).not.toHaveBeenCalled();
  });

  it('FR-008 an allegation of a school the caller holds no authority for is the identical 404, with no grant lookup', async () => {
    const prisma = prismaWith({
      roles: [{ role: 'admin', organization_id: 'org-2' }],
      grants: [grantRow()],
    });
    const controller = await build(prisma);

    await expect(
      controller.readAllegation(
        ALLEGATION_ID,
        requestFor('tenant-1', 'user-1'),
      ),
    ).rejects.toThrow('Allegation not found');
    expect(prisma.conduct_purpose_grants.findMany).not.toHaveBeenCalled();
    expect(prisma.conduct_allegations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: { in: ['org-2'] },
        }),
      }),
    );
  });

  it('FR-008 a caller with no discipline role at all is refused 403 before the allegation is looked up', async () => {
    const prisma = prismaWith({
      roles: [{ role: 'student', organization_id: 'org-1' }],
    });
    const controller = await build(prisma);

    await expect(
      controller.readAllegation(
        ALLEGATION_ID,
        requestFor('tenant-1', 'user-1'),
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.conduct_allegations.findFirst).not.toHaveBeenCalled();
  });

  it('an allegation whose student is deleted is not found', async () => {
    const prisma = prismaWith({ student: null });
    const controller = await build(prisma);

    await expect(
      controller.readAllegation(
        ALLEGATION_ID,
        requestFor('tenant-1', 'user-1'),
      ),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.conduct_purpose_grants.findMany).not.toHaveBeenCalled();
  });

  it('conduct data is refused by the export projection', () => {
    let code: string | undefined;
    try {
      projectConductForExport({
        allegationId: ALLEGATION_ID,
        studentId: 's1',
        learnerStatus: 'allegation',
        narrative: 'x',
        reporterUserId: 'r',
        witnessNames: [],
        evidenceIds: [],
      });
    } catch (error) {
      if (error instanceof ConductGateError) code = error.code;
    }
    expect(code).toBe('EXPORT_DENIED');
  });

  it('no disciplinary route exposes an export or analytics feed', () => {
    const controllers = [
      DisciplinaryController,
      DisciplinaryActionsController,
      DisciplinaryHearingsController,
      DisciplinarySanctionsController,
      DisciplinaryCounselingController,
      ConductIntakeController,
      ConductHearingReceiptController,
      ConductCaseFactController,
      ConductDecisionSupportController,
      ConductAllegationReadController,
    ];
    const paths: string[] = [];
    for (const controller of controllers) {
      for (const name of Object.getOwnPropertyNames(controller.prototype)) {
        const handler = controller.prototype[name];
        const path = Reflect.getMetadata(PATH_METADATA, handler);
        if (typeof path === 'string') paths.push(path);
      }
    }
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => /export|analytic|feed/i.test(p))).toEqual([]);
  });

  it('conduct data cannot feed a dangerousness label, alone or combined', () => {
    expect(() => assertNoDangerousnessLabel(['conduct'])).toThrow(
      ConductGateError,
    );
    expect(() =>
      assertNoDangerousnessLabel(['counseling', 'conduct', 'health']),
    ).toThrow(ConductGateError);
  });
});
