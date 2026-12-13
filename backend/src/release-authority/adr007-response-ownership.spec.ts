/** INV-AUTHZ-043: refusal preservation; zero HANDLER bytes, not zero 503 bytes. */
import {
  Controller,
  HttpCode,
  Logger,
  Next,
  Post,
  Res,
  StreamableFile,
  type INestApplication,
} from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import { Readable } from 'node:stream';
import request = require('supertest');
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { ReleaseAuthorityFenceInterceptor } from './release-authority-fence.interceptor';
import {
  RELEASE_AUTHORITY_BOOT,
  RELEASE_AUTHORITY_GATE,
} from './release-authority-gate.helper';
import { ReleaseAuthorityGate } from './release-authority-gate.service';
import { ReleaseAuthorityStore } from './release-authority-store.service';
import {
  discardStagedCookies,
  guardPassthroughResponse,
  responseOwnership,
  responseStarted,
} from './release-authority-response-ownership.helper';
import { passthroughAuthority } from './testing/passthrough-http.fixtures';
import { productionInterceptors } from './production-response-chain.spec-helper';
import { SentryService } from '../common/monitoring/sentry.service';

let handled = 0;
let emit: (res: Response) => unknown = () => ({ ok: true });
let stream: Readable;
@Controller('auth/web-session')
class HostileController {
  @Post('login')
  raw(@Res() res: Response) {
    handled++;
    res.end('HANDLER-SECRET');
  }
  @Post('refresh')
  streamed() {
    handled++;
    stream = Readable.from(['HANDLER-SECRET']);
    return new StreamableFile(stream);
  }
  @HttpCode(200)
  @Post('logout')
  passthrough(@Res({ passthrough: true }) res: Response) {
    handled++;
    return emit(res);
  }
}
@Controller()
class NextController {
  next(
    @Next() _next: NextFunction,
    @Res({ passthrough: true }) _res: Response,
  ) {}
}

