import { ExecutionContext, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request = require('supertest');
import { SupabaseGuard } from '../../auth/supabase.guard';
import { BrightPathValidationPipe } from '../../common/validation/brightpath-validation.pipe';
import { AssetJourneyAdmissionGuard } from './asj-admission.guard';
import { AssetJourneyAlertsController } from './asj-alerts.controller';
import { AssetJourneyAlertsService } from './asj-alerts.service';

/**
 * INV-VERIFY-203 over HTTP: GET /assets/stores/alerts no longer pages by
 * offset, so a retired `page` (any value) is refused by the production
 * validation pipe before the service runs, never honoured or ignored.
 */
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const allow = {
  canActivate(context: ExecutionContext) {
    context.switchToHttp().getRequest().user = {
      sub: 'admin-1',
      tenant_id: 'tenant-a',
    };
    return true;
  },
};

describe('INV-VERIFY-203 store alerts refuse the retired page over HTTP', () => {
  let app: INestApplication;
  const list = jest.fn(async () => ({
    data: [],
    pagination: 'LIVE_KEYSET',
    next_cursor: null,
  }));

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AssetJourneyAlertsController],
      providers: [{ provide: AssetJourneyAlertsService, useValue: { list } }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue(allow)
      .overrideGuard(AssetJourneyAdmissionGuard)
      .useValue(allow)
      .compile();
    app = module.createNestApplication();
    app.setGlobalPrefix('api/v1');
    app.useGlobalPipes(new BrightPathValidationPipe());
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => list.mockClear());

  const get = (query: string) =>
    request(app.getHttpServer()).get(
      `/api/v1/assets/stores/alerts?organizationId=${SCHOOL}${query}`,
    );

  it('answers a cursorless first page through the service', async () => {
    await get('&limit=2').expect(200);
    expect(list).toHaveBeenCalledWith(
      'admin-1',
      SCHOOL,
      'tenant-a',
      undefined,
      2,
    );
  });

  it.each(['&page=2', '&page=1', '&limit=2&page=2', '&offset=2', '&skip=2'])(
    'refuses %s with 400 and never reads',
    async (query) => {
      await get(query).expect(400);
      expect(list).not.toHaveBeenCalled();
    },
  );
});
