import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { AssetInventoryController } from './asset-inventory.controller';
import { AssetInventoryService } from './asset-inventory.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { AssetApprovalDeclarationDto } from './dto/asset-policy-versions.dto';

describe('AssetInventoryController', () => {
  let controller: AssetInventoryController;

  const mockInventoryService = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetInventoryController],
      providers: [
        { provide: AssetInventoryService, useValue: mockInventoryService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetInventoryController>(AssetInventoryController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: { user: { sub: string } } = { user: { sub: 'u1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('forwards userId to the service', async () => {
      const page = {
        data: [{ id: 'inv-1' }],
        meta: { page: 2, limit: 50, total: 51, hasMore: false },
      };
      const query = { page: 2, limit: 50, search: 'paper' };
      mockInventoryService.list.mockResolvedValue(page);
      const result = await controller.list(query, req);
      expect(mockInventoryService.list).toHaveBeenCalledWith('u1', query);
      expect(result).toEqual(page);
    });
  });

  describe('create', () => {
    it('forwards body and userId to the service', async () => {
      mockInventoryService.create.mockResolvedValue({ id: 'inv-1' });
      const body = { item_name: 'Paper', quantity: 5 };
      const result = await controller.create(body, req);
      expect(mockInventoryService.create).toHaveBeenCalledWith(body, 'u1');
      expect(result).toEqual({ id: 'inv-1' });
    });
  });

  describe('update', () => {
    it('forwards id, body, and userId to the service', async () => {
      mockInventoryService.update.mockResolvedValue({
        id: 'inv-1',
        quantity: 9,
      });
      const body = { quantity: 9 };
      const result = await controller.update('inv-1', body, req);
      expect(mockInventoryService.update).toHaveBeenCalledWith(
        'inv-1',
        body,
        'u1',
      );
      expect(result).toEqual({ id: 'inv-1', quantity: 9 });
    });
  });

  describe('remove', () => {
    it('forwards id and userId to the service', async () => {
      mockInventoryService.remove.mockResolvedValue(undefined);
      const result = await controller.remove('inv-1', req);
      expect(mockInventoryService.remove).toHaveBeenCalledWith('inv-1', 'u1');
      expect(result).toBeUndefined();
    });
  });
});

// ===================================================================
// Feature 59 D4 anchor (FR-016). TOP-LEVEL so the Jest fullName equals the
// Test Coverage Map anchor: the real global ValidationPipe config over the
// approval-declaration DTO, then the real controller -> service path over a
// Prisma double.
// ===================================================================

it('BP-BLUEPRINT-0756-001 BP-BLUEPRINT-0756-AC-001: Approval recipe is declared per asset class', async () => {
  const TENANT = '10000000-0000-4000-8000-000000000001';
  const SCHOOL = '20000000-0000-4000-8000-000000000001';
  const ACTOR = '40000000-0000-4000-8000-000000000001';
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const recipe = {
    intent_id: '50000000-0000-4000-8000-000000000001',
    organizationId: SCHOOL,
    approverActors: ['head_teacher'],
    statuses: ['REQUESTED', 'APPROVED'],
    separationOfDuties: true,
    offlineSemantics: 'queue request offline; approve online',
    safetySemantics: 'none',
    accountingSemantics: 'capitalised above threshold',
  };
  const asDeclaration = (value: Record<string, unknown>) =>
    pipe.transform(value, {
      type: 'body',
      metatype: AssetApprovalDeclarationDto,
    }) as Promise<AssetApprovalDeclarationDto>;

  // DTO: a recipe states who approves, the statuses, separation of duties and
  // its own offline, safety and accounting semantics; none may be omitted, and
  // a declaration cannot switch a class on.
  for (const bad of [
    { approverActors: [] },
    { statuses: [] },
    { separationOfDuties: 'yes' },
    { safetySemantics: '' },
    { offlineSemantics: undefined },
    { accountingSemantics: undefined },
    { enabled: true },
  ]) {
    await expect(asDeclaration({ ...recipe, ...bad })).rejects.toBeInstanceOf(
      BadRequestException,
    );
  }

  const declarations = {
    findFirst: jest.fn(),
    aggregate: jest.fn().mockResolvedValue({ _max: { version_no: null } }),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
      Promise.resolve({ id: `decl-${String(data.class_code)}`, ...data }),
    ),
  };
  const db: Record<string, unknown> = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: SCHOOL }]),
    },
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    asset_class_approval_declarations: declarations,
    ...auditFactsFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  db.$transaction = jest.fn((fn: (tx: unknown) => unknown) => fn(db));
  const controller = new AssetPolicyVersionsController(
    new AssetPolicyVersionsService(db as unknown as PrismaService),
  );
  const req = { user: { sub: ACTOR } };

  // POST /assets/classes/ORDINARY_FURNITURE/approval-declarations
  declarations.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce(null);
  await expect(
    controller.declareApproval(
      req,
      'ORDINARY_FURNITURE',
      await asDeclaration(recipe),
    ),
  ).resolves.toMatchObject({
    declaration: { class_code: 'ORDINARY_FURNITURE', organization_id: SCHOOL },
  });

  // The same recipe under /classes/MEDICAL is refused with 422 GENERIC_REUSE.
  declarations.create.mockClear();
  declarations.findFirst
    .mockResolvedValueOnce(null)
    .mockResolvedValueOnce({ class_code: 'ORDINARY_FURNITURE' });
  await expect(
    controller.declareApproval(
      req,
      'MEDICAL',
      await asDeclaration({
        ...recipe,
        intent_id: '50000000-0000-4000-8000-000000000002',
      }),
    ),
  ).rejects.toMatchObject({
    status: 422,
    response: { code: 'ASSET.APPROVAL.GENERIC_REUSE' },
  });
  expect(declarations.create).not.toHaveBeenCalled();

  // An unknown class in the path is a 400.
  await expect(
    controller.declareApproval(req, 'GENERIC', await asDeclaration(recipe)),
  ).rejects.toBeInstanceOf(BadRequestException);

  // Contract: administrator-only, with the reuse refusal documented.
  expect(
    new Reflector().get(
      ROLES_KEY,
      AssetPolicyVersionsController.prototype.declareApproval,
    ),
  ).toEqual([UserRole.ADMIN]);
  const responses = Reflect.getMetadata(
    'swagger/apiResponse',
    AssetPolicyVersionsController.prototype.declareApproval,
  ) as Record<string, { description?: string }>;
  expect(responses['422']?.description).toContain(
    'ASSET.APPROVAL.GENERIC_REUSE',
  );
});
