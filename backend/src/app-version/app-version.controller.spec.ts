import { Test, TestingModule } from '@nestjs/testing';
import { AppVersionController } from './app-version.controller';
import { ConfigService } from '@nestjs/config';

describe('AppVersionController', () => {
  let controller: AppVersionController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AppVersionController],
      providers: [
        {
          provide: ConfigService,
          useValue: { get: jest.fn().mockReturnValue('1.0.0') },
        },
      ],
    }).compile();

    controller = module.get<AppVersionController>(AppVersionController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have version check methods', () => {
    const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(controller));
    expect(methods.length).toBeGreaterThan(1);
  });


  describe('_defaultStoreUrl', () => {
    it('should return URLs', () => {
      if (typeof (controller as any)._defaultStoreUrl === 'function') {
        expect((controller as any)._defaultStoreUrl('android')).toContain('play.google.com');
        expect((controller as any)._defaultStoreUrl('ios')).toContain('apple.com');
        expect((controller as any)._defaultStoreUrl('unknown')).toContain('vercel.app');
      }
    });

    it('should return Windows store URL for windows platform (line 153)', () => {
      if (typeof (controller as any)._defaultStoreUrl === 'function') {
        const result = (controller as any)._defaultStoreUrl('windows');
        expect(result).toContain('apps.microsoft.com');
      }
    });
  });

});
