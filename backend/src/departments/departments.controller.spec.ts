import { ForbiddenException } from '@nestjs/common';
// INV-VERIFY-024-TOPOLOGY: Verifies the acceptance manifest references real Jest case titles in sibling spec files, a repository artifact.
import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  DEPARTMENT_CAPABILITY_KEY,
  DepartmentCapabilityGuard,
} from './department-capability.guard';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { HttpException } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY } from '../auth/roles.decorator';
import {
  ApplicabilityRow,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
} from '../common/graph-department-acceptance-policy-helper';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DepartmentCapabilityGrantSource } from './department-capability.guard';
import { ErrorCode } from '../common/errors/error-codes';
import { DomainException } from '../common/errors/domain.exception';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { DepartmentReleaseProfileGuard } from './department-release-profile.guard';

describe('DepartmentsController', () => {
  let controller: DepartmentsController;
  // The doubles behind `controller`: the refusal tests below assert none ran.
  const refusalService = {
    create: jest.fn(),
    createBulk: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    getStats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [{ provide: DepartmentsService, useValue: refusalService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DepartmentCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DepartmentsController>(DepartmentsController);
  });

  describe('endpoints', () => {
    let ctrl: DepartmentsController;
    const mockService = {
      create: jest.fn().mockResolvedValue({ id: 'd1' }),
      createBulk: jest.fn().mockResolvedValue({ success: true, created: 2 }),
      findAll: jest.fn().mockResolvedValue([{ id: 'd1' }]),
      findOne: jest.fn().mockResolvedValue({ id: 'd1' }),
      update: jest.fn().mockResolvedValue({ id: 'd1' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
      getStats: jest.fn().mockResolvedValue({ teachers: 5 }),
    };

    const scope = { tenantId: 't1', organizationIds: ['school-1'] };
    const req = { user: { tenant_id: 't1' }, departmentScope: scope } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [DepartmentsController],
        providers: [{ provide: DepartmentsService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(DepartmentCapabilityGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<DepartmentsController>(DepartmentsController);
      jest.clearAllMocks();
    });

    it('create should delegate to service with the leaf scope', () => {
      ctrl.create({ name: 'Dept' } as any, req);
      expect(mockService.create).toHaveBeenCalledWith({ name: 'Dept' }, scope);
    });

    it('createBulk should pass the departments array and guard leaf scope', () => {
      const departments = [{ name: 'Science' }, { name: 'Arts' }];
      ctrl.createBulk({ departments } as any, req);
      expect(mockService.createBulk).toHaveBeenCalledWith(departments, scope);
    });

    it('findAll should delegate validated filters with the guard leaf scope', () => {
      const query = {
        schoolId: '11111111-1111-4111-8111-111111111111',
        name: 'Mathematics',
      };

      ctrl.findAll(query, req);

      expect(mockService.findAll).toHaveBeenCalledWith(scope, query);
      const parameterTypes = Reflect.getMetadata(
        'design:paramtypes',
        DepartmentsController.prototype,
        'findAll',
      ) as unknown[];
      expect(parameterTypes[0]).toBe(DepartmentsQueryDto);
    });

    it('findOne should delegate with id and tenantId', () => {
      ctrl.findOne('d1', req);
      expect(mockService.findOne).toHaveBeenCalledWith('d1', scope);
    });

    it('update should delegate with id, dto, and tenantId', () => {
      ctrl.update('d1', { name: 'Updated' } as any, req);
      expect(mockService.update).toHaveBeenCalledWith(
        'd1',
        { name: 'Updated' },
        scope,
      );
    });

    it('remove should delegate with id and tenantId', () => {
      ctrl.remove('d1', req);
      expect(mockService.remove).toHaveBeenCalledWith('d1', scope);
    });

    it('getStats should delegate with id and tenantId', () => {
      ctrl.getStats('d1', req);
      expect(mockService.getStats).toHaveBeenCalledWith('d1', scope);
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.create, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('create — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.create, controller, [
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ]),
      ForbiddenException,
    );
  });

  it('findAll — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () => Reflect.apply(controller.findAll, controller, [{}, {}]),
      ForbiddenException,
    );
  });

  it('findAll — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.findAll, controller, [
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ]),
      ForbiddenException,
    );
  });

  it('findOne — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.findOne, controller, [
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('findOne — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.findOne, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      ForbiddenException,
    );
  });

  it('update — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.update, controller, [
          '00000000-0000-0000-0000-000000000001',
          {},
          {},
        ]),
      ForbiddenException,
    );
  });

  it('update — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.update, controller, [
          '00000000-0000-0000-0000-000000000001',
          {},
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } },
        ]),
      ForbiddenException,
    );
  });

  it('remove — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.remove, controller, [
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('remove — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.remove, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      ForbiddenException,
    );
  });

  it('getStats — user absent — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getStats, controller, [
          '00000000-0000-0000-0000-000000000001',
          {},
        ]),
      ForbiddenException,
    );
  });

  it('getStats — falsy tenant/sub — refused with ForbiddenException before any service call', async () => {
    await expectRefusedBeforeAnyService(
      () =>
        Reflect.apply(controller.getStats, controller, [
          '00000000-0000-0000-0000-000000000001',
          {
            user: { sub: '', tenant_id: '', id: '', tenantId: '' },
          },
        ]),
      ForbiddenException,
    );
  });

  const serviceMockBags = (): Record<string, object> => ({ refusalService });
  const mocksIn = (
    value: object,
    path: string,
    depth: number,
  ): [string, jest.Mock][] =>
    Object.entries(value).flatMap(([key, v]): [string, jest.Mock][] =>
      jest.isMockFunction(v)
        ? [[path + '.' + key, v]]
        : v && typeof v === 'object' && depth < 2
          ? mocksIn(v, path + '.' + key, depth + 1)
          : [],
    );
  const allServiceMocks = (): [string, jest.Mock][] =>
    Object.entries(serviceMockBags()).flatMap(([bag, value]) =>
      mocksIn(value, bag, 0),
    );
  const calledServiceMocks = (): { method: string; args: unknown[][] }[] =>
    allServiceMocks()
      .filter(([, m]) => m.mock.calls.length > 0)
      .map(([method, m]) => ({ method, args: m.mock.calls }));
  /** The malformed request is refused with `error` and no service (hence no Prisma call) runs. */
  async function expectRefusedBeforeAnyService(
    call: () => unknown,
    error: new (...args: never[]) => Error,
  ): Promise<void> {
    // An empty list would make the last line unable to fail.
    expect(allServiceMocks().length).toBeGreaterThan(0);
    allServiceMocks().forEach(([, m]) => m.mockClear());
    await expect(Promise.resolve().then(call)).rejects.toThrow(error);
    expect(calledServiceMocks()).toEqual([]);
  }
});

