import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { EmailService } from '../communication/email/email.service';
import { deliverReissuedInvitation } from './invitation-reissue-delivery.helper';

/** INV-TRUTH-247: a re-issued invitation is never linked to a built-in portal. */
it.each([undefined, '', '   '])(
  'sends no re-issued link and logs a stable code when FRONTEND_URL is %p',
  async (missing) => {
    const email = { sendEmail: jest.fn() };
    const module = await Test.createTestingModule({
      providers: [
        { provide: EmailService, useValue: email },
        { provide: ConfigService, useValue: { get: () => missing } },
      ],
    }).compile();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();

    await expect(
      deliverReissuedInvitation(
        module.get(EmailService),
        module.get(ConfigService),
        {
          email: 'invitee@school.test',
          username: 'invitee',
          display_name: 'Invitee',
          phone: null,
          department_id: null,
          class_id: null,
        },
        'teacher',
        'token',
      ),
    ).resolves.toBe(false);

    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith('FRONTEND_NOT_CONFIGURED');
    warn.mockRestore();
    await module.close();
  },
);
