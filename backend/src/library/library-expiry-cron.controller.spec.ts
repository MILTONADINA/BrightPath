import request from 'supertest';
import { readFileSync } from 'fs';
import { join } from 'path';
import { INestApplication, Logger } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { CronSecretGuard } from '../common/guards/cron-secret.guard';
import { LibraryExpiryCronController } from './library-expiry-cron.controller';
import { LibraryService } from './library.service';

/**
 * The scheduled release of lapsed holds (FR-019). The sweep itself (bounded,
 * per-tenant, idempotent) is proved in library-circulation.service.spec.ts and
 * library-lifecycle.spec.ts; what is asserted here is the part that cannot be
 * seen from inside it:
 *  - the route is reachable ONLY with the cron bearer (fail-closed when unset),
 *  - it runs the real sweep and reports the count and nothing else,
 *  - a failing sweep is not reported as ok, so the scheduler sees the run fail,
 *  - the route is actually registered on a schedule (a controller nobody calls
 *    leaves every lapsed hold to the next loan or claim to release).
 */
describe('LibraryExpiryCronController', () => {
  const SECRET = 'cron-secret-for-the-library-sweep';
  let app: INestApplication;
  let sweep: jest.Mock;
  let log: jest.SpyInstance;
  let previousSecret: string | undefined;

  beforeEach(async () => {
    previousSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = SECRET;
    sweep = jest.fn().mockResolvedValue(3);
    log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryExpiryCronController],
      providers: [
        { provide: LibraryService, useValue: { expireReservations: sweep } },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    if (previousSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousSecret;
    jest.restoreAllMocks();
    await app.close();
  });

  const call = () => request(app.getHttpServer());
  const PATH = '/internal/cron/library-reservation-expiry';

  it('releases the lapsed holds and reports only how many', async () => {
    const res = await call().get(PATH).set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true, released: 3 });
    // The sweep runs once with its own bounds: the route chooses no tenant or limit.
    expect(sweep).toHaveBeenCalledTimes(1);
    expect(sweep).toHaveBeenCalledWith();
    // One redacted line: an event and a count, no identifier of any kind.
    expect(log).toHaveBeenCalledWith(
      JSON.stringify({ event: 'library.reservation.sweep', released: 3 }),
    );
  });

  it('is refused without the cron bearer, with a wrong one, and when no secret is configured', async () => {
    expect((await call().get(PATH)).status).toBe(401);
    expect(
      (await call().get(PATH).set('Authorization', 'Bearer not-the-secret'))
        .status,
    ).toBe(401);
    expect((await call().get(PATH).set('Authorization', SECRET)).status).toBe(
      401,
    );
    delete process.env.CRON_SECRET;
    expect(
      (await call().get(PATH).set('Authorization', `Bearer ${SECRET}`)).status,
    ).toBe(401);
    expect(sweep).not.toHaveBeenCalled();
  });

  it('does not report ok when the sweep fails: the scheduler must see the run fail', async () => {
    sweep.mockRejectedValueOnce(new Error('database unavailable'));
    const res = await call().get(PATH).set('Authorization', `Bearer ${SECRET}`);
    expect(res.status).toBe(500);
    expect(res.body).not.toMatchObject({ ok: true });
  });

  it('is guarded by the cron secret, hidden from the public contract, and scheduled', () => {
    const guards = Reflect.getMetadata(
      '__guards__',
      LibraryExpiryCronController,
    ) as unknown[];
    expect(guards).toContain(CronSecretGuard);
    expect(Reflect.getMetadata('path', LibraryExpiryCronController)).toBe(
      'internal/cron',
    );
    // A sweep is internal: it is excluded from the OpenAPI document and the SDKs.
    expect(
      Reflect.getMetadata(
        'swagger/apiExcludeController',
        LibraryExpiryCronController,
      ),
    ).toBeTruthy();
    const { crons } = JSON.parse(
      readFileSync(join(__dirname, '..', '..', 'vercel.json'), 'utf8'),
    ) as { crons: Array<{ path: string; schedule: string }> };
    const entry = crons.filter((cron) => cron.path === `/api/v1${PATH}`);
    // Registered exactly once, and often: a lapsed hold also releases itself on the
    // next loan or claim, so the sweep is what keeps the shelf honest in between.
    expect(entry).toEqual([
      { path: `/api/v1${PATH}`, schedule: '*/5 * * * *' },
    ]);
  });
});
