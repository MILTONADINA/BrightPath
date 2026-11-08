import { Test, TestingModule } from '@nestjs/testing';
import { HttpException, HttpStatus } from '@nestjs/common';
import { validate } from 'class-validator';
import 'reflect-metadata';
import { AppController, ContactDto } from './app.controller';
import { AppService } from './app.service';
import { ContactSubmissionService } from './contact-submission.service';
import { EmailService } from './communication/email/email.service';
import { PrismaService } from './prisma/prisma.service';
import { CONTACT_FORM_PAUSED_CODE } from './contact/contact-form-paused';

const mockEmailSend = jest.fn();
const mockPersist = jest.fn();

async function captureRejection(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error('expected the promise to reject');
}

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

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toEqual({ message: 'Hello World!' });
    });
  });

  // LB-08 interim (OWNER-LEGAL-001, Option A): the public contact form is
  // paused. POST /contact must refuse every submission with a stable typed
  // error and must neither store the lead nor send email.
  describe('submitContactForm (paused, LB-08 interim)', () => {
    const validDto = () =>
      Object.assign(new ContactDto(), {
        name: 'Ada',
        email: 'ada@example.com',
        schoolName: 'School',
        country: 'KE',
        subject: 'Demo Request',
        type: 'demo',
        message: 'I would like a demo',
      });

    it('refuses a valid submission with the typed 410 paused error', async () => {
      const error = await captureRejection(
        appController.submitContactForm(validDto()),
      );

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(HttpStatus.GONE);
      expect((error as HttpException).getResponse()).toEqual({
        statusCode: 410,
        error: 'Gone',
        code: CONTACT_FORM_PAUSED_CODE,
        message: expect.any(String),
      });
    });

    it('stores nothing and sends no email for a valid submission', async () => {
      await captureRejection(appController.submitContactForm(validDto()));

      expect(mockPersist).not.toHaveBeenCalled();
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('stores nothing and sends no email for the minimal payload', async () => {
      const dto = Object.assign(new ContactDto(), {
        name: 'Test',
        email: 'test@test.com',
        message: 'msg',
      });

      const error = await captureRejection(
        appController.submitContactForm(dto),
      );

      expect((error as HttpException).getStatus()).toBe(HttpStatus.GONE);
      expect(mockPersist).not.toHaveBeenCalled();
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('still rejects a malformed email before any paused response', async () => {
      const dto = Object.assign(new ContactDto(), {
        name: 'Ada',
        email: 'not-an-email',
        message: 'Hello',
      });

      const errors = await validate(dto);

      expect(errors.find((error) => error.property === 'email')).toBeDefined();
    });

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
