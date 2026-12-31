import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { HttpExceptionFilter } from '../common/filters/http-exception.filter';
import type { PriceListInForce } from '../platform-pricing/price-list.types';
import { SignupPersonBffController } from './signup-person-bff.controller';
import { SIGNUP_PERSON_BFF_RUNTIME } from './signup-person-bff.runtime';
import { SignupPersonBffService } from './signup-person-bff.service';
import {
  bffFixture,
  origin,
  sessionRow,
} from './signup-integration.spec-helper';
import { challengeId } from '../auth/self-signup/signup.spec-helper';

const price = (currency: 'KES' | 'USD', unit: string) => ({
  currency,
  period: 'term' as const,
  unit_minor: unit,
  minimum_minor: '100',
  prepaid: true as const,
  all_modules: true as const,
  setup_fee_minor: '0' as const,
  sms_pricing: 'at_cost' as const,
});
const version = (id: string) => ({
  id,
  version: 2,
  effective_at: '2026-01-01T00:00:00.000Z',
  tax: null,
});
const published: PriceListInForce = {
  status: 'available',
  price_list: {
    ...version('list-1'),
    prices: {
      KENYA: price('KES', '12345'),
      AFRICA: price('USD', '91'),
      WORLD: price('USD', '210'),
    },
  },
  region_map: { ...version('map-1'), countries: { KE: 'KENYA' } },
  trial_terms: {
    ...version('terms-1'),
    terms: { length_days: 21, sms_allowance: 5 },
  },
};
const shown = (currency: string, unit: string) => ({
  currency,
  period: 'term',
  unit_minor: unit,
  minimum_minor: '100',
});

const headers = {
  Origin: origin,
  'Sec-Fetch-Site': 'same-origin',
  'Sec-Fetch-Mode': 'cors',
  'Sec-Fetch-Dest': 'empty',
};

/** P8-61: the person sees the published price before their school exists. */
describe('the published price on the pre-school sign-up session', () => {
  let app: INestApplication<App> | undefined;
  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function serve(
    stage: 'register' | 'confirm_email' | 'school_details',
    find: () => Promise<PriceListInForce>,
  ) {
    const f = bffFixture();
    f.query.mockResolvedValue([
      sessionRow({ stage, challenge_id: challengeId }),
    ]);
    const reader = { find: jest.fn(find) };
    const service = new SignupPersonBffService(
      f.sessions,
      f.person,
      f.registrations,
      null,
      reader,
    );
    const module = await Test.createTestingModule({
      controllers: [SignupPersonBffController],
      providers: [
        {
          provide: SIGNUP_PERSON_BFF_RUNTIME,
          useValue: { ...f.runtime, service },
        },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
    const browser = {
      ...headers,
      Cookie: `__Host-bp_session=${f.handle}`,
      'X-BP-CSRF': f.policy.csrfToken(f.handle),
    };
    const http = () => request(app!.getHttpServer());
    const resume = () => http().get('/practice/signup/resume').set(browser);
    return { f, reader, http, browser, resume };
  }

  const expected = {
    status: 'published',
    trial_days: 21,
    price_list_version_id: 'list-1',
    region_map_version_id: 'map-1',
    countries: { KE: 'KENYA' },
    regions: {
      KENYA: shown('KES', '12345'),
      AFRICA: shown('USD', '91'),
      WORLD: shown('USD', '210'),
    },
  };

  it('shows the approved price to a confirmed person, on resume and on confirm', async () => {
    const resumed = await serve('school_details', async () => published);
    const reply = await resumed.resume().expect(200);
    expect(reply.body).toEqual({ stage: 'school_details', price: expected });
    await app!.close();

    const confirming = await serve('confirm_email', async () => published);
    const confirmed = await confirming
      .http()
      .post('/practice/signup/confirm')
      .set(confirming.browser)
      .send({ code: '000001' })
      .expect(200);
    expect(confirmed.body).toEqual({
      stage: 'school_details',
      price: expected,
    });
  });

  it.each(['register', 'confirm_email'] as const)(
    'gives no price at the %s stage and reads none',
    async (stage) => {
      const s = await serve(stage, async () => published);
      const reply = await s.resume().expect(200);
      expect(reply.body).toEqual({ stage });
      expect(s.reader.find).not.toHaveBeenCalled();
    },
  );

  it('gives nothing without the sign-up session, or with another credential', async () => {
    const s = await serve('school_details', async () => published);
    await s.http().get('/practice/signup/resume').set(headers).expect(403);
    await s.resume().set('Authorization', 'Bearer synthetic').expect(403);
    s.f.query.mockResolvedValue([]);
    await s.resume().expect(401);
    expect(s.reader.find).not.toHaveBeenCalled();
  });

  it('states that nothing is published rather than showing a price', async () => {
    const s = await serve('school_details', async () => ({
      status: 'unavailable',
      price_list: null,
      region_map: null,
      trial_terms: null,
    }));
    const reply = await s.resume().expect(200);
    expect(reply.body).toEqual({
      stage: 'school_details',
      price: { status: 'unpublished' },
    });
  });

  it('states a failed read, and does not block the school step', async () => {
    const s = await serve('school_details', async () => {
      throw new Error('synthetic read failure');
    });
    const reply = await s.resume().expect(200);
    expect(reply.body).toEqual({
      stage: 'school_details',
      price: { status: 'unreadable' },
    });
  });
});
