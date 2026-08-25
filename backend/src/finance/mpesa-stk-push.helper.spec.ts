import axios from 'axios';
import {
  MpesaDefinitiveRejectionError,
  MpesaProviderOutcomeUnknownError,
  MpesaRequestNotSentError,
  raiseMpesaStkPush,
} from './mpesa-stk-push.helper';

jest.mock('axios');
const mockedAxios = axios as jest.Mocked<typeof axios>;

const cfg = {
  consumer_key: 'consumer-key',
  consumer_secret: 'consumer-secret',
  business_shortcode: '174379',
  passkey: 'passkey',
  is_sandbox: true,
};
const dto = {
  invoiceId: 'invoice-r124',
  phoneNumber: '254700000000',
  amount: 2500,
};
const nowMs = Date.parse('2026-08-24T12:00:00.000Z');

describe('raiseMpesaStkPush outcome boundary', () => {
  beforeEach(() => jest.resetAllMocks());

  it('classifies token acquisition failure as request-not-sent', async () => {
    mockedAxios.get.mockRejectedValueOnce(new Error('oauth unavailable'));

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).rejects.toBeInstanceOf(
      MpesaRequestNotSentError,
    );
    expect(mockedAxios.post).not.toHaveBeenCalled();
  });

  it('classifies a no-response timeout after POST dispatch as unknown', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'token' },
    });
    const timeout = Object.assign(new Error('timeout'), {
      isAxiosError: true,
      code: 'ECONNABORTED',
    });
    mockedAxios.post.mockRejectedValueOnce(timeout);
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).rejects.toBeInstanceOf(
      MpesaProviderOutcomeUnknownError,
    );
    expect(mockedAxios.post).toHaveBeenCalledTimes(1);
  });

  it('classifies an explicit 4xx provider response as a definite rejection', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'token' },
    });
    const rejected = Object.assign(new Error('bad request'), {
      isAxiosError: true,
      response: { status: 400 },
    });
    mockedAxios.post.mockRejectedValueOnce(rejected);
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).rejects.toBeInstanceOf(
      MpesaDefinitiveRejectionError,
    );
  });

  it('keeps a 5xx response indeterminate because acceptance is unproven', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'token' },
    });
    const unavailable = Object.assign(new Error('provider unavailable'), {
      isAxiosError: true,
      response: { status: 503 },
    });
    mockedAxios.post.mockRejectedValueOnce(unavailable);
    mockedAxios.isAxiosError.mockReturnValueOnce(true);

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).rejects.toBeInstanceOf(
      MpesaProviderOutcomeUnknownError,
    );
  });

  it('returns the provider reconciliation identifiers on acceptance', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'token' },
    });
    mockedAxios.post.mockResolvedValueOnce({
      data: {
        MerchantRequestID: 'merchant-r124',
        CheckoutRequestID: 'checkout-r124',
        ResponseCode: '0',
        ResponseDescription: 'Success',
        CustomerMessage: 'Prompt sent',
      },
    });

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).resolves.toEqual({
      MerchantRequestID: 'merchant-r124',
      CheckoutRequestID: 'checkout-r124',
      ResponseCode: '0',
      ResponseDescription: 'Success',
      CustomerMessage: 'Prompt sent',
    });
  });

  it('treats an incomplete 2xx response as unknown, never as safe-to-retry', async () => {
    mockedAxios.get.mockResolvedValueOnce({
      data: { access_token: 'token' },
    });
    mockedAxios.post.mockResolvedValueOnce({ data: {} });

    await expect(raiseMpesaStkPush(cfg, dto, nowMs)).rejects.toBeInstanceOf(
      MpesaProviderOutcomeUnknownError,
    );
  });
});
