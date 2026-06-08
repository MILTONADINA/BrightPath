import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationsController } from './communications.controller';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecipientType } from './dto/communications.dto';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

describe('CommunicationsController', () => {
  let controller: CommunicationsController;
  let compose: jest.Mocked<CommunicationsComposeService>;
  let recipients: jest.Mocked<CommunicationsRecipientsService>;
  let audit: { log: jest.Mock };

  beforeEach(async () => {
    compose = {
      list: jest.fn().mockResolvedValue([]),
      createDraft: jest.fn().mockResolvedValue({ id: 'c-1' }),
      send: jest.fn().mockResolvedValue({ id: 'c-1' }),
    } as unknown as jest.Mocked<CommunicationsComposeService>;
    recipients = {
      candidates: jest.fn().mockResolvedValue([]),
      attach: jest.fn().mockResolvedValue({ added: 1 }),
    } as unknown as jest.Mocked<CommunicationsRecipientsService>;
    audit = { log: jest.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationsController],
      providers: [
        { provide: CommunicationsComposeService, useValue: compose },
        { provide: CommunicationsRecipientsService, useValue: recipients },
        { provide: AuditService, useValue: audit },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list parses limit (defaults to 20 on NaN)', async () => {
    await controller.list(req(), '5');
    expect(compose.list).toHaveBeenCalledWith('t-1', 5);
    await controller.list(req(), 'abc');
    expect(compose.list).toHaveBeenCalledWith('t-1', 20);
    await controller.list(req());
    expect(compose.list).toHaveBeenCalledWith('t-1', 20);
  });

  it('createDraft delegates with caller as sender + audits', async () => {
    await controller.createDraft({ type: 'email', body: 'Hi' }, req());
    expect(compose.createDraft).toHaveBeenCalledWith('t-1', 'u-1', {
      type: 'email',
      body: 'Hi',
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'Communication',
        changes: { scope: 'draft' },
      }),
    );
  });

  it('candidates + attach + send delegate', async () => {
    await controller.candidates('students', req());
    expect(recipients.candidates).toHaveBeenCalledWith('t-1', 'students');
    await controller.attach(
      {
        communicationId: 'c-1',
        recipients: [
          { recipient_id: 'p-1', recipient_type: RecipientType.PARENT },
        ],
      },
      req(),
    );
    expect(recipients.attach).toHaveBeenCalledWith('t-1', 'c-1', [
      { recipient_id: 'p-1', recipient_type: RecipientType.PARENT },
    ]);
    await controller.send('c-1', req());
    expect(compose.send).toHaveBeenCalledWith('t-1', 'c-1');
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.list(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.createDraft({ type: 'email', body: 'x' }, req({ user: {} })),
    ).toThrow(ForbiddenException);
    expect(() => controller.candidates('students', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() =>
      controller.attach(
        { communicationId: 'c-1', recipients: [] },
        req({ user: {} }),
      ),
    ).toThrow(ForbiddenException);
    expect(() => controller.send('c-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
