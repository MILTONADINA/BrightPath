import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService } from '../communication/email/email.service';
import { RedirectAllowlistService } from '../common/security-content/redirect-allowlist.service';
import { SignupIntentsService } from './signup-intents.service';
it.each([undefined, '', '   '])(
  'refuses absent FRONTEND_URL %p before account lookup, stamp or mail',
  async (value) => {
    const findFirst = jest.fn(async () => null);
    const updateMany = jest.fn();
    const sendEmail = jest.fn();
    const module = await Test.createTestingModule({
      providers: [
        SignupIntentsService,
        { provide: ConfigService, useValue: { get: () => value } },
        {
          provide: PrismaService,
          useValue: { signup_intents: { findFirst, updateMany } },
        },
        { provide: EmailService, useValue: { sendEmail } },
        { provide: RedirectAllowlistService, useValue: {} },
      ],
    }).compile();
    await expect(
      module.get(SignupIntentsService).sendResume('person@example.test'),
    ).rejects.toThrow('FRONTEND_NOT_CONFIGURED');
    expect(findFirst).not.toHaveBeenCalled();
    expect(updateMany).not.toHaveBeenCalled();
    expect(sendEmail).not.toHaveBeenCalled();
    await module.close();
  },
);
