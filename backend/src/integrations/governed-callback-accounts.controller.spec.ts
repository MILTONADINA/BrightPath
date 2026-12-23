import { INestApplication } from '@nestjs/common';
import { randomUUID } from 'crypto';
import request from 'supertest';
import {
  governedApp,
  servedInRelease,
} from '../release-control/governed/testing/governed-http.spec-helper';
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

  it('drafts, publishes and lists with server-derived actor and key', async () => {
    const key = randomUUID();
    const id = randomUUID();
    await draft(body, key).expect(201);
    expect(service.draft).toHaveBeenCalledWith(
      OPERATOR,
      key,
      expect.objectContaining({ keyRefs: ['key-ref-1'] }),
    );
    await http()
      .post(`/provider-callback-accounts/drafts/${id}/publication`)
      .set('Idempotency-Key', key)
      .expect(201);
    expect(service.publish).toHaveBeenCalledWith(OPERATOR, key, id);
    await http().get('/provider-callback-accounts?limit=100').expect(200);
  });

  it('refuses malformed input, a secret field, a missing key and an oversize page', async () => {
    await draft({ ...body, environment: 'staging' }).expect(400);
    await draft({ ...body, secret: 'x' }).expect(400);
    await draft({ ...body, keyRefs: ['a', 'b', 'c'] }).expect(400);
    await draft(body, null).expect(400);
    await draft(body, 'not-a-uuid').expect(400);
    await http().get('/provider-callback-accounts?limit=101').expect(400);
    expect(service.draft).not.toHaveBeenCalled();
    expect(service.list).not.toHaveBeenCalled();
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
