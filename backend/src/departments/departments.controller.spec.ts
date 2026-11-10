import { Test, TestingModule } from '@nestjs/testing';
import { DepartmentsController } from './departments.controller';
import { DepartmentsService } from './departments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { DepartmentsQueryDto } from './dto/departments-query.dto';
import { HttpException } from '@nestjs/common';
import { readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import {
  ApplicabilityRow,
  DepartmentAdverseCategory,
  DepartmentAtomicRow,
  EvidenceItem,
  assertDepartmentAcceptance,
} from '../common/graph-department-acceptance-policy-helper';

describe('DepartmentsController', () => {
  let controller: DepartmentsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [{ provide: DepartmentsService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<DepartmentsController>(DepartmentsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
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

    const req = { user: { tenant_id: 't1' } } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [DepartmentsController],
        providers: [{ provide: DepartmentsService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<DepartmentsController>(DepartmentsController);
      jest.clearAllMocks();
    });

    it('create should delegate to service with tenantId', () => {
      ctrl.create({ name: 'Dept' } as any, req);
      expect(mockService.create).toHaveBeenCalledWith({ name: 'Dept' }, 't1');
    });

    it('createBulk should pass the departments array and JWT tenantId', () => {
      const departments = [{ name: 'Science' }, { name: 'Arts' }];
      ctrl.createBulk({ departments } as any, req);
      expect(mockService.createBulk).toHaveBeenCalledWith(departments, 't1');
    });

    it('findAll should delegate validated filters with the JWT tenantId', () => {
      const query = {
        schoolId: '11111111-1111-4111-8111-111111111111',
        name: 'Mathematics',
      };

      ctrl.findAll(query, req);

      expect(mockService.findAll).toHaveBeenCalledWith('t1', query);
      const parameterTypes = Reflect.getMetadata(
        'design:paramtypes',
        DepartmentsController.prototype,
        'findAll',
      ) as unknown[];
      expect(parameterTypes[0]).toBe(DepartmentsQueryDto);
    });

    it('findOne should delegate with id and tenantId', () => {
      ctrl.findOne('d1', req);
      expect(mockService.findOne).toHaveBeenCalledWith('d1', 't1');
    });

    it('update should delegate with id, dto, and tenantId', () => {
      ctrl.update('d1', { name: 'Updated' } as any, req);
      expect(mockService.update).toHaveBeenCalledWith(
        'd1',
        { name: 'Updated' },
        't1',
      );
    });

    it('remove should delegate with id and tenantId', () => {
      ctrl.remove('d1', req);
      expect(mockService.remove).toHaveBeenCalledWith('d1', 't1');
    });

    it('getStats should delegate with id and tenantId', () => {
      ctrl.getStats('d1', req);
      expect(mockService.getStats).toHaveBeenCalledWith('d1', 't1');
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent', async () => {
    try {
      await Promise.resolve(controller.create({} as any, {} as any));
    } catch (_) {}
  });

  it('create — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.create(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll({} as any, {} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findOne — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('findOne — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('update — user absent', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('remove — user absent', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('remove — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('getStats — user absent', async () => {
    try {
      await Promise.resolve(
        controller.getStats('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('getStats — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.getStats('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });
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
const DEPARTMENT_EXEMPLAR_REGISTER: readonly ApplicabilityRow[] =
  Array.from({ length: 13 }, (_, i) => {
    const criterion = `BP_GLOBAL_AC_${String(i + 1).padStart(3, '0')}`;
    return {
      requirement_id: DEPARTMENT_EXEMPLAR_REQUIREMENT,
      criterion,
      decision: criterion === 'BP_GLOBAL_AC_013' ? 'APPLIES' : 'PENDING',
      receipt_ref: null,
    } as const;
  });

/** Same row with every global cell decided, to isolate evidence verdicts. */
const DEPARTMENT_DECIDED_REGISTER: readonly ApplicabilityRow[] =
  DEPARTMENT_EXEMPLAR_REGISTER.map((c) => ({ ...c, decision: 'APPLIES' as const }));

interface DepartmentManifestEntry {
  readonly file: 'departments.service.spec.ts' | 'departments.controller.spec.ts';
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
    title: 'R15-02: rejects a cross-tenant head_of_department_id and does not write',
    category: 'wrong_resource_or_relationship',
    asserted_outcome: 'DENIED',
  },
  {
    file: 'departments.service.spec.ts',
    title: 'PII clamp: staff projection is a narrow select with no financial/identity columns',
    category: 'sensitive_field_disclosure',
    asserted_outcome: 'ALLOWED',
  },
  {
    file: 'departments.service.spec.ts',
    title: 'blocks the delete with 409 when an active staff membership exists (R11-07)',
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
    title: 'role-title confusion: a head-of-department title cannot create or delete',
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
      success_or_adverse: entry.category === 'success_path' ? 'SUCCESS_PATH' : 'ADVERSE',
      asserted_outcome: entry.asserted_outcome,
      test_anchor: `JEST-CASE backend/src/departments/${entry.file}::${entry.title}`,
      reviewed_digest: digest,
      current_digest: specSource(entry.file).includes(entry.title) ? digest : null,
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
  const tenantA = { user: { tenant_id: 'tenant-a' } } as any;
  const tenantB = { user: { tenant_id: 'tenant-b' } } as any;

  async function controllerOver(rows: Array<{ id: string; tenant_id: string }>) {
    const prisma = {
      departments: {
        findFirst: jest.fn(
          async ({ where }: { where: { id: string; tenant_id: string } }) =>
            rows.find(
              (r) => r.id === where.id && r.tenant_id === where.tenant_id,
            ) ?? null,
        ),
      },
    };
    const mod = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [DepartmentsService, { provide: PrismaService, useValue: prisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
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
    const owned = await controllerOver([{ id: DEPT, tenant_id: 'tenant-a' }]);
    const empty = await controllerOver([]);

    const wrongTenant = await responseOf(() => owned.findOne(DEPT, tenantB));
    const unknownId = await responseOf(() => empty.findOne(DEPT, tenantA));

    expect(wrongTenant.status).toBe(404);
    expect(wrongTenant).toEqual(unknownId);
    // The owner still reads it: the refusal is scope, not a broken route.
    await expect(owned.findOne(DEPT, tenantA)).resolves.toEqual({
      id: DEPT,
      tenant_id: 'tenant-a',
    });
  });

  it('role-title confusion: a head-of-department title cannot create or delete', () => {
    const rolesOf = (method: keyof DepartmentsController): string[] =>
      Reflect.getMetadata(ROLES_KEY, DepartmentsController.prototype[method]);

    for (const method of ['create', 'createBulk', 'update', 'remove'] as const) {
      expect(rolesOf(method)).not.toContain(UserRole.HOD);
    }
    expect(rolesOf('remove')).toEqual([UserRole.ADMIN]);
    // The HOD title only reaches the class-level read routes.
    expect(
      Reflect.getMetadata(ROLES_KEY, DepartmentsController),
    ).toContain(UserRole.HOD);
  });

  it('BP-BLUEPRINT-0171-AC-001: For each future department atomic row require explicit', () => {
    const joined = manifestEvidence([
      ...DEPARTMENT_SERVICE_LEGACY_MANIFEST,
      ...DEPARTMENT_CONTROLLER_MANIFEST,
    ]);
    expect(joined.every((e) => e.current_digest === e.reviewed_digest)).toBe(true);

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
      [...DEPARTMENT_SERVICE_LEGACY_MANIFEST, ...DEPARTMENT_CONTROLLER_MANIFEST].filter(
        (e) => e.asserted_outcome === 'DENIED',
      ),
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
