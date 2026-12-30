import { auditFactsFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AssetPolicyVersionsService } from './asset-policy-versions.service';
import { AssetPolicyVersionsController } from './asset-policy-versions.controller';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import {
  AssetApprovalDeclarationDto,
  AssetPolicyListQueryDto,
  AssetPolicyVersionDto,
} from './dto/asset-policy-versions.dto';

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const CATEGORY = 'cat-1';
const ADMIN = 'admin-1';
const req = { user: { sub: ADMIN } };

const versionDto = (over: Partial<AssetPolicyVersionDto> = {}) =>
  Object.assign(new AssetPolicyVersionDto(), {
    intent_id: 'intent-policy-01',
    organizationId: SCHOOL,
    measureUnit: 'each',
    valuationCurrency: 'ZAR',
    maintenanceRule: 'annual-inspection',
    dataClass: 'business-record',
    accountingPolicyRef: 'ACC-2026-1',
    effectiveFrom: '2026-01-01',
    ...over,
  });

const declarationDto = (over: Partial<AssetApprovalDeclarationDto> = {}) =>
  Object.assign(new AssetApprovalDeclarationDto(), {
    intent_id: 'intent-declare-01',
    organizationId: SCHOOL,
    approverActors: ['admin', 'principal'],
    statuses: ['requested', 'approved'],
    separationOfDuties: true,
    offlineSemantics: 'Online only; no queued approvals.',
    safetySemantics: 'Cold chain and expiry checked at issue.',
    accountingSemantics: 'Expensed on issue.',
    ...over,
  });

