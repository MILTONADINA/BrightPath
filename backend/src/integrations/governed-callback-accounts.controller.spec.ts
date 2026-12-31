import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  governedApp,
  servedInRelease,
} from '../release-control/governed/testing/governed-http.spec-helper';
import { BrightPathValidationPipe } from '../common/validation/brightpath-validation.pipe';
import { DraftCallbackAccountDto } from './dto/governed-callback-accounts.dto';
import { ProviderCallbackAccountsController } from './governed-callback-accounts.controller';
import { ProviderCallbackAccountsService } from './governed-callback-accounts.service';

let bff = true;
jest.mock('../auth/bff-request-intake.guard', () => ({
  hasValidatedBffPrincipal: () => bff,
}));

const OPERATOR = randomUUID();
const service = {
  list: jest.fn().mockResolvedValue({ items: [], nextCursor: null }),
  draft: jest.fn().mockResolvedValue({ id: 'd' }),
  publish: jest.fn().mockResolvedValue({ id: 'd' }),
};
const body = {
  providerOperation: 'payment.fixture',
  environment: 'sandbox',
  providerAccountRef: 'acct-1',
  tenantId: randomUUID(),
  keyRefs: ['key-ref-1'],
  enabled: true,
};

describe('J139 routes (GR-AC5)', () => {
  let app: INestApplication;
  const http = () => request(app.getHttpServer());
  const draft = (payload: object, key: string | null = randomUUID()) => {
    const call = http().post('/provider-callback-accounts/drafts');
    return (key ? call.set('Idempotency-Key', key) : call).send(payload);
  };

  beforeAll(async () => {
    app = await governedApp(
      ProviderCallbackAccountsController,
      [{ provide: ProviderCallbackAccountsService, useValue: service }],
      () => ({ user: { sub: OPERATOR } }),
    );
  });
  afterAll(() => app.close());
  beforeEach(() => {
    bff = true;
    jest.clearAllMocks();
  });

  // FINDING for the owner: the draft names the account's tenant in the body,
  // and the real role guard refuses a tenant-less operator that supplies one.
  // The route declares no cross-tenant resource target, so it drafts for nobody.
  it('the real role guard refuses an operator draft that names a tenant', async () => {
    await draft(body).expect(403);
    expect(service.draft).not.toHaveBeenCalled();
  });

  it('publishes and lists with server-derived actor and key', async () => {
    const key = randomUUID();
    const id = randomUUID();
    await http()
      .post(`/provider-callback-accounts/drafts/${id}/publication`)
      .set('Idempotency-Key', key)
      .expect(201);
    expect(service.publish).toHaveBeenCalledWith(OPERATOR, key, id);
    await http().get('/provider-callback-accounts?limit=100').expect(200);
  });

  it('refuses a missing key and an oversize page', async () => {
    const publication = `/provider-callback-accounts/drafts/${randomUUID()}/publication`;
    await http().post(publication).expect(400);
    await http().post(publication).set('Idempotency-Key', 'no').expect(400);
    await http().get('/provider-callback-accounts?limit=101').expect(400);
    expect(service.publish).not.toHaveBeenCalled();
    expect(service.list).not.toHaveBeenCalled();
  });

  // The draft body cannot reach the pipe over the route (above), so its
  // validation is held on the pipe the application installs.
  it('validates the draft body and refuses a secret field', async () => {
    const check = (value: object) =>
      new BrightPathValidationPipe().transform(value, {
        type: 'body',
        metatype: DraftCallbackAccountDto,
      });
    await expect(check(body)).resolves.toBeInstanceOf(DraftCallbackAccountDto);
    for (const bad of [
      { environment: 'staging' },
      { secret: 'x' },
      { keyRefs: ['a', 'b', 'c'] },
    ])
      await expect(check({ ...body, ...bad })).rejects.toBeDefined();
  });

  it('refuses a request without a BFF operator session', async () => {
    bff = false;
    await draft(body).expect(403);
    expect(service.draft).not.toHaveBeenCalled();
  });

  it('serves no route in a release runtime', async () => {
    expect(await servedInRelease(ProviderCallbackAccountsController)).toEqual(
      [],
    );
  });
});
