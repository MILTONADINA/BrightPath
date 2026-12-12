import { promises as dns } from 'node:dns';
import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import * as nodemailer from 'nodemailer';
import { resolveSafeSmtpAddress } from './integrations-smtp-port.helper';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

jest.mock('node:dns', () => ({ promises: { lookup: jest.fn() } }));
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const lookup = dns.lookup as jest.Mock;
const createTransport = jest.mocked(nodemailer.createTransport);
const HOST = 'sec042-mail.example';

// INV-SEC-081 (SEC-042): a failed or empty vetting lookup is a refusal, never a
// fallback to the raw hostname that the transport would resolve again.
describe('SEC-042 resolveSafeSmtpAddress fails closed', () => {
  afterEach(() => jest.clearAllMocks());

  it('refuses when the lookup rejects', async () => {
    lookup.mockRejectedValueOnce(new Error('EAI_AGAIN'));
    await expect(resolveSafeSmtpAddress(HOST)).rejects.toThrow(
      'did not resolve',
    );
  });

  it('refuses when the lookup answers empty', async () => {
    lookup.mockResolvedValueOnce([]);
    await expect(resolveSafeSmtpAddress(HOST)).rejects.toThrow(
      'resolved to no address',
    );
  });

  it('refuses a private answer', async () => {
    lookup.mockResolvedValueOnce([{ address: '10.0.0.5', family: 4 }]);
    await expect(resolveSafeSmtpAddress(HOST)).rejects.toThrow('blocked');
  });

  it('refuses a mixed public and private answer', async () => {
    lookup.mockResolvedValueOnce([
      { address: '93.184.216.34', family: 4 },
      { address: '127.0.0.1', family: 4 },
    ]);
    await expect(resolveSafeSmtpAddress(HOST)).rejects.toThrow('blocked');
  });

  it('returns the vetted public address, looked up once', async () => {
    lookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
    await expect(resolveSafeSmtpAddress(HOST)).resolves.toBe('93.184.216.34');
    expect(lookup).toHaveBeenCalledTimes(1);
  });
});

describe('SEC-042 SMTP connection test creates no transport without a vetted address', () => {
  afterEach(() => jest.clearAllMocks());
  const creds = { smtpHost: HOST, smtpPort: 587, smtpUsername: 'synthetic' };

  it.each(['failed', 'empty'])(
    '%s lookup: refused, no transport',
    async (m) => {
      const module = await Test.createTestingModule({
        providers: [
          IntegrationsMessagingTestService,
          { provide: HttpService, useValue: {} },
        ],
      }).compile();
      try {
        if (m === 'failed')
          lookup.mockRejectedValueOnce(new Error('EAI_AGAIN'));
        else lookup.mockResolvedValueOnce([]);
        const result = await module
          .get(IntegrationsMessagingTestService)
          .testEmail(creds);
        expect(result).toMatchObject({
          success: false,
          error: 'Connection failed: invalid SMTP host',
        });
        expect(createTransport).not.toHaveBeenCalled();
      } finally {
        await module.close();
      }
    },
  );

  it('public answer: transport is pinned to the vetted IP, SNI keeps the name', async () => {
    const real = jest.requireActual<typeof nodemailer>('nodemailer');
    const transporter = real.createTransport({ host: 'localhost' });
    jest.spyOn(transporter, 'verify').mockResolvedValue(true);
    createTransport.mockReturnValue(transporter);
    const module = await Test.createTestingModule({
      providers: [
        IntegrationsMessagingTestService,
        { provide: HttpService, useValue: {} },
      ],
    }).compile();
    try {
      lookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
      const result = await module
        .get(IntegrationsMessagingTestService)
        .testEmail(creds);
      expect(result.success).toBe(true);
      expect(createTransport).toHaveBeenCalledWith(
        expect.objectContaining({
          host: '93.184.216.34',
          tls: { servername: HOST },
        }),
      );
    } finally {
      await module.close();
    }
  });
});