// ---------------------------------------------------------------------------
// BPA-DEPARTMENT-ACCEPTANCE exemplar manifest (features/feature-12-department-
// acceptance.md). The departments module is one exemplar DepartmentAtomicRow;
// the manifest maps existing test titles in this directory to acceptance
// categories. The identities are FIXTURE identities standing in for the
// commit/receipt identities FR-005 requires (the CI wrapper, open item C5,
// will supply real ones). A title that no longer exists in its spec file has
// a null current digest, so a deleted or renamed test is stale evidence.

const DEPARTMENT_EXEMPLAR_OPERATION = 'backend:POST /api/v1/departments';
const DEPARTMENT_EXEMPLAR_REQUIREMENT = 'BP-BLUEPRINT-0171-001';
const DEPARTMENT_EXEMPLAR_AC = 'BP-BLUEPRINT-0171-AC-001';
const FIXTURE_IMPLEMENTER = 'fixture-identity:departments-implementer';
const FIXTURE_REVIEWER = 'fixture-identity:independent-reviewer';

const DEPARTMENT_EXEMPLAR_ROW: DepartmentAtomicRow = {
  requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
  catalogue_operation_id: DEPARTMENT_EXEMPLAR_OPERATION,
  acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
  implementation_authors: [FIXTURE_IMPLEMENTER],
  target_profile: null,
};

