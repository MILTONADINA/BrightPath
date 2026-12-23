/** BP-ERROR-CONTRACT-001 (feature 25): a refusal for missing deployment
 * configuration reaches the wire with a registered code and class, its status,
 * and no secret or setting value. One test per message name, through the real
 * throw site, the real filter and real HTTP.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  Controller,
  Get,
  type INestApplication,
  Logger,
  Param,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { InsightsGeminiService } from '../../analytics/insights-gemini.service';
import { InsightsService } from '../../analytics/insights.service';
import { EmailSenderService } from '../../communication/email/email-sender.service';
import { PaymentProviderQueryService } from '../../finance/payment-provider-query.service';
import { requirePortalUrl } from '../../onboarding/invitation-reissue-delivery.helper';
import { PrismaService } from '../../prisma/prisma.service';
import { SearchService } from '../../search/search.service';
import { HttpExceptionFilter } from '../filters/http-exception.filter';
import { registryEntryFor } from './error-contract.registry';

const SECRET = 'test-value-that-must-not-leave';
const unset = new ConfigService({
  FRONTEND_URL: '',
  MPESA_CONSUMER_KEY: SECRET,
  MPESA_CONSUMER_SECRET: '',
});

async function insights(
  values: Record<string, string>,
  gemini?: Partial<InsightsGeminiService>,
) {
  const builder = Test.createTestingModule({
    providers: [
      InsightsService,
      InsightsGeminiService,
      { provide: PrismaService, useValue: {} },
      {
        provide: ConfigService,
        useValue: { get: (name: string) => values[name] },
      },
    ],
  });
  if (gemini) builder.overrideProvider(InsightsGeminiService).useValue(gemini);
  const module = await builder.compile();
  return module.get(InsightsService);
}

async function search() {
  const module = await Test.createTestingModule({
    providers: [
      SearchService,
      { provide: ConfigService, useValue: { get: () => undefined } },
    ],
  }).compile();
  return module.get(SearchService);
}

async function unsentEmail() {
  const module = await Test.createTestingModule({
    providers: [EmailSenderService, { provide: PrismaService, useValue: {} }],
  }).compile();
  return module
    .get(EmailSenderService)
    .sendEmail({ to: 'person@example.test', subject: 's', html: 'h' });
}

/** Each entry raises the refusal the way production raises it. */
const RAISE: Record<string, () => Promise<unknown>> = {
  GEMINI_NOT_CONFIGURED: async () => (await insights({})).getInsights('t'),
  GEMINI_UNAVAILABLE: async () =>
    (
      await insights(
        { GEMINI_API_KEY: SECRET },
        {
          gatherTenantData: () => Promise.resolve({}),
          callGemini: () => Promise.reject(new Error(`key=${SECRET}`)),
        },
      )
    ).getInsights('t'),
  FRONTEND_NOT_CONFIGURED: () => Promise.resolve(requirePortalUrl(unset)),
  SEARCH_NOT_CONFIGURED: async () => (await search()).getClient(),
  PROVIDER_NOT_CONFIGURED: () =>
    new PaymentProviderQueryService(unset).queryProviderStatus(
      'mpesa',
      'ref-1',
    ),
  // The senders return these two instead of throwing; a caller that passes one
  // on as a refusal reaches the wire with the same class.
  EMAIL_SENDER_NOT_CONFIGURED: async () => {
    const result = await unsentEmail();
    throw new ServiceUnavailableException({ code: result.error });
  },
  SMS_SENDER_NOT_CONFIGURED: () =>
    Promise.reject(
      new ServiceUnavailableException({ code: 'SMS_SENDER_NOT_CONFIGURED' }),
    ),
};

@Controller('refusals')
class Refusals {
  @Get(':name')
  raise(@Param('name') name: string) {
    return RAISE[name]();
  }
}

const notConfigured = 'SERVICE.NOT_CONFIGURED';
const CASES: ReadonlyArray<readonly [string, string]> = [
  ['GEMINI_NOT_CONFIGURED', notConfigured],
  ['GEMINI_UNAVAILABLE', 'PROVIDER.SERVICE.DEGRADED'],
  ['FRONTEND_NOT_CONFIGURED', notConfigured],
  ['SEARCH_NOT_CONFIGURED', notConfigured],
  ['PROVIDER_NOT_CONFIGURED', notConfigured],
  ['EMAIL_SENDER_NOT_CONFIGURED', notConfigured],
  ['SMS_SENDER_NOT_CONFIGURED', notConfigured],
];

/** Sites that raise a configuration refusal as a bare string lose the code. */
const BARE =
  /ServiceUnavailableException\(\s*['"`](?:[A-Z_]+_NOT_CONFIGURED|GEMINI_UNAVAILABLE)/g;
const bare = (sources: ReadonlyArray<readonly [string, string]>) =>
  sources.flatMap(([path, text]) => [...text.matchAll(BARE)].map(() => path));
function production(folder: string): Array<[string, string]> {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return production(path);
    return entry.name.endsWith('.ts') &&
      !/\.(spec|test|spec-helper|d)\.ts$/.test(entry.name)
      ? [[path, readFileSync(path, 'utf8')] as [string, string]]
      : [];
  });
}

describe('configuration refusals on the wire (BP-ERROR-CONTRACT-001)', () => {
  let app: INestApplication;
  beforeAll(async () => {
    for (const level of ['log', 'warn', 'error'] as const)
      jest.spyOn(Logger.prototype, level).mockImplementation(() => undefined);
    const module = await Test.createTestingModule({
      controllers: [Refusals],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });
  afterAll(async () => {
    await app.close();
    jest.restoreAllMocks();
  });

  it.each(CASES)('%s reaches the wire as %s with 503', async (name, target) => {
    const response = await request(app.getHttpServer())
      .get(`/refusals/${name}`)
      .expect(503);
    const entry = registryEntryFor(name);
    expect(entry?.code).toBe(target);
    expect(response.body.error).toMatchObject({
      code: name,
      message_key: entry?.message_key,
      client_transition: entry?.client_transition,
    });
    expect(response.body.error.details).toBeUndefined();
    expect(JSON.stringify(response.body)).not.toContain(SECRET);
  });

  it('flags a planted bare-string refusal and passes a coded one', () => {
    expect(
      bare([
        [
          'planted.ts',
          "throw new ServiceUnavailableException('X_NOT_CONFIGURED');",
        ],
        [
          'coded.ts',
          "throw new ServiceUnavailableException({ code: 'X_NOT_CONFIGURED' });",
        ],
      ]),
    ).toEqual(['planted.ts']);
  });

  it('no production source raises a configuration refusal as a bare string', () => {
    const sources = production(resolve(__dirname, '../..'));
    expect(sources.length).toBeGreaterThan(1000);
    expect(bare(sources)).toEqual([]);
  });
});
