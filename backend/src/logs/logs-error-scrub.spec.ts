import { Test, TestingModule } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { LogsController } from './logs.controller';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LogErrorDto } from './dto/logs.dto';

const JWT = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1In0.c2lnbmF0dXJl';

type LogErrorRequest = Parameters<LogsController['logError']>[0];

function requestFor(user?: {
  sub?: string;
  tenant_id?: string;
}): LogErrorRequest {
  return Object.assign(
    new Request('https://api.example.test/logs/errors', { method: 'POST' }),
    { user },
  );
}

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

  const req = requestFor({ sub: 'u1', tenant_id: 't1' });

  it('redacts an email, a bearer token and a JWT in message, stack and metadata before insert', async () => {
    const report: LogErrorDto = {
      message: 'Reset failed for parent@example.org',
      error_type: 'AuthError',
      stack_trace: `Error: 401 Authorization: Bearer s3cr3t-token\n    at ${JWT}`,
      severity: 'error',
      metadata: {
        url: `https://app.example.test/reset?token=${JWT}`,
        headers: { authorization: 'Bearer abc.def.ghi' },
      },
    };
    await controller.logError(req, report);

    expect(mockPrisma.$executeRaw).toHaveBeenCalledTimes(1);
    const bound = mockPrisma.$executeRaw.mock.calls[0].slice(1);
    const persisted = JSON.stringify(bound);

    expect(persisted).toContain('[redacted-email]');
    // Feature 08 FR-008 / feature 80 FR-020: typed credential shapes (a
    // bearer credential, a JWT) are replaced by their typed markers first
    // (common/log-redaction.util scrubLogText order), and the whole value of a
    // sensitive key (authorization) is dropped.
    expect(persisted).toContain('Authorization: Bearer [redacted]');
    expect(persisted).toContain('at [redacted-jwt]');
    expect(persisted).toContain('\\"authorization\\":\\"[redacted]\\"');
    expect(persisted).not.toContain('parent@example.org');
    expect(persisted).not.toContain('s3cr3t-token');
    expect(persisted).not.toContain('abc.def.ghi');
    expect(persisted).not.toContain(JWT);
  });

  it('redacts opaque token and code values in a URL query and fragment before insert', async () => {
    const report: LogErrorDto = {
      message: 'Callback failed',
      metadata: {
        url: 'https://app.example.test/auth/callback?token=tok-Q7v2&code=cod-X9p4#access_token=acc-R3m8',
      },
    };
    await controller.logError(req, report);

    const persisted = JSON.stringify(
      mockPrisma.$executeRaw.mock.calls[0].slice(1),
    );
    expect(persisted).not.toContain('tok-Q7v2');
    expect(persisted).not.toContain('cod-X9p4');
    expect(persisted).not.toContain('acc-R3m8');
    expect(persisted).toContain('token=[redacted]');
    expect(persisted).toContain('access_token=[redacted]');
  });

  it('redacts secrets used as metadata keys, not only as values', async () => {
    const report: LogErrorDto = {
      message: 'boom',
      metadata: { 'owner@example.com': 'ok' },
    };
    await controller.logError(req, report);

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
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const anonymous = requestFor(undefined);

    const report: LogErrorDto = { message: `leaked ${JWT}` };
    await controller.logError(anonymous, report);

    expect(mockPrisma.$executeRaw).not.toHaveBeenCalled();
    // Feature 80 FR-020: the JWT shape is replaced by its typed marker.
    expect(errorSpy).toHaveBeenCalledWith('[frontend] leaked [redacted-jwt]');
    errorSpy.mockRestore();
  });
});
