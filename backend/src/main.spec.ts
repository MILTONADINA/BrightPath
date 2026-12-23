/**
 * Tests for main.ts bootstrap function.
 * Mocks NestFactory and verifies the bootstrap sequence.
 */

// Mock all external dependencies before imports
const mockApp = {
  enableShutdownHooks: jest.fn(),
  useGlobalInterceptors: jest.fn(),
  use: jest.fn(),
  enableCors: jest.fn(),
  useGlobalPipes: jest.fn(),
  setGlobalPrefix: jest.fn(),
  listen: jest.fn().mockResolvedValue(undefined),
  // SWAGGER_EXPORT mode closes the app instead of listening, so the export
  // command terminates instead of leaking a live server.
  close: jest.fn().mockResolvedValue(undefined),
  getUrl: jest.fn().mockResolvedValue('http://localhost:3000'),
};

jest.mock('@nestjs/core', () => ({
  NestFactory: {
    create: jest.fn().mockResolvedValue(mockApp),
  },
}));

// Only the document builder and module are stubbed: bootstrap's import graph
// now loads DTOs (e.g. the LMS video webhook DTO) whose decorators need the
// real ApiProperty and friends at module load.
jest.mock('@nestjs/swagger', () => ({
  ...jest.requireActual('@nestjs/swagger'),
  DocumentBuilder: jest.fn().mockReturnValue({
    setTitle: jest.fn().mockReturnThis(),
    setDescription: jest.fn().mockReturnThis(),
    setVersion: jest.fn().mockReturnThis(),
    addBearerAuth: jest.fn().mockReturnThis(),
    addCookieAuth: jest.fn().mockReturnThis(),
    addServer: jest.fn().mockReturnThis(),
    build: jest.fn().mockReturnValue({}),
  }),
  SwaggerModule: {
    // `paths` is REQUIRED by the OpenAPI object and always present on a real
    // SwaggerModule.createDocument() result. app-setup now post-processes the
    // document through createBrightPathOpenApiDocument(), which walks
    // Object.values(document.paths) to describe the global response envelope —
    // a `paths`-less stub made bootstrap throw "Cannot convert undefined or
    // null to object", which the top-level catch turned into a real
    // process.exit(1) that killed the jest worker before any assertion ran.
    createDocument: jest.fn().mockReturnValue({ openapi: '3.0.0', paths: {} }),
    setup: jest.fn(),
  },
}));

jest.mock('./app.module', () => ({
  AppModule: class MockAppModule {},
}));

jest.mock('./common/monitoring/sentry.service', () => ({
  SentryService: jest.fn().mockImplementation(() => ({
    init: jest.fn().mockResolvedValue(undefined),
  })),
}));

jest.mock('./common/interceptors/logging.interceptor', () => ({
  LoggingInterceptor: jest.fn(),
}));

jest.mock('helmet', () => jest.fn(() => jest.fn()));

jest.mock('express', () => ({
  json: jest.fn(() => jest.fn()),
  urlencoded: jest.fn(() => jest.fn()),
  // Provider callbacks keep their raw bytes for signature checks (FR-013).
  raw: jest.fn(() => jest.fn()),
  // machineRouteIntake builds a router and registers per-route classifiers.
  Router: jest.fn(() => ({ all: jest.fn(), use: jest.fn() })),
}));

jest.mock('fs', () => ({
  writeFileSync: jest.fn(),
}));

jest.mock('nest-winston', () => ({
  WINSTON_MODULE_NEST_PROVIDER: 'WINSTON_MODULE_NEST_PROVIDER',
}));

import { NestFactory } from '@nestjs/core';