describe('FR-002/FR-013 asset policy versions and approval declarations', () => {
  let controller: AssetPolicyVersionsController;
  const prisma = {
    profiles: { findUnique: jest.fn() },
    user_roles: { findMany: jest.fn() },
    organizations: { findFirst: jest.fn() },
    asset_categories: { findFirst: jest.fn() },
    asset_class_policy_versions: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    asset_class_approval_declarations: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      aggregate: jest.fn(),
      create: jest.fn(),
    },
    ...auditFactsFake(),
    audit_logs: { create: jest.fn() },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation(
      (fn: (tx: typeof prisma) => unknown) => fn(prisma),
    );
    prisma.profiles.findUnique.mockResolvedValue({ tenant_id: TENANT });
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: SCHOOL },
    ]);
    prisma.organizations.findFirst.mockResolvedValue({ id: SCHOOL });
    prisma.asset_categories.findFirst.mockResolvedValue({
      id: CATEGORY,
      organization_id: null,
      asset_class_code: 'ORDINARY_FURNITURE',
    });
    prisma.asset_class_policy_versions.findFirst.mockResolvedValue(null);
    prisma.asset_class_policy_versions.aggregate.mockResolvedValue({
      _max: { version_no: null },
    });
    prisma.asset_class_policy_versions.create.mockImplementation(
      ({ data }: { data: object }) => Promise.resolve({ id: 'v-1', ...data }),
    );
    prisma.asset_class_approval_declarations.findFirst.mockResolvedValue(null);
    prisma.asset_class_approval_declarations.aggregate.mockResolvedValue({
      _max: { version_no: null },
    });
    prisma.asset_class_approval_declarations.create.mockImplementation(
      ({ data }: { data: object }) => Promise.resolve({ id: 'd-1', ...data }),
    );
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetPolicyVersionsController],
      providers: [
        AssetPolicyVersionsService,
        { provide: PrismaService, useValue: prisma },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssetPolicyVersionsController);
  });

  describe('FR-002 BP-BLUEPRINT-0750-001: immutable policy versions', () => {
    it('publishes version 1, then the next number, with an audit row in the same transaction', async () => {
      const first = await controller.publishVersion(
        req,
        CATEGORY,
        versionDto(),
      );
      expect(first).toMatchObject({
        replayed: false,
        version: { version_no: 1, class_code: 'ORDINARY_FURNITURE' },
      });
      prisma.asset_class_policy_versions.aggregate.mockResolvedValue({
        _max: { version_no: 4 },
      });
      const next = await controller.publishVersion(
        req,
        CATEGORY,
        versionDto({
          intent_id: 'intent-policy-02',
          effectiveFrom: '2027-01-01',
        }),
      );
      expect(next.version.version_no).toBe(5);
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(2);
      expect(prisma.audit_logs.create.mock.calls[0][0].data).toMatchObject({
        tenant_id: TENANT,
        school_id: SCHOOL,
        user_id: ADMIN,
      });
    });

    it('refuses a window that overlaps an earlier version (409 ASSET.POLICY.OVERLAP) and writes nothing', async () => {
      prisma.asset_class_policy_versions.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ id: 'earlier' });
      await expect(
        controller.publishVersion(req, CATEGORY, versionDto()),
      ).rejects.toMatchObject({ response: { code: 'ASSET.POLICY.OVERLAP' } });
      expect(prisma.asset_class_policy_versions.create).not.toHaveBeenCalled();
    });

    it('maps the database overlap trigger to the same 409 when two publishes race', async () => {
      prisma.asset_class_policy_versions.create.mockRejectedValue(
        new Error('ASSET.POLICY.OVERLAP: another version already covers part'),
      );
      await expect(
        controller.publishVersion(req, CATEGORY, versionDto()),
      ).rejects.toMatchObject({ response: { code: 'ASSET.POLICY.OVERLAP' } });
    });

    it('replays the same intent and refuses a changed body (409)', async () => {
      await controller.publishVersion(req, CATEGORY, versionDto());
      const stored =
        prisma.asset_class_policy_versions.create.mock.calls[0][0].data;
      prisma.asset_class_policy_versions.findFirst.mockResolvedValue({
        id: 'v-1',
        ...stored,
      });
      expect(
        await controller.publishVersion(req, CATEGORY, versionDto()),
      ).toMatchObject({ replayed: true });
      await expect(
        controller.publishVersion(
          req,
          CATEGORY,
          versionDto({ measureUnit: 'box' }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      expect(prisma.asset_class_policy_versions.create).toHaveBeenCalledTimes(
        1,
      );
    });

    it.each(['MEDICAL', 'HAZARDOUS', null])(
      'refuses to publish for class %s (ASSET.CLASS.NOT_ENABLED)',
      async (cls) => {
        prisma.asset_categories.findFirst.mockResolvedValue({
          id: CATEGORY,
          organization_id: null,
          asset_class_code: cls,
        });
        await expect(
          controller.publishVersion(req, CATEGORY, versionDto()),
        ).rejects.toMatchObject({
          response: { code: 'ASSET.CLASS.NOT_ENABLED' },
        });
        expect(
          prisma.asset_class_policy_versions.create,
        ).not.toHaveBeenCalled();
      },
    );

    it('is tenant and school scoped: 404 for a foreign category, 403 for another school or no grant', async () => {
      prisma.asset_categories.findFirst.mockResolvedValue(null);
      await expect(
        controller.publishVersion(req, CATEGORY, versionDto()),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.asset_categories.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { id: CATEGORY, tenant_id: TENANT } }),
      );
      prisma.asset_categories.findFirst.mockResolvedValue({
        id: CATEGORY,
        organization_id: 'school-b',
        asset_class_code: 'ORDINARY_FURNITURE',
      });
      await expect(
        controller.publishVersion(req, CATEGORY, versionDto()),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        controller.publishVersion(
          req,
          CATEGORY,
          versionDto({ organizationId: 'school-b' }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      prisma.user_roles.findMany.mockResolvedValue([
        { role: 'teacher', organization_id: SCHOOL },
      ]);
      await expect(
        controller.publishVersion(req, CATEGORY, versionDto()),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('refuses a body missing a policy field, an unknown field (depreciation_rate) and a bad currency', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      const meta = { type: 'body' as const, metatype: AssetPolicyVersionDto };
      const ok = {
        intent_id: '6f1b8f5e-0c53-4c0e-8a53-0d2f4f9c7a10',
        organizationId: '2f1b8f5e-0c53-4c0e-8a53-0d2f4f9c7a10',
        measureUnit: 'each',
        valuationCurrency: 'zar',
        maintenanceRule: 'annual',
        dataClass: 'business-record',
        accountingPolicyRef: 'ACC-1',
        effectiveFrom: '2026-01-01',
      };
      await expect(pipe.transform(ok, meta)).resolves.toMatchObject({
        valuationCurrency: 'ZAR',
      });
      const { accountingPolicyRef: _omit, ...missing } = ok;
      await expect(pipe.transform(missing, meta)).rejects.toBeInstanceOf(
        BadRequestException,
      );
      await expect(
        pipe.transform({ ...ok, depreciation_rate: '10' }, meta),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        pipe.transform({ ...ok, valuationCurrency: 'ZZZ' }, meta),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('lists versions by keyset, at most 100, inside the caller schools', async () => {
      prisma.asset_class_policy_versions.findMany.mockResolvedValue([
        { id: 'a', version_no: 1 },
        { id: 'b', version_no: 2 },
        { id: 'c', version_no: 3 },
      ]);
      const query = Object.assign(new AssetPolicyListQueryDto(), {
        limit: 2,
        afterVersion: 0,
      });
      const page = await controller.listVersions(req, CATEGORY, query);
      expect(page.data).toHaveLength(2);
      expect(page.meta).toEqual({
        limit: 2,
        hasMore: true,
        nextAfterVersion: 2,
      });
      expect(
        prisma.asset_class_policy_versions.findMany.mock.calls[0][0],
      ).toMatchObject({
        take: 3,
        where: {
          tenant_id: TENANT,
          category_id: CATEGORY,
          organization_id: { in: [SCHOOL] },
          version_no: { gt: 0 },
        },
      });
    });
  });

  describe('FR-013 BP-BLUEPRINT-0756-001: approval workflow declared per asset class', () => {
    it('declares the medical recipe as version 1 with its own safety, accounting and offline semantics', async () => {
      const done = await controller.declareApproval(
        req,
        'MEDICAL',
        declarationDto(),
      );
      expect(done).toMatchObject({
        replayed: false,
        declaration: {
          class_code: 'MEDICAL',
          version_no: 1,
          separation_of_duties: true,
        },
      });
      expect(prisma.audit_logs.create).toHaveBeenCalledTimes(1);
    });

    it('rejects the furniture recipe applied to medical stock (422 ASSET.APPROVAL.GENERIC_REUSE)', async () => {
      prisma.asset_class_approval_declarations.findFirst
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce({ class_code: 'ORDINARY_FURNITURE' });
      await expect(
        controller.declareApproval(req, 'MEDICAL', declarationDto()),
      ).rejects.toMatchObject({
        response: {
          code: 'ASSET.APPROVAL.GENERIC_REUSE',
          reused_from_class: 'ORDINARY_FURNITURE',
        },
      });
      expect(
        prisma.asset_class_approval_declarations.findFirst.mock.calls[1][0]
          .where,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        class_code: { not: 'MEDICAL' },
      });
      expect(
        prisma.asset_class_approval_declarations.create,
      ).not.toHaveBeenCalled();
    });

    it('binds the recipe independent of approver order, so a reordered copy is still generic reuse', async () => {
      await controller.declareApproval(req, 'MEDICAL', declarationDto());
      await controller.declareApproval(
        req,
        'FOOD',
        declarationDto({
          intent_id: 'intent-declare-02',
          approverActors: ['principal', 'admin'],
        }),
      );
      const [a, b] =
        prisma.asset_class_approval_declarations.create.mock.calls.map(
          (c) => c[0].data.recipe_digest,
        );
      expect(a).toBe(b);
      const reuse =
        prisma.asset_class_approval_declarations.findFirst.mock.calls[3][0];
      expect(reuse.where.recipe_digest).toBe(a);
    });

    it('numbers declarations per class and school and refuses an unknown class', async () => {
      prisma.asset_class_approval_declarations.aggregate.mockResolvedValue({
        _max: { version_no: 2 },
      });
      const next = await controller.declareApproval(
        req,
        'FOOD',
        declarationDto(),
      );
      expect(next.declaration.version_no).toBe(3);
      await expect(
        controller.declareApproval(req, 'GADGETS', declarationDto()),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('refuses an incomplete declaration at the boundary', async () => {
      const pipe = new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      });
      await expect(
        pipe.transform(
          {
            intent_id: '6f1b8f5e-0c53-4c0e-8a53-0d2f4f9c7a10',
            organizationId: '2f1b8f5e-0c53-4c0e-8a53-0d2f4f9c7a10',
            approverActors: [],
            statuses: ['requested'],
            separationOfDuties: true,
            offlineSemantics: 'x',
            safetySemantics: 'x',
          },
          { type: 'body', metatype: AssetApprovalDeclarationDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('replays the same intent and refuses a changed declaration (409), and is school scoped', async () => {
      await controller.declareApproval(req, 'MEDICAL', declarationDto());
      const stored =
        prisma.asset_class_approval_declarations.create.mock.calls[0][0].data;
      prisma.asset_class_approval_declarations.findFirst.mockResolvedValue({
        id: 'd-1',
        ...stored,
      });
      expect(
        await controller.declareApproval(req, 'MEDICAL', declarationDto()),
      ).toMatchObject({ replayed: true });
      await expect(
        controller.declareApproval(
          req,
          'MEDICAL',
          declarationDto({ separationOfDuties: false }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
      });
      await expect(
        controller.declareApproval(
          req,
          'MEDICAL',
          declarationDto({ organizationId: 'school-b' }),
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });

    it('lists declarations of one class by keyset inside the caller schools', async () => {
      prisma.asset_class_approval_declarations.findMany.mockResolvedValue([
        { id: 'a', version_no: 1 },
      ]);
      const page = await controller.listApprovals(
        req,
        'MEDICAL',
        Object.assign(new AssetPolicyListQueryDto(), {}),
      );
      expect(page.meta).toEqual({
        limit: 25,
        hasMore: false,
        nextAfterVersion: null,
      });
      expect(
        prisma.asset_class_approval_declarations.findMany.mock.calls[0][0]
          .where,
      ).toMatchObject({
        tenant_id: TENANT,
        class_code: 'MEDICAL',
        organization_id: { in: [SCHOOL] },
      });
    });
  });
});
