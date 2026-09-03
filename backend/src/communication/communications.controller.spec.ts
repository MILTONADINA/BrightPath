import { Test, TestingModule } from '@nestjs/testing';
import {
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { CommunicationsController } from './communications.controller';
import { CommunicationsComposeService } from './communications-compose.service';
import { CommunicationsRecipientsService } from './communications-recipients.service';
import { EmailService } from './email/email.service';
import { AuditService } from '../audit/audit.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RecipientType } from './dto/communications.dto';
import { CommSendPermissionGuard } from './comm-send-permission.guard';

const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    ...over,
  }) as never;

const ACTOR = {
  userId: 'u-1',
  organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
};

describe('CommunicationsController', () => {
  let controller: CommunicationsController;
  let compose: jest.Mocked<CommunicationsComposeService>;
  let recipients: jest.Mocked<CommunicationsRecipientsService>;
  let audit: { log: jest.Mock };
  let email: { sendEmail: jest.Mock };

  beforeEach(async () => {
    compose = {
      list: jest.fn().mockResolvedValue([]),
      createDraft: jest.fn().mockResolvedValue({ id: 'c-1' }),
      send: jest.fn().mockResolvedValue({ id: 'c-1' }),
      softDelete: jest.fn().mockResolvedValue({ id: 'c-1' }),
    } as unknown as jest.Mocked<CommunicationsComposeService>;
    recipients = {
      candidates: jest.fn().mockResolvedValue([]),
      attach: jest.fn().mockResolvedValue({ added: 1 }),
      resolveAuthorizedEmail: jest
        .fn()
        .mockResolvedValue('canonical@school.test'),
    } as unknown as jest.Mocked<CommunicationsRecipientsService>;
    audit = { log: jest.fn() };
    email = {
      sendEmail: jest
        .fn()
        .mockResolvedValue({ success: true, messageId: 'm-1' }),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationsController],
      providers: [
        { provide: CommunicationsComposeService, useValue: compose },
        { provide: CommunicationsRecipientsService, useValue: recipients },
        { provide: AuditService, useValue: audit },
        { provide: EmailService, useValue: email },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(CommSendPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list parses limit (defaults to 20 on NaN)', async () => {
    await controller.list(req(), '5');
    expect(compose.list).toHaveBeenCalledWith('t-1', ACTOR, 5);
    await controller.list(req(), 'abc');
    expect(compose.list).toHaveBeenCalledWith('t-1', ACTOR, 20);
    await controller.list(req());
    expect(compose.list).toHaveBeenCalledWith('t-1', ACTOR, 20);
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
    const scopedReq = req({
      organizationScope: { tenantWide: false, organizationIds: ['school-1'] },
    });
    await controller.candidates('students', scopedReq as any, 'school-1');
    expect(recipients.candidates).toHaveBeenCalledWith(
      't-1',
      'students',
      'school-1',
      { tenantWide: false, organizationIds: ['school-1'] },
    );
    await controller.attach(
      {
        communicationId: 'c-1',
        recipients: [
          { recipient_id: 'p-1', recipient_type: RecipientType.PARENT },
        ],
      },
      req(),
    );
    expect(recipients.attach).toHaveBeenCalledWith(
      't-1',
      'c-1',
      [{ recipient_id: 'p-1', recipient_type: RecipientType.PARENT }],
      ACTOR,
    );
    const paidRoleSnapshot = [{ role: 'admin', organization_id: 'school-1' }];
    await controller.send('c-1', req({ authorizedRoleRows: paidRoleSnapshot }));
    expect(compose.send).toHaveBeenCalledWith('t-1', 'c-1', {
      ...ACTOR,
      authorizedRoleRows: paidRoleSnapshot,
    });
  });

  it('remove soft-deletes the communication tenant-scoped + audits', async () => {
    await controller.remove('c-1', req());
    expect(compose.softDelete).toHaveBeenCalledWith('t-1', 'c-1', ACTOR);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'Communication',
        changes: { scope: 'delete' },
      }),
    );
  });

  it('remove throws Forbidden without tenant context', () => {
    expect(() => controller.remove('c-1', req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });

  describe('sendEmail (server-side relay, F-036)', () => {
    const dto = {
      recipient_id: '11111111-1111-4111-8111-111111111111',
      recipient_type: RecipientType.PARENT,
      subject: 'Hi',
      htmlContent: '<p>Hello</p>',
      textContent: 'Hello',
    };

    it('relays to EmailService, tenant-scoped, audits, returns the messageId', async () => {
      const res = await controller.sendEmail(dto, req());
      expect(res).toEqual({ success: true, messageId: 'm-1' });
      expect(recipients.resolveAuthorizedEmail).toHaveBeenCalledWith(
        't-1',
        {
          recipient_id: '11111111-1111-4111-8111-111111111111',
          recipient_type: RecipientType.PARENT,
        },
        ACTOR,
      );
      expect(email.sendEmail).toHaveBeenCalledWith({
        to: 'canonical@school.test',
        subject: 'Hi',
        html: '<p>Hello</p>',
        text: 'Hello',
      });
      expect(audit.log).toHaveBeenCalledWith(
        expect.objectContaining({ resourceType: 'Email' }),
      );
    });

    it('fails closed with 503 when the provider is unavailable (no fabricated success)', async () => {
      email.sendEmail.mockResolvedValue({
        success: false,
        error: 'EMAIL_NOT_CONFIGURED',
      });
      await expect(controller.sendEmail(dto, req())).rejects.toBeInstanceOf(
        ServiceUnavailableException,
      );
    });

    it('throws Forbidden without tenant context', async () => {
      await expect(
        controller.sendEmail(dto, req({ user: {} })),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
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