describe('main.ts bootstrap', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = { ...originalEnv };
    // Default to non-production
    delete process.env.NODE_ENV;
    delete process.env.SWAGGER_ENABLED;
    delete process.env.SWAGGER_EXPORT;
    delete process.env.PORT;
    delete process.env.FRONTEND_URL;
    delete process.env.MARKETING_URL;
    // Explicit synthetic deployment settings: none is compiled in (INV-TRUTH-247).
    process.env.TRUST_PROXY_HOPS = '1';
    process.env.API_PUBLIC_URL = 'https://api.example.test';
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('should call NestFactory.create with AppModule', async () => {
    // Re-require to trigger bootstrap
    jest.isolateModules(() => {
      require('./main');
    });
    // Allow microtask queue to flush
    await new Promise((r) => setTimeout(r, 100));

    expect(NestFactory.create).toHaveBeenCalled();
  });

  it('should enable shutdown hooks', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.enableShutdownHooks).toHaveBeenCalled();
  });

  it('should set global prefix to api/v1', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.setGlobalPrefix).toHaveBeenCalledWith('api/v1');
  });

  it('should enable CORS', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.enableCors).toHaveBeenCalled();
  });

  it('should use global validation pipes', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.useGlobalPipes).toHaveBeenCalled();
  });

  it('should listen on default port 3000', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.listen).toHaveBeenCalledWith(3000, '0.0.0.0');
  });

  it('should listen on PORT from env', async () => {
    process.env.PORT = '4000';
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.listen).toHaveBeenCalledWith('4000', '0.0.0.0');
  });

  it('should use helmet middleware', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    // helmet() is called via app.use()
    expect(mockApp.use).toHaveBeenCalled();
  });

  it('should setup Swagger in explicit development', async () => {
    process.env.NODE_ENV = 'development';
    const { SwaggerModule } = require('@nestjs/swagger');
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(SwaggerModule.setup).toHaveBeenCalled();
  });

  it('should skip runtime Swagger when NODE_ENV is unset (INV-SEC-057)', async () => {
    const { SwaggerModule } = require('@nestjs/swagger');
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(SwaggerModule.setup).not.toHaveBeenCalled();
  });

  it('should skip runtime Swagger in production', async () => {
    process.env.NODE_ENV = 'production';
    const { SwaggerModule } = require('@nestjs/swagger');
    SwaggerModule.setup.mockClear();
    SwaggerModule.createDocument.mockClear();

    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(SwaggerModule.setup).not.toHaveBeenCalled();
  });

  it('does not let SWAGGER_ENABLED expose the unreleased contract in production', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SWAGGER_ENABLED = 'true';
    const { SwaggerModule } = require('@nestjs/swagger');
    SwaggerModule.setup.mockClear();

    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(SwaggerModule.setup).not.toHaveBeenCalled();
  });

  it('should export OpenAPI spec when SWAGGER_EXPORT=true', async () => {
    process.env.SWAGGER_EXPORT = 'true';
    const fs = require('fs');
    // Export mode terminates the process once the spec is written; without
    // this stub the real process.exit(0) would kill the jest worker.
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    // mockApp is module-level and shared, so earlier bootstraps in this file
    // have already called listen(); scope the assertions to THIS run.
    mockApp.listen.mockClear();
    mockApp.close.mockClear();

    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(fs.writeFileSync).toHaveBeenCalledWith(
      './openapi.json',
      expect.any(String),
    );
    // ...and it must not leave a server running behind it.
    expect(mockApp.listen).not.toHaveBeenCalled();
    expect(mockApp.close).toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(0);
    exitSpy.mockRestore();
  });

  it('should export OpenAPI spec under NODE_ENV=production', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SWAGGER_EXPORT = 'true';
    const fs = require('fs');
    const { SwaggerModule } = require('@nestjs/swagger');
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);
    mockApp.listen.mockClear();
    mockApp.close.mockClear();

    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(SwaggerModule.createDocument).toHaveBeenCalled();
    expect(fs.writeFileSync).toHaveBeenCalledWith(
      './openapi.json',
      expect.any(String),
    );
    expect(mockApp.listen).not.toHaveBeenCalled();
    expect(mockApp.close).toHaveBeenCalled();
    expect(exitSpy).toHaveBeenCalledWith(0);
    exitSpy.mockRestore();
  });

  it('should exit nonzero when the production OpenAPI write fails', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SWAGGER_EXPORT = 'true';
    const fs = require('fs');
    fs.writeFileSync.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);

    try {
      jest.isolateModules(() => {
        require('./main');
      });
      await new Promise((r) => setTimeout(r, 100));

      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(exitSpy).not.toHaveBeenCalledWith(0);
    } finally {
      exitSpy.mockRestore();
    }
  });

  it('should exit nonzero when production Swagger setup fails', async () => {
    process.env.NODE_ENV = 'production';
    process.env.SWAGGER_EXPORT = 'true';
    const { SwaggerModule } = require('@nestjs/swagger');
    SwaggerModule.setup.mockImplementationOnce(() => {
      throw new Error('Swagger setup failed');
    });
    const exitSpy = jest
      .spyOn(process, 'exit')
      .mockImplementation((() => undefined) as never);

    try {
      jest.isolateModules(() => {
        require('./main');
      });
      await new Promise((r) => setTimeout(r, 100));

      expect(exitSpy).toHaveBeenCalledWith(1);
      expect(exitSpy).not.toHaveBeenCalledWith(0);
    } finally {
      exitSpy.mockRestore();
    }
  });

  it('should restrict CORS origins in production (F-073 function-origin callback)', async () => {
    process.env.NODE_ENV = 'production';
    process.env.FRONTEND_URL = 'https://portal.example.com/';
    process.env.MARKETING_URL = 'https://www.example.com';

    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    const corsCall = mockApp.enableCors.mock.calls[0][0];
    // F-073: origin is now a function callback, not a static array. Exercise it.
    expect(typeof corsCall.origin).toBe('function');
    expect(corsCall.credentials).toBe(true);
    expect(corsCall.allowedHeaders).toEqual(
      expect.arrayContaining([
        'X-Request-Id',
        'Idempotency-Key',
        'X-Idempotency-Key',
      ]),
    );

    const callOrigin = (origin: string | undefined) => {
      const cb = jest.fn();
      corsCall.origin(origin, cb);
      return cb.mock.calls[0];
    };

    // Allowed origins (trailing slash stripped from FRONTEND_URL) → allow=true
    expect(callOrigin('https://portal.example.com')).toEqual([null, true]);
    expect(callOrigin('https://www.example.com')).toEqual([null, true]);
    // No Origin header (same-origin / curl / server-to-server) → allow=true
    expect(callOrigin(undefined)).toEqual([null, true]);
    // A DISALLOWED origin → allow=FALSE so NestJS omits BOTH
    // Access-Control-Allow-Origin AND Access-Control-Allow-Credentials.
    expect(callOrigin('https://evil.example')).toEqual([null, false]);
  });

  it('should use global interceptors', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    expect(mockApp.useGlobalInterceptors).toHaveBeenCalled();
  });

  // ==========================================================================
  // Coverage: cache-control middleware callback (lines 53-57)
  // ==========================================================================
  it('should register cache-control middleware that sets security headers', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    // Find the middleware callback among app.use calls
    const useCalls = mockApp.use.mock.calls;
    const middlewareFn = useCalls.find(
      (call: unknown[]) => typeof call[0] === 'function' && call[0].length >= 2,
    );
    expect(middlewareFn).toBeDefined();

    if (middlewareFn) {
      const mockRes = { setHeader: jest.fn() };
      const mockNext = jest.fn();
      middlewareFn[0]({}, mockRes, mockNext);
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Cache-Control',
        expect.any(String),
      );
      expect(mockRes.setHeader).toHaveBeenCalledWith('Pragma', 'no-cache');
      expect(mockRes.setHeader).toHaveBeenCalledWith('Expires', '0');
      expect(mockRes.setHeader).toHaveBeenCalledWith(
        'Surrogate-Control',
        'no-store',
      );
      expect(mockNext).toHaveBeenCalled();
    }
  });

  // ==========================================================================
  // Coverage: validation pipe exceptionFactory (lines 96-103)
  // ==========================================================================
  it('should configure validation pipe with exceptionFactory', async () => {
    jest.isolateModules(() => {
      require('./main');
    });
    await new Promise((r) => setTimeout(r, 100));

    // Extract the ValidationPipe config
    const pipeCall = mockApp.useGlobalPipes.mock.calls[0];
    expect(pipeCall).toBeDefined();

    // The pipe instance should have exceptionFactory
    const pipe = pipeCall[0];
    if (pipe && pipe.exceptionFactory) {
      const mockErrors = [
        {
          property: 'email',
          constraints: { isEmail: 'email must be an email' },
        },
        {
          property: 'name',
          constraints: { isNotEmpty: 'name must not be empty' },
        },
      ];
      // Feature 53 FR-002: the one global pipe answers the typed VALIDATION.*
      // envelope (HTTP 400) naming each failing path and constraint.
      const result = pipe.exceptionFactory(mockErrors);
      expect(result.constructor.name).toBe('DomainException');
      expect(result.getStatus()).toBe(400);
      expect(result.code).toBe('VALIDATION.FIELD_INVALID');
      expect(
        result
          .getResponse()
          .details.fields.map((f: { path: string; constraint: string }) => [
            f.path,
            f.constraint,
          ]),
      ).toEqual([
        ['email', 'isEmail'],
        ['name', 'isNotEmpty'],
      ]);
    }
  });
});
