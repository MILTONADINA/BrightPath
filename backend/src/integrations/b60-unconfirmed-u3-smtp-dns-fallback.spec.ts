import { Test } from '@nestjs/testing';
import { HttpService } from '@nestjs/axios';
import { promises as dns } from 'node:dns';
import { isIP } from 'node:net';
import * as nodemailer from 'nodemailer';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

jest.mock('node:dns', () => ({ promises: { lookup: jest.fn() } }));
jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));
const lookup = dns.lookup as jest.Mock;
const createTransport = jest.mocked(nodemailer.createTransport);
const HOST = 'u3-mail.example';

// The transport is a recorder, not a real socket: it simulates a second lookup
// returning loopback, so no DNS query or connection ever leaves this process.
describe('U3 SMTP fails closed when its vetting lookup has no vetted address', () => {
  afterEach(() => jest.clearAllMocks());

  async function setup() {
    const dialed: string[] = [];
    const verify = jest.fn().mockResolvedValue(true);
    createTransport.mockImplementation((options) => {
      const host =
        options && typeof options === 'object' && 'host' in options
          ? String(options.host)
          : '';
      verify.mockImplementation(async () => {
        const answers: Array<{ address: string }> = isIP(host)
          ? [{ address: host }]
          : await lookup(host, { all: true });
        dialed.push(answers[0].address);
        return true;
      });
      const actual =
        jest.requireActual<typeof import('nodemailer')>('nodemailer');
      const transporter = actual.createTransport({ streamTransport: true });
      transporter.verify = verify;
      return transporter;
    });
    const module = await Test.createTestingModule({
      providers: [
        IntegrationsMessagingTestService,
        { provide: HttpService, useValue: {} },
      ],
    }).compile();
    return {
      module,
      dialed,
      service: module.get(IntegrationsMessagingTestService),
    };
  }

  const creds = {
    smtpHost: HOST,
    smtpPort: 587,
    smtpUsername: 'synthetic-user',
  };
  it.each(['failed', 'empty'])(
    'U3 refuses %s first DNS instead of handing an unvetted hostname to transport',
    async (mode) => {
      const { module, service, dialed } = await setup();
      if (mode === 'failed')
        lookup.mockRejectedValueOnce(new Error('EAI_AGAIN'));
      else lookup.mockResolvedValueOnce([]);
      lookup.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);
      try {
        const result = await service.testEmail(creds);
        expect({ success: result.success, dialed }).toEqual({
          success: false,
          dialed: [],
        });
        expect(createTransport).not.toHaveBeenCalled();
      } finally {
        await module.close();
      }
    },
  );

  it('control: public DNS is pinned and an explicit private answer is refused', async () => {
    const { module, service, dialed } = await setup();
    try {
      lookup.mockResolvedValueOnce([{ address: '93.184.216.34', family: 4 }]);
      await expect(service.testEmail(creds)).resolves.toMatchObject({
        success: true,
      });
      expect(dialed).toEqual(['93.184.216.34']);
      expect(lookup).toHaveBeenCalledTimes(1);
      createTransport.mockClear();
      lookup.mockResolvedValueOnce([{ address: '127.0.0.1', family: 4 }]);
      await expect(service.testEmail(creds)).resolves.toMatchObject({
        success: false,
        error: 'Connection failed: invalid SMTP host',
      });
      expect(createTransport).not.toHaveBeenCalled();
    } finally {
      await module.close();
    }
  });
});
