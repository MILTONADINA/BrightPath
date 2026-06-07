import { Test, TestingModule } from '@nestjs/testing';
import axios from 'axios';
import { FinanceMomoService } from './finance-momo.service';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const U = 'user-1';

describe('FinanceMomoService', () => {
  let service: FinanceMomoService;
  let gateways: { get: jest.Mock };

  beforeEach(async () => {
    gateways = { get: jest.fn().mockResolvedValue(null) };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FinanceMomoService,
        { provide: FinanceGatewaySettingsService, useValue: gateways },
      ],
    }).compile();
    service = module.get(FinanceMomoService);
  });

  afterEach(() => jest.clearAllMocks());

  const dto = { phone: '256772', amount: 100, reference: 'ref-1' };

  it('returns not-configured when no gateway / collection_url', async () => {
    expect(await service.initiate(U, 'mtn', dto)).toEqual({
      success: false,
      status: 'failed',
      error_message: 'Gateway not configured',
    });
  });

  it('posts the request-to-pay + returns pending on success', async () => {
    gateways.get.mockResolvedValueOnce({
      is_enabled: true,
      collection_url: 'https://momo.example/pay',
      api_key: 'k',
      subscription_key: 'sub',
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: { transactionId: 'tx-9' },
    } as any);
    const res = await service.initiate(U, 'mtn', dto);
    expect(res).toEqual({
      success: true,
      status: 'pending',
      transaction_id: 'tx-9',
    });
    expect(mockedAxios.post.mock.calls[0][0]).toBe('https://momo.example/pay');
    expect(
      (mockedAxios.post.mock.calls[0][2] as any).headers[
        'Ocp-Apim-Subscription-Key'
      ],
    ).toBe('sub');
  });

  it('fails gracefully on a provider error', async () => {
    gateways.get.mockResolvedValueOnce({
      is_enabled: true,
      collection_url: 'https://momo.example/pay',
      api_key: 'k',
    });
    mockedAxios.post.mockRejectedValueOnce(new Error('timeout'));
    const res = await service.initiate(U, 'airtel', dto);
    expect(res).toEqual({
      success: false,
      status: 'failed',
      error_message: 'timeout',
    });
  });
});
