import { Test, TestingModule } from '@nestjs/testing';
import {
  HttpException,
  HttpStatus,
  INestApplication,
  ValidationPipe,
} from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import { validate } from 'class-validator';
import 'reflect-metadata';
import request from 'supertest';
import { AppController, ContactDto } from './app.controller';
import { AppService } from './app.service';
import { EmailService } from './communication/email/email.service';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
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

    it('refuses a valid submission with the typed 503 paused error', async () => {
      const error = await captureRejection(
        appController.submitContactForm(validDto()),
      );

      expect(error).toBeInstanceOf(HttpException);
      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.SERVICE_UNAVAILABLE,
      );
      expect((error as HttpException).getResponse()).toEqual({
        statusCode: 503,
        error: 'Service Unavailable',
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

      expect((error as HttpException).getStatus()).toBe(
        HttpStatus.SERVICE_UNAVAILABLE,
      );
      expect(mockPersist).not.toHaveBeenCalled();
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('ContactDto rejects a malformed email at class-validation', async () => {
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

  // Finding [1]: the paused route must not reserve an idempotency row, and a
  // keyed retry must keep receiving the 503. Finding [3]: the malformed-email
  // case is driven through the real ValidationPipe, not the DTO class alone.
  describe('POST /api/v1/contact over HTTP (paused, keyed requests)', () => {
    const rows = new Map<string, { response: unknown; expires_at: Date }>();
    const idempotencyKeys = {
      create: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
    };
    const validBody = {
      name: 'Ada',
      email: 'ada@example.com',
      schoolName: 'School',
      country: 'KE',
      subject: 'Demo Request',
      type: 'demo',
      message: 'I would like a demo',
    };
    let app: INestApplication;

    // In-memory stand-in for the idempotency_keys table: a unique-key insert,
    // a row read, and a row update. It lets the retry observe any reservation
    // the interceptor wrote, so a 409 would appear if one were written.
    idempotencyKeys.create.mockImplementation(
      (args: {
        data: { key: string; response: unknown; expires_at: Date };
      }) => {
        const { key, response, expires_at } = args.data;
        if (rows.has(key)) {
          return Promise.reject(
            Object.assign(new Error('unique'), { code: 'P2002' }),
          );
        }
        rows.set(key, { response, expires_at });
        return Promise.resolve(args.data);
      },
    );
    idempotencyKeys.findFirst.mockImplementation(
      (args: { where: { key: string } }) =>
        Promise.resolve(rows.get(args.where.key) ?? null),
    );
    idempotencyKeys.updateMany.mockImplementation(
      (args: { where: { key: string }; data: { response: unknown } }) => {
        const row = rows.get(args.where.key);
        if (row) row.response = args.data.response;
        return Promise.resolve({ count: row ? 1 : 0 });
      },
    );

    beforeAll(async () => {
      const moduleRef: TestingModule = await Test.createTestingModule({
        controllers: [AppController],
        providers: [
          AppService,
          {
            provide: EmailService,
            useValue: { sendEmail: mockEmailSend },
          },
          {
            provide: PrismaService,
            useValue: {
              idempotency_keys: idempotencyKeys,
              $queryRaw: mockPersist,
            },
          },
          { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
        ],
      }).compile();

      app = moduleRef.createNestApplication();
      app.setGlobalPrefix('api/v1');
      app.useGlobalPipes(
        new ValidationPipe({
          whitelist: true,
          forbidNonWhitelisted: true,
          transform: true,
        }),
      );
      await app.init();
    });

    afterAll(async () => {
      await app.close();
    });

    beforeEach(() => {
      rows.clear();
      jest.clearAllMocks();
    });

    it('refuses a keyed valid submission with 503 and reserves no idempotency row', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/contact')
        .set('Idempotency-Key', 'contact-key-1')
        .send(validBody)
        .expect(HttpStatus.SERVICE_UNAVAILABLE);

      expect(res.body).toMatchObject({ code: CONTACT_FORM_PAUSED_CODE });
      expect(idempotencyKeys.create).not.toHaveBeenCalled();
      expect(idempotencyKeys.updateMany).not.toHaveBeenCalled();
      expect(rows.size).toBe(0);
      expect(mockPersist).not.toHaveBeenCalled();
      expect(mockEmailSend).not.toHaveBeenCalled();
    });

    it('keeps a retry with the same key on the 503 instead of a 409 conflict', async () => {
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const res = await request(app.getHttpServer())
          .post('/api/v1/contact')
          .set('Idempotency-Key', 'contact-key-1')
          .send(validBody)
          .expect(HttpStatus.SERVICE_UNAVAILABLE);

        expect(res.body).toMatchObject({ code: CONTACT_FORM_PAUSED_CODE });
      }

      expect(idempotencyKeys.create).not.toHaveBeenCalled();
      expect(rows.size).toBe(0);
    });

    it('rejects a malformed email with 400 from the ValidationPipe before any paused response', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/contact')
        .set('Idempotency-Key', 'contact-key-2')
        .send({ ...validBody, email: 'not-an-email' })
        .expect(HttpStatus.BAD_REQUEST);

      expect(res.body.message).toEqual(
        expect.arrayContaining(['email must be an email']),
      );
      expect(res.body).not.toHaveProperty('code', CONTACT_FORM_PAUSED_CODE);
      expect(idempotencyKeys.create).not.toHaveBeenCalled();
      expect(mockPersist).not.toHaveBeenCalled();
      expect(mockEmailSend).not.toHaveBeenCalled();
    });
  });
});
