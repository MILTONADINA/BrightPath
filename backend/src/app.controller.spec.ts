import { Test, TestingModule } from '@nestjs/testing';
import { AppController } from './app.controller';
import { AppService } from './app.service';

describe('AppController', () => {
  let appController: AppController;

  beforeEach(async () => {
    const app: TestingModule = await Test.createTestingModule({
      controllers: [AppController],
      providers: [AppService],
    }).compile();

    appController = app.get<AppController>(AppController);
  });

  describe('root', () => {
    it('should return "Hello World!"', () => {
      expect(appController.getHello()).toEqual({ message: 'Hello World!' });
    });
  });

  describe('submitContactForm', () => {
    it('should return success without RESEND_API_KEY', async () => {
      delete process.env.RESEND_API_KEY;
      const dto = { name: 'John', email: 'john@test.com', message: 'Hi' } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
    });

    it('should return success even when email send fails', async () => {
      process.env.RESEND_API_KEY = 'test-key';
      // resend import will fail since package not installed — caught gracefully
      const dto = {
        name: 'Jane', email: 'jane@test.com', schoolName: 'School',
        country: 'KE', message: 'Hello',
      } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
      delete process.env.RESEND_API_KEY;
    });

    it('should handle missing optional fields', async () => {
      delete process.env.RESEND_API_KEY;
      const dto = { name: 'Test', email: 'test@test.com', message: 'msg' } as any;
      const result = await appController.submitContactForm(dto);
      expect(result).toEqual({ success: true });
    });
  });
});