/**
 * The register cells of BP-BLUEPRINT-0171-001 as committed in
 * docs/product/PRODUCT_REQUIREMENT_REGISTER.csv: 013 APPLIES, 001..012 PENDING.
 */
const DEPARTMENT_EXEMPLAR_REGISTER: readonly ApplicabilityRow[] = Array.from(
  { length: 13 },
  (_, i) => {
    const criterion = `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`;
    return {
      requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
      criterion,
      decision: criterion === 'BP_GLOBAL_AC_013' ? 'APPLIES' : 'PENDING',
      receipt_ref: null,
    } as const;
  },
);

/** Same row with every global cell decided, to isolate evidence verdicts. */
const DEPARTMENT_DECIDED_REGISTER: readonly ApplicabilityRow[] =
  DEPARTMENT_EXEMPLAR_REGISTER.map((c) => ({
    ...c,
    decision: 'APPLIES' as const,
  }));

interface DepartmentManifestEntry {
  readonly file:
    'departments.service.spec.ts' | 'departments.controller.spec.ts';
  readonly title: string;
  readonly category: DepartmentAdverseCategory | 'success_path';
  readonly asserted_outcome: 'ALLOWED' | 'DENIED';
}

/** Legacy service-level tests that are adverse seeds (spec Assumptions). */
const DEPARTMENT_SERVICE_LEGACY_MANIFEST: readonly DepartmentManifestEntry[] = [
  {
    file: 'departments.service.spec.ts',
    title: 'should create a department scoped to tenant',
    category: 'success_path',
    asserted_outcome: 'ALLOWED',
  },
  {
    file: 'departments.service.spec.ts',
    title: 'R15-02: rejects a cross-tenant school_id and does not write',
    category: 'wrong_tenant',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'R15-02: rejects a cross-tenant head_of_department_id and does not write',
    category: 'wrong_resource_or_relationship',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'PII clamp: staff projection is a narrow select with no financial/identity columns',
    category: 'sensitive_field_disclosure',
    asserted_outcome: 'ALLOWED',
  },
  {
    file: 'departments.service.spec.ts',
    title:
      'blocks the delete with 409 when an active staff membership exists (R11-07)',
    category: 'retention_or_deletion',
    asserted_outcome: 'DENIED',
  },
];

/** Controller-level cases added by D4 (departments.controller.spec.ts). */
const DEPARTMENT_CONTROLLER_MANIFEST: readonly DepartmentManifestEntry[] = [
  {
    file: 'departments.controller.spec.ts',
    title: 'wrong tenant and unknown id answer the same 404 body',
    category: 'wrong_tenant',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.controller.spec.ts',
    title:
      'role-title confusion: a head-of-department title cannot create or delete',
    category: 'role_title_confusion',
    asserted_outcome: 'DENIED',
  },
];

const sourceCache = new Map<string, string>();
function specSource(file: string): string {
  if (!sourceCache.has(file)) {
    sourceCache.set(file, readFileSync(join(__dirname, file), 'utf8'));
  }
  return sourceCache.get(file)!;
}

/** Turn manifest entries into validator evidence for the exemplar row. */
function manifestEvidence(
  entries: readonly DepartmentManifestEntry[],
  author: string = FIXTURE_REVIEWER,
): EvidenceItem[] {
  return entries.map((entry) => {
    const digest = `title:${entry.file}::${entry.title}`;
    return {
      category: entry.category,
      success_or_adverse:
        entry.category === 'success_path' ? 'SUCCESS_PATH' : 'ADVERSE',
      asserted_outcome: entry.asserted_outcome,
      test_anchor: `JEST-CASE backend/src/departments/${entry.file}::${entry.title}`,
      reviewed_digest: digest,
      current_digest: specSource(entry.file).includes(entry.title)
        ? digest
        : null,
      author,
      author_authority: 'ACTIVE',
      catalogue_operation_ids: [DEPARTMENT_EXEMPLAR_OPERATION],
      acceptance_ids: [DEPARTMENT_EXEMPLAR_AC],
    };
  });
}

