/**
 * Route-resolution regression test for GET /communication/messages/stats.
 *
 * `stats` is a LITERAL segment that must resolve to MessagesController.getStats.
 * Two orderings have to hold for that, and neither is visible to a normal unit
 * test (those call handlers directly and never touch the router):
 *   1. within MessagesController, @Get('stats') is declared above the ':id'
 *      handlers;
 *   2. in communication.module.ts, MessagesController is listed BEFORE
 *      CommunicationMessagesReadController, whose @Get('messages/:id') runs a
 *      ParseUUIDPipe.
 *
 * When either ordering breaks, that pipe rejects "stats" with a 400 — not even
 * a clean 404 — and because apps/portal/.../MessageStats.tsx reads every card
 * as `stats?.x || 0`, all four KPI cards (Total / Sent / Received / Unread)
 * render 0 for every tenant with no error, no toast and no empty state.
 *
 * The controller list below is READ OUT OF the real CommunicationModule
 * metadata rather than hardcoded, so reordering that array reorders these
 * registrations and this spec goes red. (Booting the whole real module isn't an
 * option here — its notification/email graph blocks on init — but the router,
 * the guards and the real ParseUUIDPipe are all genuinely exercised.)
 */
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ExecutionContext, Type } from '@nestjs/common';
import { APP_FILTER, APP_INTERCEPTOR } from '@nestjs/core';
import { IncomingMessage, ServerResponse } from 'http';
import { Duplex } from 'stream';
import { CommunicationModule } from './communication.module';
import { MessagesController } from './messages.controller';
import { CommunicationMessagesReadController } from './communication-messages-read.controller';
import { MessagesService } from './messages.service';
import { CommunicationService } from './communication.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';

const STATS = { sent: 12, received: 34, unread: 5, total: 46 };

const messagesService = { getStats: jest.fn().mockResolvedValue(STATS) };
const communicationService = {
  getMessage: jest.fn().mockResolvedValue({ id: 'm1' }),
  getMessages: jest.fn().mockResolvedValue({ data: [] }),
};

const setUser = {
  canActivate: (ctx: ExecutionContext) => {
    const req = ctx.switchToHttp().getRequest();
    req.user = { sub: 'u1', tenant_id: 't1' };
    return true;
  },
};

/**
 * Exercise the real Express/Nest router without opening a network socket.
 *
 * WHY: managed development sandboxes reject listen(2) with EPERM, which made
 * this regression spec fail before it could protect users from the all-zero
 * message KPI symptom. An in-memory HTTP stream keeps the real router, guards,
 * interceptor, exception filter and ParseUUIDPipe in the request path.
 */
async function injectGet(app: INestApplication, path: string) {
  const socket = new Duplex({
    read() {},
    write(_chunk, _encoding, callback) {
      callback();
    },
  });
  const request = new IncomingMessage(socket);
  request.method = 'GET';
  request.url = path;
  request.headers = { host: 'localhost' };

  const response = new ServerResponse(request);
  response.assignSocket(socket);
  let responseBody = '';
  const end = response.end.bind(response);
  response.end = ((chunk?: unknown, encoding?: BufferEncoding) => {
    if (chunk) {
      responseBody += Buffer.isBuffer(chunk)
        ? chunk.toString()
        : Buffer.from(String(chunk), encoding).toString();
    }
    return end(chunk as never, encoding);
  }) as typeof response.end;

  const finished = new Promise<void>((resolve, reject) => {
    response.once('finish', resolve);
    response.once('error', reject);
    socket.once('error', reject);
  });

  app.getHttpAdapter().getInstance()(request, response);
  await finished;

  return {
    status: response.statusCode,
    body: responseBody ? JSON.parse(responseBody) : undefined,
  };
}

/**
 * The two controllers that compete for `communication/messages/stats`, in the
 * exact relative order the real module registers them.
 */
const orderedControllers = (
  Reflect.getMetadata('controllers', CommunicationModule) as Type<unknown>[]
).filter(
  (c) => c === MessagesController || c === CommunicationMessagesReadController,
);

describe('communication messages route resolution (stats vs :id)', () => {
  jest.setTimeout(60000);
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef: TestingModule = await Test.createTestingModule({
      controllers: orderedControllers,
      providers: [
        { provide: MessagesService, useValue: messagesService },
        { provide: CommunicationService, useValue: communicationService },
        { provide: APP_INTERCEPTOR, useClass: ResponseInterceptor },
        { provide: APP_FILTER, useClass: HttpExceptionFilter },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(setUser)
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api/v1');
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('registers MessagesController before the :id controller in the real module', () => {
    // Sanity-check the fixture: if this inverts, the HTTP test below would be
    // asserting an ordering the production app does not actually have.
    expect(orderedControllers).toEqual([
      MessagesController,
      CommunicationMessagesReadController,
    ]);
  });

  it('GET /communication/messages/stats resolves to getStats (NOT the :id 400)', async () => {
    const res = await injectGet(
      app,
      '/api/v1/communication/messages/stats',
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(STATS);
    expect(messagesService.getStats).toHaveBeenCalledWith('u1', 't1');
    // The literal route won outright — the param handler never saw the request.
    expect(communicationService.getMessage).not.toHaveBeenCalled();
  });

  it('still 400s a genuinely non-UUID id, proving the :id pipe is live', async () => {
    // Without this, the test above could pass vacuously: if the param route
    // stopped validating, "stats" would never have been at risk in the first
    // place and the guard would be meaningless.
    const res = await injectGet(
      app,
      '/api/v1/communication/messages/not-a-uuid',
    );
    expect(res.status).toBe(400);
    expect(communicationService.getMessage).not.toHaveBeenCalled();
  });
});
