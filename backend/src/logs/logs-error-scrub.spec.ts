import { Test, TestingModule } from '@nestjs/testing';
import { LogsController } from './logs.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LogErrorDto } from './dto/logs.dto';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJl';

describe('LogsController error persistence scrub (INV-SEC-056)', () => {
  let controller: LogsController;
  const mockPrisma = { $executeRaw: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LogsController],
      providers: [{ provide: PrismaService, useValue: mockPrisma }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LogsController>(LogsController);
    mockPrisma.$executeRaw.mockResolvedValue(1);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('redacts an email, a bearer token and a JWT in message, stack and metadata before insert', async () => {
    await controller.logError(req, {
      message: 'Reset failed for parent@example.org',
      error_type: 'AuthError',
      stack_trace: `Error: 401 Authorization: Bearer s3cr3t-token\n    at ${JWT}`,
      severity: 'error',
      metadata: {
        url: `https://app.example.test/reset?token=${JWT}`,
        headers: { authorization: 'Bearer abc.def.ghi' },
      },
    } as any);

    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    const bound = mockPrisma.$executeRaw.mock.calls[0].slice(1);
    const persisted = JSON.stringify(bound);

    expect(persisted).toContain('[redacted-email]');
    expect(persisted).toContain('Bearer [redacted]');
    expect(persisted).toContain('[redacted-jwt]');
    expect(persisted).not.toContain('parent@example.org');
    expect(persisted).not.toContain('s3cr3t-token');
    expect(persisted).not.toContain('abc.def.ghi');
    expect(persisted).not.toContain(JWT);
  });

  it('redacts secrets used as metadata keys, not only as values', async () => {
    await controller.logError(req, {
      message: 'boom',
      metadata: { 'owner@example.com': 'ok' },
    } as any);

    const persisted = JSON.stringify(
      mockPrisma.$executeRaw.mock.calls[0].slice(1),
    );
    expect(persisted).not.toContain('owner@example.com');
    expect(persisted).toContain('[redacted-email]');
  });

  it('masks a phone number in the message before insert (INV-SEC-005)', async () => {
    const report: LogErrorDto = {
      message: 'SMS to 254712345678 failed',
      severity: 'error',
    };
    await controller.logError(req, report);

    const persisted = JSON.stringify(
      mockPrisma.$executeRaw.mock.calls[0].slice(1),
    );
    expect(persisted).not.toContain('254712345678');
    expect(persisted).toContain('********5678');
  });

  it('redacts the console line written when the report has no tenant context', async () => {
    const errorSpy = jest
      .spyOn((controller as any).logger, 'error')
      .mockImplementation(() => undefined);
    const anonymous: any = { user: undefined };

    await controller.logError(anonymous, { message: `leaked ${JWT}` } as any);

    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    expect(errorSpy).toHaveBeenCalledWith('[frontend] leaked [redacted-jwt]');
    errorSpy.mockRestore();
  });
});
