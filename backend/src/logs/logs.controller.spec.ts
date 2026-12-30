import { Test, TestingModule } from '@nestjs/testing';
import { LogsController } from './logs.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Logger, ServiceUnavailableException } from '@nestjs/common';

describe('LogsController', () => {
  let controller: LogsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LogsController],
      providers: [{ provide: PrismaService, useValue: {} }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LogsController>(LogsController);
  });

  const mockPrisma = {
    $executeRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module2: TestingModule = await Test.createTestingModule({
      controllers: [LogsController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module2.get<LogsController>(LogsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  describe('logError', () => {
    it('should log error to database', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const result = await controller.logError(req, {
        message: 'Test error',
        stack: 'at line 1',
        severity: 'error',
        context: { page: '/dashboard' },
      } as any);
      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it('surfaces a persistence failure instead of returning a success envelope', async () => {
      mockPrisma.$executeRaw.mockRejectedValue(new Error('DB error'));
      const failure = await controller
        .logError(req, { message: 'Test error' } as any)
        .catch((error: unknown) => error);

      expect(failure).toBeInstanceOf(ServiceUnavailableException);
      expect((failure as ServiceUnavailableException).getResponse()).toEqual({
        code: 'ERROR_LOG_PERSISTENCE_FAILED',
        message: 'Error report could not be persisted',
      });
    });

    it('accepts the real client payload (error_type/stack_trace/metadata)', async () => {
      mockPrisma.$executeRaw.mockResolvedValue(1);
      const result = await controller.logError(req, {
        tenant_id: null,
        user_id: null,
        error_type: 'TypeError',
        message: 'x: y',
        stack_trace: 'at f',
        metadata: { severity: 'medium', url: '/x' },
      } as any);
      expect(result).toEqual({ success: true });
      expect(mockPrisma.$executeRaw).toHaveBeenCalled();
    });

    it('skips the insert + notes when there is no tenant context', async () => {
      const result = await controller.logError(
        { user: { sub: 'u1' } } as any,
        { message: 'no tenant' } as any,
      );
      expect(result).toEqual({
        success: true,
        note: 'No tenant context; logged to console',
      });
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });

    it('accepts an unauthenticated (pre-login) report with no req.user', async () => {
      // @Public route: anonymous crash reports (login/signup/reset screens)
      // arrive with no JWT, so req.user is undefined. Must not throw and must
      // degrade to a console log (null tenant/user) instead of persisting.
      const result = await controller.logError(
        {} as any,
        {
          message: 'crash on /login before auth',
          error_type: 'TypeError',
        } as any,
      );
      expect(result).toEqual({
        success: true,
        note: 'No tenant context; logged to console',
      });
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    });
  });

  describe('logDebug', () => {
    it.each([
      ['debug', 'debug'],
      ['info', 'log'],
      ['warn', 'warn'],
    ] as const)('preserves the accepted %s level', (level, method) => {
      const logger = (
        controller as unknown as { logger: Record<string, jest.Mock> }
      ).logger;
      const debug = jest.spyOn(logger, 'debug').mockImplementation();
      const info = jest.spyOn(logger, 'log').mockImplementation();
      const warn = jest.spyOn(logger, 'warn').mockImplementation();

      const result = controller.logDebug(req, {
        message: `Tagged ${level} event`,
        level,
        context: { source: `fixture-${level}` },
      } as any);

      expect(result).toEqual({ success: true });
      expect({ debug, log: info, warn }[method]).toHaveBeenCalledWith(
        `[frontend:u1] Tagged ${level} event`,
        { source: `fixture-${level}` },
      );
      expect(debug).toHaveBeenCalledTimes(method === 'debug' ? 1 : 0);
      expect(info).toHaveBeenCalledTimes(method === 'log' ? 1 : 0);
      expect(warn).toHaveBeenCalledTimes(method === 'warn' ? 1 : 0);
    });

    it.each([
      ['debug', 'debug'],
      ['info', 'log'],
      ['warn', 'warn'],
    ] as const)(
      'redacts token-like values and PII before the %s level writes them to the logger (INV-SEC-056)',
      (level, method) => {
        const logger = (
          controller as unknown as { logger: Record<string, jest.Mock> }
        ).logger;
        const debug = jest.spyOn(logger, 'debug').mockImplementation();
        const info = jest.spyOn(logger, 'log').mockImplementation();
        const warn = jest.spyOn(logger, 'warn').mockImplementation();

        controller.logDebug(req, {
          message:
            'reset https://app.example.test/reset?token=abc123&lang=sw for jane@example.test',
          level,
          context: {
            authorization: 'Bearer eyJhbGciOi.payload.sig',
            nested: { email: 'jane@example.test' },
          },
        } as any);

        expect({ debug, log: info, warn }[method]).toHaveBeenCalledWith(
          `[frontend:u1] reset https://app.example.test/reset?token=[redacted]&lang=sw for [redacted-email]`,
          // Feature 08 FR-008: the whole value of a sensitive key
          // (authorization, email) is dropped, not just its token shape.
          {
            authorization: '[redacted]',
            nested: { email: '[redacted]' },
          },
        );
      },
    );

    it('should default to debug when no level specified', () => {
      const result = controller.logDebug(req, {
        message: 'Default level',
      } as any);
      expect(result).toEqual({ success: true });
    });
  });

  // ========== FALSY TENANT/SUB AND NON-Error FAULTS ==========
  type LogsRequest = Parameters<LogsController['logError']>[0];
  const falsyCaller = {
    user: { sub: '', tenant_id: '' },
  } as LogsRequest;

  it('logError — falsy tenant/sub degrades to a console log and persists nothing', async () => {
    const result = await controller.logError(falsyCaller, {
      message: 'falsy tenant',
    });
    expect(result).toEqual({
      success: true,
      note: 'No tenant context; logged to console',
    });
    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('logError — a non-Error persistence fault is still 503 ERROR_LOG_PERSISTENCE_FAILED', async () => {
    mockPrisma.$executeRaw.mockRejectedValueOnce('string fault');
    const failure = await controller
      .logError(req, { message: 'Test error' })
      .catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(ServiceUnavailableException);
    expect((failure as ServiceUnavailableException).getResponse()).toEqual({
      code: 'ERROR_LOG_PERSISTENCE_FAILED',
      message: 'Error report could not be persisted',
    });
  });

  it('logDebug — falsy tenant/sub logs to stdout only, never the database', () => {
    const debug = jest
      .spyOn(Logger.prototype, 'debug')
      .mockImplementation(() => undefined);
    try {
      expect(
        controller.logDebug(falsyCaller, { message: 'falsy debug' }),
      ).toEqual({ success: true });
      expect(debug).toHaveBeenCalledTimes(1);
      expect(String(debug.mock.calls[0][0])).toMatch(
        /^\[frontend:[^\]]*\] falsy debug$/,
      );
      expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    } finally {
      debug.mockRestore();
    }
  });
});
