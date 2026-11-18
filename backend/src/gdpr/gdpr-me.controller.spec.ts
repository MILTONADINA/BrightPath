import { SelfDataExportDto } from './dto/self-data-export.dto';
import { authenticatedRequestFixture } from '../../test/request-fixture';
import { SelfDataErasureDto } from './dto/self-data-erasure.dto';
import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { GdprMeController } from './gdpr-me.controller';
import { GdprService } from './gdpr.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('GdprMeController (audit #39 — subject-initiated rights)', () => {
  let controller: GdprMeController;

  const mockService = {
    requestDataExport: jest.fn().mockResolvedValue({ requestId: 'r1' }),
    requestDataErasure: jest.fn().mockResolvedValue({ requestId: 'r2' }),
    requestSelfDataErasure: jest.fn().mockResolvedValue({ requestId: 'r3' }),
  };

  const req = { user: { sub: 'subject-1', tenant_id: 't1' } } as any;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GdprMeController],
      providers: [{ provide: GdprService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GdprMeController>(GdprMeController);
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('requestMyDataExport', () => {
    it('derives userId from the JWT (never from the body)', async () => {
      await controller.requestMyDataExport({ format: 'csv' } as any, req);
      expect(mockService.requestDataExport).toHaveBeenCalledWith(
        'subject-1',
        'csv',
        't1',
      );
    });

    it('defaults format to json', async () => {
      await controller.requestMyDataExport({} as any, req);
      expect(mockService.requestDataExport).toHaveBeenCalledWith(
        'subject-1',
        'json',
        't1',
      );
    });

    it('ignores any userId smuggled into the body', async () => {
      await controller.requestMyDataExport(
        { userId: 'victim-99', format: 'json' } as any,
        req,
      );
      expect(mockService.requestDataExport).toHaveBeenCalledWith(
        'subject-1',
        'json',
        't1',
      );
    });

    it('rejects when the JWT has no subject', async () => {
      await expect(
        controller.requestMyDataExport({} as any, { user: {} } as any),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockService.requestDataExport).not.toHaveBeenCalled();
    });

    it('rejects with 403 and never calls the service when tenantId is absent', async () => {
      await expect(
        controller.requestMyDataExport(
          new SelfDataExportDto(),
          authenticatedRequestFixture({
            user: { sub: 'subject-1' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockService.requestDataExport).not.toHaveBeenCalled();
    });
  });

  describe('requestMyDataErasure', () => {
    it('derives userId from the JWT and passes the reason', async () => {
      await controller.requestMyDataErasure(
        { reason: 'I want out' } as any,
        req,
      );
      // SEC-F14: the subject path is the reviewed self-service entry point,
      // never the privileged cascade directly.
      expect(mockService.requestSelfDataErasure).toHaveBeenCalledWith(
        'subject-1',
        'I want out',
        't1',
      );
      expect(mockService.requestDataErasure).not.toHaveBeenCalled();
    });

    it('defaults reason to null', async () => {
      await controller.requestMyDataErasure({} as any, req);
      expect(mockService.requestSelfDataErasure).toHaveBeenCalledWith(
        'subject-1',
        null,
        't1',
      );
    });

    it('rejects when the JWT has no subject', async () => {
      await expect(
        controller.requestMyDataErasure({} as any, { user: {} } as any),
      ).rejects.toThrow(UnauthorizedException);
      expect(mockService.requestDataErasure).not.toHaveBeenCalled();
    });

    it('rejects with 403 and never calls the service when tenantId is absent', async () => {
      await expect(
        controller.requestMyDataErasure(
          new SelfDataErasureDto(),
          authenticatedRequestFixture({
            user: { sub: 'subject-1' },
          }),
        ),
      ).rejects.toThrow(ForbiddenException);
      expect(mockService.requestDataErasure).not.toHaveBeenCalled();
    });
  });
});
