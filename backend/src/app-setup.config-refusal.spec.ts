import { Test } from '@nestjs/testing';
import { SwaggerModule } from '@nestjs/swagger';
import { configureApp, resolveSwaggerServer } from './app-setup';

describe('F-028 documentation endpoint configuration', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = {};
  });
  afterEach(() => {
    process.env = original;
  });
  it.each([undefined, '', '  \t'])(
    'refuses absent or blank API_PUBLIC_URL (%p)',
    (value) => {
      if (value !== undefined) process.env.API_PUBLIC_URL = value;
      expect(() => resolveSwaggerServer()).toThrow(
        'API_PUBLIC_URL_NOT_CONFIGURED',
      );
    },
  );
  it.each(['not-a-url', 'http://api.example.test', 'ftp://api.example.test'])(
    'refuses malformed/insecure URL %s',
    (value) => {
      process.env.API_PUBLIC_URL = value;
      expect(() => resolveSwaggerServer()).toThrow('API_PUBLIC_URL_INVALID');
    },
  );
  it('uses the configured origin without a built-in target', () => {
    process.env.API_PUBLIC_URL = 'https://api.example.test/';
    expect(resolveSwaggerServer()).toBe('https://api.example.test');
  });

  it('the documentation surface refuses at use without a deployment URL', async () => {
    process.env.NODE_ENV = 'test';
    process.env.TRUST_PROXY_HOPS = '0';
    const module = await Test.createTestingModule({}).compile();
    const app = module.createNestApplication();
    try {
      expect(() => configureApp(app, { skipCors: true })).toThrow(
        'API_PUBLIC_URL_NOT_CONFIGURED',
      );
    } finally {
      await app.close();
    }
  });

  it('passes the exact configured endpoint into the published document', async () => {
    process.env.NODE_ENV = 'test';
    process.env.TRUST_PROXY_HOPS = '0';
    process.env.API_PUBLIC_URL = 'https://api.example.test';
    const module = await Test.createTestingModule({}).compile();
    const app = module.createNestApplication();
    const setup = jest
      .spyOn(SwaggerModule, 'setup')
      .mockImplementation(() => {});
    try {
      configureApp(app, { skipCors: true });
      expect(setup).toHaveBeenCalledWith(
        'api/docs',
        app,
        expect.objectContaining({
          servers: [
            {
              url: 'https://api.example.test',
              description: 'Deployment',
              variables: undefined,
            },
          ],
        }),
        expect.anything(),
      );
    } finally {
      setup.mockRestore();
      await app.close();
    }
  });
});
