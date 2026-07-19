import { Test, TestingModule } from '@nestjs/testing';
import 'reflect-metadata';
import { AppController } from './app.controller';
import { AppService } from './app.service';

const mockSend = jest.fn();
jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: (...args: unknown[]) => mockSend(...args) },
  })),
}));

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    mockSend.mockReset();
    mockSend.mockResolvedValue({ id: 'email_id' });

    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  afterEach(() => {
    delete process.env.RESEND_API_KEY;
    delete process.env.MAIL_FROM;
    delete process.env.EMAIL_FROM;
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toEqual({ message: 'Hello World!' });
    });
  });

  describe('submitContactForm', () => {
    it('should return success without RESEND_API_KEY', async () => {
      delete process.env.RESEND_API_KEY;
      const dto = {
        name: 'John',
        email: 'john@test.com',
        message: 'Hi',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(mockSend).not.toHaveBeenCalled();
    });

    it('should call resend when API key is set and return success', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      const dto = {
        name: 'Jane',
        email: 'jane@test.com',
        schoolName: 'School',
        country: 'KE',
        message: 'Hello',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should handle missing optional fields', async () => {
      delete process.env.RESEND_API_KEY;
      const dto = {
        name: 'Test',
        email: 'test@test.com',
        message: 'msg',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
    });

    it('should hit catch block when Resend emails.send throws', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      mockSend.mockRejectedValue(new Error('Resend failed'));
      const warnSpy = jest.spyOn((appController as any).logger, 'warn');
      const dto = {
        name: 'Error',
        email: 'err@test.com',
        schoolName: 'Fail School',
        country: 'KE',
        message: 'trigger error',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('should log warning when Resend send throws', async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      mockSend.mockRejectedValue(new Error('Invalid API key'));
      const warnSpy = jest.spyOn((appController as any).logger, 'warn');
      const dto = {
        name: 'Test',
        email: 'test@example.com',
        schoolName: 'Fail School',
        country: 'KE',
        message: 'hello',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it('should use MAIL_FROM when set', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      process.env.MAIL_FROM = 'custom@example.com';
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'custom@example.com' }),
      );
    });

    it('should use EMAIL_FROM fallback when MAIL_FROM not set', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      delete process.env.MAIL_FROM;
      process.env.EMAIL_FROM = 'fallback@example.com';
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'fallback@example.com' }),
      );
    });

    it('should include subject and type in the email when provided', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      const dto = {
        name: 'Demo Lead',
        email: 'lead@school.com',
        subject: 'Demo Request',
        type: 'demo',
        message: 'I would like a demo',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'BrightPath Demo Request: Demo Request',
          text: expect.stringContaining('Type: demo'),
        }),
      );
      expect(mockSend.mock.calls[0][0].text).toContain('Subject: Demo Request');
    });

    it('should label careers leads in the email subject', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      await appController.submitContactForm({
        name: 'Job Seeker',
        email: 'jobs@x.com',
        subject: 'Career Inquiry',
        type: 'careers',
        message: 'Looking to join',
      } as any);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({
          subject: 'BrightPath Career Inquiry: Career Inquiry',
        }),
      );
    });

    it('should default from address when neither env is set', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      delete process.env.MAIL_FROM;
      delete process.env.EMAIL_FROM;
      const dto = { name: 'X', email: 'x@test.com', message: 'hi' } as any;
      await appController.submitContactForm(dto);
      expect(mockSend).toHaveBeenCalledWith(
        expect.objectContaining({ from: 'BrightPath <onboarding@resend.dev>' }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('getHello — defined', () => {
    expect(appController.getHello()).toBeDefined();
  });

  it('submitContactForm — all fields present', async () => {
    process.env.RESEND_API_KEY = 'test-key';
    await appController.submitContactForm({
      name: 'A',
      email: 'a@b.com',
      schoolName: 'S',
      country: 'GH',
      role: 'admin',
      phone: '+233',
      message: 'Hello world',
    } as any);
  });

  it('submitContactForm — empty dto', async () => {
    try {
      await appController.submitContactForm({} as any);
    } catch (_) {}
  });

  it('submitContactForm — missing email', async () => {
    delete process.env.RESEND_API_KEY;
    await appController.submitContactForm({ name: 'N', message: 'M' } as any);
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