describe('INV-AUTHZ-043 raw and passthrough attacks over real HTTP gate/fence', () => {
  const env = { ...process.env };
  const authority = passthroughAuthority([HostileController]);
  let app: INestApplication;
  let gate: ReleaseAuthorityGate;
  let signals: jest.SpyInstance;
  let emitted = 0;
  const beforeDenial: number[] = [];
  beforeAll(async () => {
    process.env.NODE_ENV = 'production';
    signals = jest.spyOn(Logger.prototype, 'warn');
    const module = await Test.createTestingModule({
      controllers: [HostileController],
      providers: [
        { provide: ReleaseAuthorityStore, useValue: authority.store },
        { provide: RELEASE_AUTHORITY_BOOT, useValue: authority.boot },
        ReleaseAuthorityGate,
        { provide: RELEASE_AUTHORITY_GATE, useExisting: ReleaseAuthorityGate },
        { provide: APP_GUARD, useClass: ReleaseAdmissionGuard },
        ReleaseAuthorityFenceInterceptor,
        {
          provide: SentryService,
          useValue: {
            setUser: () => undefined,
            clearUser: () => undefined,
            captureException: () => undefined,
          },
        },
        ...productionInterceptors(),
      ],
    }).compile();
    gate = module.get(ReleaseAuthorityGate);
    const deny = gate.deny.bind(gate);
    jest.spyOn(gate, 'deny').mockImplementation((reason) => {
      beforeDenial.push(emitted);
      return deny(reason);
    });
    app = module.createNestApplication({ logger: false });
    app.setGlobalPrefix('api/v1');
    app.use((_req: Request, res: Response, next: NextFunction) => {
      // Observe the real socket before every application denial. Exception
      // serialization happens afterwards and is allowed to emit the typed 503.
      const write = res.socket?.write;
      if (!res.socket || !write) throw new Error('HTTP socket missing');
      const socket = res.socket;
      jest.spyOn(socket, 'write').mockImplementation(function (
        ...args: Parameters<typeof write>
      ) {
        emitted++;
        return write.apply(socket, args);
      });
      next();
    });
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    jest.restoreAllMocks();
    process.env = env;
  });
  beforeEach(() => {
    handled = 0;
    emitted = 0;
    beforeDenial.length = 0;
    signals.mockClear();
  });

  async function refused(path: string, reason: string) {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/auth/web-session/${path}`)
      .expect(503);
    expect(res.body.code).toBe('RELEASE_AUTHORITY_UNAVAILABLE');
    expect(res.text).not.toContain('HANDLER-SECRET');
    expect(beforeDenial.length).toBeGreaterThan(0);
    expect(beforeDenial).toEqual(beforeDenial.map(() => 0));
    expect(signals).toHaveBeenCalledWith(
      `release_authority_denied_total{reason=${reason}}`,
    );
  }
  it('gate refuses handler-owned @Res before execution despite a byte bound', async () => {
    await refused('login', 'RAW_RESPONSE_ADAPTER_NOT_INSTALLED');
    expect(handled).toBe(0);
  });
  it('fence independently refuses handler-owned @Res if stage two were bypassed', async () => {
    jest.spyOn(gate, 'completeAdmission').mockResolvedValueOnce(undefined);
    await refused('login', 'RAW_RESPONSE_UNFENCED');
    expect(handled).toBe(0);
    jest.mocked(gate.completeAdmission).mockRestore();
  });
  it('StreamableFile is refused and destroyed even though both admission checks have run', async () => {
    await refused('refresh', 'STREAM_INTERVAL_UNDECLARED');
    expect(handled).toBe(1);
    expect(stream.destroyed).toBe(true);
  });
  it.each([
    'write',
    'end',
    'writeHead',
    'flushHeaders',
    'writeContinue',
    'writeProcessing',
    'writeEarlyHints',
  ] as const)('passthrough %s cannot emit its first byte', async (method) => {
    emit = (res) => {
      switch (method) {
        case 'write':
          return res.write('HANDLER-SECRET');
        case 'end':
          return res.end('HANDLER-SECRET');
        case 'writeHead':
          return res.writeHead(200);
        case 'flushHeaders':
          return res.flushHeaders();
        case 'writeContinue':
          return res.writeContinue();
        case 'writeProcessing':
          return res.writeProcessing();
        case 'writeEarlyHints':
          return res.writeEarlyHints({ link: '</secret>; rel=preload' });
      }
    };
    await refused('logout', 'RAW_RESPONSE_UNFENCED');
    expect(handled).toBe(1);
  });
  it.each([false, true])(
    'a caught emission is still refused (during toJSON=%s)',
    async (duringJson) => {
      const swallowed = (res: Response) => {
        try {
          res.write('HANDLER-SECRET');
        } catch {
          /* hostile handler swallows refusal */
        }
        return { ok: true };
      };
      emit = (res) =>
        duringJson ? { toJSON: () => swallowed(res) } : swallowed(res);
      await refused('logout', 'RAW_RESPONSE_UNFENCED');
    },
  );
  it('keeps the guard during JSON serialization even if the emitting call throws', async () => {
    emit = (res) => ({ toJSON: () => res.end('HANDLER-SECRET') });
    await refused('logout', 'RAW_RESPONSE_UNFENCED');
  });
  it('always classifies @Next as handler-owned even beside passthrough @Res', () => {
    expect(
      responseOwnership(NextController, NextController.prototype.next),
    ).toBe('HANDLER_OWNED');
  });
});

describe('#909 review P2: discardStagedCookies', () => {
  it('restores the exact own emitting-method descriptor before framework serialization', () => {
    const write = jest.fn();
    const response = { write };
    Object.defineProperty(response, 'write', {
      value: write,
      configurable: true,
      enumerable: false,
      writable: false,
    });
    const original = Object.getOwnPropertyDescriptor(response, 'write');
    const refuse = jest.fn((): never => {
      throw new Error('emission refused');
    });
    const guard = guardPassthroughResponse(response, refuse);
    expect(() => response.write()).toThrow('emission refused');
    expect(guard.violated()).toBe(true);
    expect(write).not.toHaveBeenCalled();
    guard.lift();
    expect(Object.getOwnPropertyDescriptor(response, 'write')).toEqual(
      original,
    );
    response.write();
    expect(write).toHaveBeenCalledTimes(1);
    expect(Object.hasOwn(response, 'end')).toBe(false);
  });

  it.each([undefined, null, 'response', 0, false])(
    'does not consider non-response %s started',
    (value) => {
      expect(responseStarted(value)).toBe(false);
      const guard = guardPassthroughResponse(value, (): never => {
        throw new Error('unexpected emission');
      });
      expect(guard.violated()).toBe(false);
      expect(() => guard.lift()).not.toThrow();
    },
  );

  it('removes a staged Set-Cookie only while the header block is unsent', () => {
    const removeHeader = jest.fn();
    discardStagedCookies({ headersSent: false, removeHeader });
    expect(removeHeader).toHaveBeenCalledWith('Set-Cookie');
    removeHeader.mockClear();
    discardStagedCookies({ headersSent: true, removeHeader });
    discardStagedCookies({ writableEnded: true, removeHeader });
    expect(removeHeader).not.toHaveBeenCalled();
  });

  it('ignores values that are not a response', () => {
    expect(() => discardStagedCookies(undefined)).not.toThrow();
    expect(() => discardStagedCookies('response')).not.toThrow();
    expect(() => discardStagedCookies({ headersSent: false })).not.toThrow();
  });
});

describe('passthrough guard edges', () => {
  it('responseStarted is false for anything that is not a response object', () => {
    expect(responseStarted(undefined)).toBe(false);
    expect(responseStarted(null)).toBe(false);
    expect(responseStarted('sent')).toBe(false);
  });

  it('lift restores an emitting method the response owned before the guard', () => {
    const ownWrite = jest.fn(() => true);
    const response: Record<string, unknown> = { write: ownWrite };
    const guard = guardPassthroughResponse(response, () => {
      throw new Error('refused');
    });
    expect(() => (response.write as () => void)()).toThrow('refused');
    expect(guard.violated()).toBe(true);
    guard.lift();
    expect(response.write).toBe(ownWrite);
    expect(Object.prototype.hasOwnProperty.call(response, 'end')).toBe(false);
  });

  it('the fence passes a non-HTTP context straight through', () => {
    const handled = Symbol('handled');
    const fence = new ReleaseAuthorityFenceInterceptor({} as never);
    const next = { handle: jest.fn(() => handled) };
    const out = fence.intercept(
      { getType: () => 'rpc' } as never,
      next as never,
    );
    expect(out).toBe(handled);
    expect(next.handle).toHaveBeenCalledTimes(1);
  });
});
