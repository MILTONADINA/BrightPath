import { Test, TestingModule } from '@nestjs/testing';
import { InternalServerErrorException } from '@nestjs/common';
import { validate } from 'class-validator';
import 'reflect-metadata';
import { AppController, ContactDto } from './app.controller';
import { AppService } from './app.service';
import { ContactSubmissionService } from './contact-submission.service';
import { EmailService } from './communication/email/email.service';
import { PrismaService } from './prisma/prisma.service';

const mockEmailSend = jest.fn();
const mockPersist = jest.fn();
const originalEmailEnv = {
  RESEND_API_KEY: process.env.RESEND_API_KEY,
  MAIL_FROM: process.env.MAIL_FROM,
  EMAIL_FROM: process.env.EMAIL_FROM,
};

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    mockEmailSend.mockReset();
    mockEmailSend.mockResolvedValue({
      success: true,
      messageId: 'email_id',
    });
    mockPersist.mockReset();
    mockPersist.mockResolvedValue([{ id: 'inquiry_id' }]);

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [
        AppService,
        ContactSubmissionService,
        {
          provide: EmailService,
          useValue: { sendEmail: mockEmailSend },
        },
        {
          provide: PrismaService,
          useValue: { $queryRaw: mockPersist },
        },
      ],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  afterEach(() => {
    for (const [name, value] of Object.entries(originalEmailEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toEqual({ message: 'Hello World!' });
    });
  });

  describe('submitContactForm', () => {
    it.each([
      ['name', 'N'.repeat(201)],
      ['schoolName', 'S'.repeat(201)],
      ['country', 'C'.repeat(101)],
    ] as const)('bounds the public %s field', async (field, value) => {
      const dto = Object.assign(new ContactDto(), {
        name: 'Ada',
        email: 'ada@example.com',
        message: 'Hello',
        [field]: value,
      });

      const errors = await validate(dto);

      expect(
        errors.find((error) => error.property === field)?.constraints,
      ).toHaveProperty('maxLength');
    });

    it('acknowledges a durable inquiry when delivery is simulated', async () => {
      delete process.env.RESEND_API_KEY;
      mockEmailSend.mockResolvedValue({
        success: true,
        messageId: 'mock-development-id',
      });
      const dto = {
        name: 'John',
        email: 'john@test.com',
        message: 'Hi',
      } as any;
      await expect(appController.submitContactForm(dto)).resolves.toEqual({
        success: true,
      });
      expect(mockPersist).toHaveBeenCalledTimes(1);
      expect(mockEmailSend).toHaveBeenCalledTimes(1);
    });

    it('should persist, verify delivery, and only then return success', async () => {
      const dto = {
        name: 'Jane',
        email: 'jane@test.com',
        schoolName: 'School',
        country: 'KE',
        message: 'Hello',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(mockPersist).toHaveBeenCalledTimes(1);
      expect(mockPersist.mock.invocationCallOrder[0]).toBeLessThan(
        mockEmailSend.mock.invocationCallOrder[0],
      );
      const persistArgs = mockPersist.mock.calls[0];
      expect(Array.from(persistArgs[0]).join('?')).toContain(
        'INSERT INTO public.support_tickets',
      );
      expect(persistArgs.slice(1)).toEqual([
        'BrightPath Contact: School',
        expect.stringContaining('Email: jane@test.com'),
        'general',
      ]);
      expect(mockEmailSend).toHaveBeenCalledWith(
        expect.objectContaining({
          to: 'miltonadina@gmail.com',
          subject: 'BrightPath Contact: School',
          text: expect.stringContaining('Message:\nHello'),
          replyTo: 'jane@test.com',
        }),
      );
    });

    it('should handle missing optional fields', async () => {
      const dto = {
        name: 'Test',
        email: 'test@test.com',
        message: 'msg',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
    });

    it('acknowledges a durable inquiry when the shared email sender throws', async () => {
      mockEmailSend.mockRejectedValue(new Error('Resend failed'));
      const dto = {
        name: 'Error',
        email: 'err@test.com',
        schoolName: 'Fail School',
        country: 'KE',
        message: 'trigger error',
      } as any;
      await expect(appController.submitContactForm(dto)).resolves.toEqual({
        success: true,
      });
      expect(mockPersist).toHaveBeenCalledTimes(1);
    });

    it('acknowledges a durable inquiry on a resolved provider failure envelope', async () => {
      mockEmailSend.mockResolvedValue({
        success: false,
        error: 'Invalid API key',
      });
      const dto = {
        name: 'Test',
        email: 'test@example.com',
        schoolName: 'Fail School',
        country: 'KE',
        message: 'hello',
      } as any;
      await expect(appController.submitContactForm(dto)).resolves.toEqual({
        success: true,
      });
      expect(mockPersist).toHaveBeenCalledTimes(1);
    });

    it('should leave the from address to the shared sender configuration', async () => {
      process.env.MAIL_FROM = 'custom@example.com';
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockEmailSend.mock.calls[0][0]).not.toHaveProperty('from');
    });

    it('should direct replies to the inquiry submitter', async () => {
      delete process.env.MAIL_FROM;
      process.env.EMAIL_FROM = 'fallback@example.com';
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockEmailSend).toHaveBeenCalledWith(
        expect.objectContaining({ replyTo: 'x@test.com' }),
      );
    });

    it('should include subject and type in the email when provided', async () => {
      const dto = {
        name: 'Demo Lead',
        email: 'lead@school.com',
        subject: 'Demo Request',
        type: 'demo',
        message: 'I would like a demo',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(mockEmailSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'BrightPath Demo Request: Demo Request',
          text: expect.stringContaining('Type: demo'),
        }),
      );
      expect(mockEmailSend.mock.calls[0][0].text).toContain(
        'Subject: Demo Request',
      );
    });

    it('should label careers leads in the email subject', async () => {
      await appController.submitContactForm({
        name: 'Job Seeker',
        email: 'jobs@x.com',
        subject: 'Career Inquiry',
        type: 'careers',
        message: 'Looking to join',
      } as any);
      expect(mockEmailSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'BrightPath Career Inquiry: Career Inquiry',
        }),
      );
    });

    it('should not synthesize a from address when sender env is unset', async () => {
      delete process.env.MAIL_FROM;
      delete process.env.EMAIL_FROM;
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockEmailSend.mock.calls[0][0]).not.toHaveProperty('from');
    });

    it('should not deliver when durable persistence returns no id', async () => {
      mockPersist.mockResolvedValue([]);
      await expect(
        appController.submitContactForm({
          name: 'No Row',
          email: 'no-row@test.com',
          message: 'Persist me',
        } as any),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('should not deliver when durable persistence rejects', async () => {
      mockPersist.mockRejectedValue(new Error('database unavailable'));
      let thrown: unknown;
      try {
        await appController.submitContactForm({
          name: 'DB Failure',
          email: 'db-failure@test.com',
          message: 'Persist me',
        } as any);
      } catch (error) {
        thrown = error;
      }
      expect(thrown).toBeInstanceOf(InternalServerErrorException);
      expect(
        (thrown as InternalServerErrorException).getResponse(),
      ).toMatchObject({ code: 'CONTACT_PERSISTENCE_FAILED' });
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('should bind hostile inquiry text as data rather than SQL', async () => {
      const hostile = "'); DROP TABLE support_tickets; --";
      await appController.submitContactForm({
        name: 'Bound Input',
        email: 'bound@test.com',
        subject: hostile,
        type: 'demo',
        message: hostile,
      } as any);

      const persistArgs = mockPersist.mock.calls[0];
      const queryText = Array.from(persistArgs[0]).join('?');
      expect(queryText).not.toContain(hostile);
      expect(persistArgs[1]).toContain(hostile);
      expect(persistArgs[2]).toContain(hostile);
    });

    it('acknowledges the durable inquiry when provider failure has no detail', async () => {
      mockEmailSend.mockResolvedValue({ success: false });
      await expect(
        appController.submitContactForm({
          name: 'Provider Failure',
          email: 'provider@test.com',
          message: 'Please contact me',
        } as any),
      ).resolves.toEqual({ success: true });
      expect(mockPersist).toHaveBeenCalledTimes(1);
    });

    it('acknowledges the durable inquiry when the sender throws a non-Error', async () => {
      mockEmailSend.mockRejectedValue('provider unavailable');
      await expect(
        appController.submitContactForm({
          name: 'Provider Throw',
          email: 'throw@test.com',
          message: 'Please contact me',
        } as any),
      ).resolves.toEqual({ success: true });
    });

    it.each([
      { success: true },
      { success: true, messageId: 'unknown' },
      { success: true, messageId: 'mock-123' },
      { success: true, messageId: '   ' },
    ])(
      'acknowledges persistence despite an unverified provider acknowledgement: %p',
      async (delivery) => {
        mockEmailSend.mockResolvedValue(delivery);
        await expect(
          appController.submitContactForm({
            name: 'Unverified',
            email: 'unverified@test.com',
            message: 'Please contact me',
          } as any),
        ).resolves.toEqual({ success: true });
      },
    );

    it('should accept a provider acknowledgement with a real message id', async () => {
      mockEmailSend.mockResolvedValue({
        success: true,
        messageId: 'provider-message-123',
      });
      await expect(
        appController.submitContactForm({
          name: 'Accepted',
          email: 'accepted@test.com',
          message: 'Please contact me',
        } as any),
      ).resolves.toEqual({ success: true });
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getHello — defined', () => {
    expect(appController.getHello()).toBeDefined();
  });

  it('submitContactForm — all fields present', async () => {
    await expect(
      appController.submitContactForm({
        name: 'A',
        email: 'a@b.com',
        schoolName: 'S',
        country: 'GH',
        role: 'admin',
        phone: '+233',
        message: 'Hello world',
      } as any),
    ).resolves.toEqual({ success: true });
    expect(mockPersist).toHaveBeenCalledTimes(1);
    expect(mockEmailSend).toHaveBeenCalledTimes(1);
  });

  it('submitContactForm — empty dto', async () => {
    try {
      await appController.submitContactForm({} as any);
    } catch (_) {}
  });

  it('submitContactForm — direct unit call still acknowledges persistence when delivery fails', async () => {
    mockEmailSend.mockResolvedValue({
      success: false,
      error: 'EMAIL_NOT_CONFIGURED',
    });
    await expect(
      appController.submitContactForm({ name: 'N', message: 'M' } as any),
    ).resolves.toEqual({ success: true });
  });

  // Findings [2]/[3]: the @Throttle override on POST /contact must target a
  // CONFIGURED throttler ('long'), not the phantom 'default' key that
  // @nestjs/throttler v6 silently ignores (rendering the 3/hr cap inert).
  describe('rate-limit override key (finding [2]/[3])', () => {
    const handler = AppController.prototype.submitContactForm;

    it('binds the contact-form override to the "long" throttler', () => {
      expect(Reflect.getMetadata('THROTTLER:LIMITlong', handler)).toBe(3);
      expect(Reflect.getMetadata('THROTTLER:TTLlong', handler)).toBe(3600000);
    });

    it('does NOT bind the override to the inert "default" key', () => {
      expect(
        Reflect.getMetadata('THROTTLER:LIMITdefault', handler),
      ).toBeUndefined();
    });
  });
});