// BPA-DEPARTMENT-ACCEPTANCE D4: controller-level adverse journeys, judged by
// the acceptance validator together with the D3 service manifest.
describe('department acceptance joined journey', () => {
  const DEPT = '22222222-2222-4222-8222-222222222222';
  // Feature 13 FR-002: the capability guard establishes the leaf scope the
  // grant was issued at; the controller never reads a bare tenant claim.
  const tenantA = {
    departmentScope: { tenantId: 'tenant-a', organizationIds: ['school-a'] },
  } as any;
  const tenantB = {
    departmentScope: { tenantId: 'tenant-b', organizationIds: ['school-b'] },
  } as any;

  type Row = { id: string; tenant_id: string; organization_id: string };

  async function controllerOver(rows: Row[]) {
    const prisma = {
      departments: {
        findFirst: jest.fn(
          async ({
            where,
          }: {
            where: {
              id: string;
              tenant_id: string;
              organization_id: { in: string[] };
            };
          }) =>
            rows.find(
              (r) =>
                r.id === where.id &&
                r.tenant_id === where.tenant_id &&
                where.organization_id.in.includes(r.organization_id),
            ) ?? null,
        ),
      },
    };
    const mod = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [
        DepartmentsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(DepartmentReleaseProfileGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(DepartmentCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    return mod.get<DepartmentsController>(DepartmentsController);
  }

  async function responseOf(run: () => Promise<unknown>) {
    try {
      await run();
    } catch (err) {
      const ex = err as HttpException;
      return { status: ex.getStatus(), body: ex.getResponse() };
    }
    throw new Error('expected the request to be refused');
  }

  it('wrong tenant and unknown id answer the same 404 body', async () => {
    const row = {
      id: DEPT,
      tenant_id: 'tenant-a',
      organization_id: 'school-a',
    };
    const owned = await controllerOver([row]);
    const empty = await controllerOver([]);

    const wrongTenant = await responseOf(() => owned.findOne(DEPT, tenantB));
    const unknownId = await responseOf(() => empty.findOne(DEPT, tenantA));

    expect(wrongTenant.status).toBe(404);
    expect(wrongTenant).toEqual(unknownId);
    // The owner still reads it: the refusal is scope, not a broken route.
    await expect(owned.findOne(DEPT, tenantA)).resolves.toEqual(row);
  });

  it('role-title confusion: a head-of-department title cannot create or delete', () => {
    // Feature 13 FR-002 / US-13.1: authority is the capability granted at the
    // caller leaf; no handler is gated by a role title (HOD or otherwise).
    const capabilityOf = (method: keyof DepartmentsController): string =>
      Reflect.getMetadata(
        DEPARTMENT_CAPABILITY_KEY,
        DepartmentsController.prototype[method],
      );

    for (const method of [
      'create',
      'createBulk',
      'update',
      'remove',
    ] as const) {
      expect(capabilityOf(method)).toBe('department.manage');
      expect(
        Reflect.getMetadata(ROLES_KEY, DepartmentsController.prototype[method]),
      ).toBeUndefined();
    }
    expect(capabilityOf('findAll')).toBe('department.read');
    expect(capabilityOf('findOne')).toBe('department.read');
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toBeUndefined();
  });

  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const joined = manifestEvidence([
      ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
      ...DEPARTMENT_CONTROLLER_MANIFEST,
    ]);
    expect(joined.every((e) => e.current_digest === e.reviewed_digest)).toBe(
      true,
    );

    const [verdict] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      joined,
      DEPARTMENT_DECIDED_REGISTER,
    );
    const missing = verdict.reasons
      .filter((r) => r.code === 'MISSING_ADVERSE_CATEGORY')
      .map((r) => r.subject);
    // The controller cases clear role-title confusion...
    expect(missing).not.toContain('role-title confusion');
    expect(missing).not.toContain('wrong tenant');
    // ...but the row is still never EVIDENCED while categories are missing.
    expect(verdict.verdict).toBe('APPLICABILITY_PENDING');
    expect(missing).toContain('sibling school');

    // A manifest of only 403/404 tests is DENIAL_ONLY_EVIDENCE, never EVIDENCED.
    const denialOnly = manifestEvidence(
      [
        ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
        ...DEPARTMENT_CONTROLLER_MANIFEST,
      ].filter((e) => e.asserted_outcome === 'DENIED'),
    );
    const [denied] = assertDepartmentAcceptance(
      [DEPARTMENT_EXEMPLAR_ROW],
      denialOnly,
      DEPARTMENT_DECIDED_REGISTER,
    );
    expect(denied.verdict).not.toBe('EVIDENCED');
    expect(denied.reasons.map((r) => r.code)).toEqual(
      expect.arrayContaining(['DENIAL_ONLY_EVIDENCE', 'MISSING_SUCCESS_PATH']),
    );
  });
});

