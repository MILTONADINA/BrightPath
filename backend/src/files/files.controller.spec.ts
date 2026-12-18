import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { FilesController } from './files.controller';
import { FilesManagementController } from './files-management.controller';
import { FilesService } from './files.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { FilesReadService } from './usage/files-read.service';
import { FilesUseProfileGuard } from './usage/files-use-profile.guard';
import type { Request } from 'express';
import { ConfirmUploadDto, FileCategory, RequestUploadUrlDto } from './dto';

describe('FilesController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: FilesController & FilesManagementController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [FilesController, FilesManagementController],
      providers: [
        { provide: FilesService, useValue: {} },
        { provide: FilesReadService, useValue: { envelope: jest.fn() } },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FilesUseProfileGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const _baseCtrl = module.get<FilesController>(FilesController);
    const _mgmtCtrl = module.get<FilesManagementController>(
      FilesManagementController,
    );
    controller = Object.assign(
      Object.create(null),
      _baseCtrl,
      _mgmtCtrl,
    ) as any;
    for (const ctrl of [_baseCtrl, _mgmtCtrl]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should have upload and list methods defined', () => {
    const methods = Object.getOwnPropertyNames(controller);
    expect(methods.length).toBeGreaterThan(1);
  });

  // ========== TENANT AND ACTOR FAIL CLOSED ==========
  // Upload, confirm and delete resolve the tenant (403) and then the acting
  // subject (401) before FilesService (service_role Prisma + storage). The
  // legacy getFile absent-tenant/subject case is proven below in
  // 'refuses before any read when the tenant or subject is absent'.
  describe('tenant and actor fail closed', () => {
    let filesCtrl: FilesController;
    let mgmtCtrl: FilesManagementController;
    let svc: {
      requestUploadUrl: jest.Mock;
      confirmUpload: jest.Mock;
      deleteFile: jest.Mock;
    };
    const fileId = '00000000-0000-4000-8000-000000000001';
    const uploadDto: RequestUploadUrlDto = {
      filename: 'a.pdf',
      mimeType: 'application/pdf',
      fileSize: 10,
      category: FileCategory.DOCUMENT,
    };
    const confirmDto: ConfirmUploadDto = {
      intentId: '00000000-0000-4000-8000-000000000002',
      category: FileCategory.DOCUMENT,
    };

    beforeEach(async () => {
      svc = {
        requestUploadUrl: jest.fn(),
        confirmUpload: jest.fn(),
        deleteFile: jest.fn(),
      };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesController, FilesManagementController],
        providers: [
          { provide: FilesService, useValue: svc },
          { provide: FilesReadService, useValue: { envelope: jest.fn() } },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FilesUseProfileGuard)
        .useValue({ canActivate: () => true })
        .compile();
      filesCtrl = module.get(FilesController);
      mgmtCtrl = module.get(FilesManagementController);
    });

    const routes: Array<[string, (r: Request) => Promise<unknown>]> = [
      ['requestUploadUrl', (r) => filesCtrl.requestUploadUrl(uploadDto, r)],
      ['confirmUpload', (r) => filesCtrl.confirmUpload(confirmDto, r)],
      ['deleteFile', (r) => mgmtCtrl.deleteFile(fileId, r)],
    ];
    const noServiceCall = () => {
      expect(svc.requestUploadUrl).not.toHaveBeenCalled();
      expect(svc.confirmUpload).not.toHaveBeenCalled();
      expect(svc.deleteFile).not.toHaveBeenCalled();
    };

    it.each(routes)(
      '%s — user absent is 403 Tenant context required',
      async (_r, call) => {
        await expect(call({} as Partial<Request> as Request)).rejects.toThrow(
          new ForbiddenException('Tenant context required'),
        );
        noServiceCall();
      },
    );

    it.each(routes)(
      '%s — falsy tenant/sub is 403 Tenant context required',
      async (_r, call) => {
        await expect(
          call({ user: { sub: '', userId: '', tenant_id: '' } } as Request),
        ).rejects.toThrow(new ForbiddenException('Tenant context required'));
        noServiceCall();
      },
    );

    it.each(routes)(
      '%s — tenant present but no subject is 401 Authenticated actor required',
      async (_r, call) => {
        await expect(
          call({ user: { sub: '', userId: '', tenant_id: 't1' } } as Request),
        ).rejects.toThrow(
          new UnauthorizedException('Authenticated actor required'),
        );
        noServiceCall();
      },
    );

    it('deleteFile forwards the caller tenant and subject', async () => {
      await mgmtCtrl.deleteFile(fileId, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.deleteFile).toHaveBeenCalledWith(fileId, 't1', 'u1');
    });

    it('confirmUpload without client metadata forwards unknown / octet-stream / 0', async () => {
      svc.confirmUpload.mockResolvedValue({
        id: 'f1',
        lifecycleState: 'QUARANTINED',
      });
      await filesCtrl.confirmUpload(confirmDto, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.confirmUpload).toHaveBeenCalledWith(
        confirmDto,
        't1',
        'u1',
        'unknown',
        'application/octet-stream',
        0,
      );
    });

    it('confirmUpload forwards the client file name, type and size when sent', async () => {
      svc.confirmUpload.mockResolvedValue({
        id: 'f1',
        lifecycleState: 'QUARANTINED',
      });
      const named: ConfirmUploadDto = {
        ...confirmDto,
        fileName: 'simple-file.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 42,
      };
      await filesCtrl.confirmUpload(named, {
        user: { sub: 'u1', userId: 'u1', tenant_id: 't1' },
      } as Request);
      expect(svc.confirmUpload).toHaveBeenCalledWith(
        named,
        't1',
        'u1',
        'simple-file.pdf',
        'application/pdf',
        42,
      );
    });
  });

  // === getFile forwards caller identity for IDOR ownership scoping ===
  describe('getFile — caller scoping (IDOR)', () => {
    let mgmt: FilesManagementController;
    let svc: { getFile: jest.Mock };
    // Feature 15 delta (2): GET /files/:id is the FR-010 read envelope served
    // by FilesReadService under the caller's tenant + subject (file.read is
    // checked on the record there), never a role-list lookup.
    let reads: { envelope: jest.Mock };

    beforeEach(async () => {
      svc = { getFile: jest.fn().mockResolvedValue({ id: 'f1' }) };
      reads = { envelope: jest.fn().mockResolvedValue({ mode: 'PROXY' }) };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesManagementController],
        providers: [
          { provide: FilesService, useValue: svc },
          { provide: FilesReadService, useValue: reads },
        ],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FilesUseProfileGuard)
        .useValue({ canActivate: () => true })
        .compile();
      mgmt = module.get(FilesManagementController);
    });

    it('forwards the caller tenant + subject (never role titles) to the read envelope', async () => {
      await mgmt.getFile('f1', {
        user: { sub: 'parent-7', tenant_id: 't1' },
        userRoles: ['parent', 'security'],
        authorizedRoles: ['parent'],
      } as any);
      expect(reads.envelope).toHaveBeenCalledWith(
        'f1',
        { variant: 'original' },
        { tenantId: 't1', userId: 'parent-7' },
      );
      expect(svc.getFile).not.toHaveBeenCalled();
    });

    it('refuses before any read when the tenant or subject is absent', async () => {
      await expect(
        mgmt.getFile('f1', { user: { sub: 'u1' } } as any),
      ).rejects.toBeInstanceOf(ForbiddenException);
      await expect(
        mgmt.getFile('f1', { user: { tenant_id: 't1' } } as any),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(reads.envelope).not.toHaveBeenCalled();
    });
  });

  // Feature 73 FR-008/FR-009, BP-BLUEPRINT-0446-AC-001 (D4 anchor).
  describe('confirm quarantine boundary', () => {
    let filesCtrl: FilesController;
    let svc: { confirmUpload: jest.Mock };
    const req = { user: { sub: 'u1', tenant_id: 't1' } } as any;
    const dto = { path: 't1/document/2026/a.pdf', category: 'document' } as any;
    const base = {
      id: 'f1',
      tenantId: 't1',
      path: 't1/document/2026/a.pdf',
      filename: 'a.pdf',
      mimeType: 'application/pdf',
      fileSize: 10,
      category: 'document',
      url: '',
      uploadedBy: 'u1',
      createdAt: '2026-11-12T00:00:00.000Z',
      deletedAt: null,
    };

    beforeEach(async () => {
      svc = { confirmUpload: jest.fn() };
      const module: TestingModule = await Test.createTestingModule({
        controllers: [FilesController],
        providers: [{ provide: FilesService, useValue: svc }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(FilesUseProfileGuard)
        .useValue({ canActivate: () => true })
        .compile();
      filesCtrl = module.get(FilesController);
    });

    it('FilesController confirmUpload returns a quarantined state and never a usable one', async () => {
      svc.confirmUpload.mockResolvedValueOnce({
        ...base,
        lifecycleState: 'QUARANTINED',
        // Even if a read capability leaked into the service result, the
        // confirmation response never carries one.
        signedUrl: 'https://storage.example/sign/x',
        residualLifetimeSeconds: 3600,
        expiresAt: '2026-11-12T01:00:00.000Z',
      });
      const out = await filesCtrl.confirmUpload(dto, req);
      expect(out.lifecycleState).toBe('QUARANTINED');
      expect(out.signedUrl).toBeUndefined();
      expect(out.residualLifetimeSeconds).toBeNull();
      expect(out.expiresAt).toBeNull();

      // A capability replay that finds the row already promoted is refused,
      // never reported as USABLE.
      svc.confirmUpload.mockResolvedValueOnce({
        ...base,
        lifecycleState: 'USABLE',
      });
      await expect(filesCtrl.confirmUpload(dto, req)).rejects.toMatchObject({
        code: 'FILE.LIFECYCLE.NOT_USABLE',
      });
    });
  });
});
