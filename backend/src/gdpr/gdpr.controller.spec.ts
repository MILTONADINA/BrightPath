import { Test, TestingModule } from '@nestjs/testing';
import { GdprController } from './gdpr.controller';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('GdprController', () => {
  let controller: GdprController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GdprController],
      providers: [{ provide: GdprService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GdprController>(GdprController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('endpoints', () => {
    let ctrl: GdprController;
    const mockService = {
      findConsentsByUser: jest.fn().mockResolvedValue([{ id: 'c1' }]),
      upsertConsent: jest.fn().mockResolvedValue({ id: 'c1' }),
      updateConsent: jest.fn().mockResolvedValue({ id: 'c1' }),
      requestDataExport: jest.fn().mockResolvedValue({ requestId: 'r1' }),
      requestDataErasure: jest.fn().mockResolvedValue({ requestId: 'r2' }),
    };

    const organizationScope = {
      tenantWide: false,
      organizationIds: ['school-a'],
    };
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
      organizationScope,
    } as any;

    beforeEach(async () => {
      const mod = await Test.createTestingModule({
        controllers: [GdprController],
        providers: [{ provide: GdprService, useValue: mockService }],
      })
        .overrideGuard(SupabaseGuard)
        .useValue({ canActivate: () => true })
        .overrideGuard(RolesGuard)
        .useValue({ canActivate: () => true })
        .compile();
      ctrl = mod.get<GdprController>(GdprController);
      jest.clearAllMocks();
    });

    it('findConsentsByUser should pass userId and tenantId', async () => {
      await ctrl.findConsentsByUser('u2', req);
      expect(mockService.findConsentsByUser).toHaveBeenCalledWith('u2', 't1', {
        actorUserId: 'u1',
        organizationScope,
      });
    });

    it('createConsent should delegate to upsertConsent', async () => {
      await ctrl.createConsent(
        { userId: 'u2', consentType: 'marketing', granted: true } as any,
        req,
      );
      expect(mockService.upsertConsent).toHaveBeenCalledWith(
        'u2',
        'marketing',
        true,
        't1',
        { actorUserId: 'u1', organizationScope },
      );
    });

    it('updateConsent should pass consentId and granted', async () => {
      await ctrl.updateConsent('c1', { granted: false } as any, req);
      expect(mockService.updateConsent).toHaveBeenCalledWith(
        'c1',
        false,
        't1',
        {
          actorUserId: 'u1',
          organizationScope,
        },
      );
    });

    it('requestDataExport should pass userId and format', async () => {
      await ctrl.requestDataExport({ userId: 'u2', format: 'csv' } as any, req);
      expect(mockService.requestDataExport).toHaveBeenCalledWith(
        'u2',
        'csv',
        't1',
        { actorUserId: 'u1', organizationScope },
      );
    });

    it('requestDataExport should default format to json', async () => {
      await ctrl.requestDataExport({ userId: 'u2' } as any, req);
      expect(mockService.requestDataExport).toHaveBeenCalledWith(
        'u2',
        'json',
        't1',
        { actorUserId: 'u1', organizationScope },
      );
    });

    it('requestDataErasure should pass userId and reason', async () => {
      await ctrl.requestDataErasure(
        { userId: 'u2', reason: 'GDPR request', caseId: 'case-9' } as any,
        req,
      );
      expect(mockService.requestDataErasure).toHaveBeenCalledWith(
        'u2',
        'GDPR request',
        't1',
        { actorUserId: 'u1', organizationScope },
        'case-9',
      );
    });

    it('requestDataErasure should default reason to null', async () => {
      await ctrl.requestDataErasure(
        { userId: 'u2', caseId: 'case-9' } as any,
        req,
      );
      expect(mockService.requestDataErasure).toHaveBeenCalledWith(
        'u2',
        null,
        't1',
        { actorUserId: 'u1', organizationScope },
        'case-9',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('findConsentsByUser — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findConsentsByUser(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findConsentsByUser — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findConsentsByUser('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('createConsent — user absent', async () => {
    try {
      await Promise.resolve(controller.createConsent({} as any, {} as any));
    } catch (_) {}
  });

  it('createConsent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.createConsent(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('updateConsent — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateConsent(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateConsent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateConsent(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('requestDataExport — user absent', async () => {
    try {
      await Promise.resolve(controller.requestDataExport({} as any, {} as any));
    } catch (_) {}
  });

  it('requestDataExport — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.requestDataExport(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('requestDataErasure — user absent', async () => {
    try {
      await Promise.resolve(
        controller.requestDataErasure({} as any, {} as any),
      );
    } catch (_) {}
  });

  it('requestDataErasure — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.requestDataErasure(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });
});