describe('department policy joined journey', () => {
  it('BP-BLUEPRINT-0160-AC-001: An existing department screen/table or job title cannot enable', async () => {
    const service = {
      findAll: jest.fn().mockResolvedValue({ data: [] }),
      findOne: jest.fn().mockResolvedValue({ id: 'dept-x' }),
      create: jest.fn().mockResolvedValue({ id: 'dept-new' }),
      remove: jest.fn().mockResolvedValue({ count: 1 }),
    };
    const ctrl = new DepartmentsController(service as never);
    const proto = DepartmentsController.prototype as unknown as Record<
      string,
      (...args: unknown[]) => unknown
    >;
    // The HOD label, job title and hod_assignments row ride on the principal;
    // the grant source alone decides, at an explicit leaf.
    const grants: DepartmentCapabilityGrantSource = {
      grantsFor: jest.fn(async (_tenant: string, actor: string) =>
        actor === 'reader-1'
          ? [
              {
                capability: 'department.read' as const,
                organization_id: 'leaf-s1',
              },
            ]
          : [],
      ),
    };
    const guard = new DepartmentCapabilityGuard(new Reflector(), grants);
    const journey = async (actor: string, handler: string, args: unknown[]) => {
      const req: Record<string, unknown> = {
        user: {
          sub: actor,
          tenant_id: 'tenant-a',
          roles: ['hod', 'principal', 'admin'],
          job_title: 'Head of Counselling',
        },
      };
      const ctx = {
        getHandler: () => proto[handler],
        getClass: () => DepartmentsController,
        switchToHttp: () => ({ getRequest: () => req }),
      } as unknown as ExecutionContext;
      await guard.canActivate(ctx);
      return proto[handler].apply(ctrl, [...args, req]);
    };

    // HOD of a real department, no grant: every route denied, no service call.
    for (const [handler, args] of [
      ['findAll', [{}]],
      ['findOne', ['dept-x']],
      ['create', [{ name: 'Health', school_id: 'leaf-s1' }]],
      ['remove', ['dept-x']],
    ] as const) {
      await expect(journey('hod-1', handler, [...args])).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
    }
    expect(service.findAll).not.toHaveBeenCalled();
    expect(service.findOne).not.toHaveBeenCalled();
    expect(service.create).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();

    // department.read at leaf S1 reads S1 only and never implies manage.
    await journey('reader-1', 'findOne', ['dept-x']);
    expect(service.findOne).toHaveBeenCalledWith('dept-x', {
      tenantId: 'tenant-a',
      organizationIds: ['leaf-s1'],
      actorUserId: 'reader-1',
    });
    await expect(
      journey('reader-1', 'create', [
        { name: 'Library', school_id: 'leaf-s1' },
      ]),
    ).rejects.toMatchObject({ code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED });
    expect(service.create).not.toHaveBeenCalled();
  });

  const HANDLERS = [
    'create',
    'createBulk',
    'findAll',
    'findOne',
    'update',
    'remove',
    'getStats',
  ] as const;
  const proto = DepartmentsController.prototype as unknown as Record<
    string,
    (...args: unknown[]) => unknown
  >;
  const ctxOf = (handler: string, req: Record<string, unknown>) =>
    ({
      getHandler: () => proto[handler],
      getClass: () => DepartmentsController,
      switchToHttp: () => ({ getRequest: () => req }),
    }) as unknown as ExecutionContext;

  it('FR-003: a compiled-in handler in a release-restricted runtime is denied before the capability guard', async () => {
    // Declared guard order: the release-profile check runs first.
    const order: unknown[] =
      Reflect.getMetadata(GUARDS_METADATA, DepartmentsController) ?? [];
    expect(order.indexOf(DepartmentReleaseProfileGuard)).toBe(0);
    expect(order.indexOf(DepartmentReleaseProfileGuard)).toBeLessThan(
      order.indexOf(DepartmentCapabilityGuard),
    );

    const grantsFor = jest.fn(async () => [
      { capability: 'department.read' as const, organization_id: 'leaf-s1' },
      { capability: 'department.manage' as const, organization_id: 'leaf-s1' },
    ]);
    const release = new DepartmentReleaseProfileGuard(new Reflector(), {
      NODE_ENV: 'production',
    });
    const capability = new DepartmentCapabilityGuard(new Reflector(), {
      grantsFor,
    });
    const bodies = new Set<string>();
    for (const handler of HANDLERS) {
      const req = {
        user: { sub: 'admin-1', tenant_id: 'tenant-a', roles: ['admin'] },
        params: { id: 'dept-x' },
      };
      const ctx = ctxOf(handler, req);
      let thrown: unknown;
      try {
        release.canActivate(ctx);
        await capability.canActivate(ctx);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(DomainException);
      const exception = thrown as DomainException;
      expect(exception.getStatus()).toBe(404);
      expect(exception.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
      bodies.add(JSON.stringify(exception.getResponse()));
      expect(req).not.toHaveProperty('departmentScope');
    }
    // Byte-identical for every operation, and no grant lookup (domain read).
    expect(bodies.size).toBe(1);
    expect(grantsFor).not.toHaveBeenCalled();
  });

  it('FR-003: development and test runtimes keep the routes behind the capability guard', () => {
    const release = new DepartmentReleaseProfileGuard(new Reflector(), {
      NODE_ENV: 'test',
    });
    for (const handler of HANDLERS) {
      expect(release.canActivate(ctxOf(handler, {}))).toBe(true);
    }
  });

  it('US-13.1: an HOD label, hod_assignments row, membership or delegation for a real department grants no route', async () => {
    const service = {
      findOne: jest.fn(),
      update: jest.fn(),
      remove: jest.fn(),
    };
    const guard = new DepartmentCapabilityGuard(new Reflector(), {
      grantsFor: async () => [],
    });
    const req = {
      user: {
        sub: 'hod-1',
        tenant_id: 'tenant-a',
        roles: ['hod'],
        hod_assignments: [{ department_id: 'dept-x' }],
        staff_departments: [{ department_id: 'dept-x' }],
        department_delegations: [
          { department_id: 'dept-x', is_active: true, end_date: null },
        ],
      },
      params: { id: 'dept-x' },
      body: { department_id: 'dept-x', delegation_id: 'del-1' },
    };
    const ctrl = new DepartmentsController(service as never);
    for (const handler of ['findOne', 'update', 'remove'] as const) {
      const journey = async () => {
        await guard.canActivate(ctxOf(handler, req));
        return proto[handler].apply(ctrl, ['dept-x', {}, req]);
      };
      await expect(journey()).rejects.toMatchObject({
        code: ErrorCode.DEPARTMENT_CAPABILITY_REQUIRED,
      });
    }
    expect(service.findOne).not.toHaveBeenCalled();
    expect(service.update).not.toHaveBeenCalled();
    expect(service.remove).not.toHaveBeenCalled();
  });
});
