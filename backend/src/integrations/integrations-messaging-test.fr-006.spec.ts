import { promises as dns } from 'node:dns';
import * as nodemailer from 'nodemailer';
import { IntegrationsMessagingTestService } from './integrations-messaging-test.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

/**
 * FR-006: the messaging connection probe must not send mail. Verifying a
 * school SMTP socket is not the reserve-first email effect.
 */
describe('FR-006 messaging connection probe does not send email', () => {
  afterEach(() => jest.restoreAllMocks());

  it('calls verify and never sendMail', async () => {
    const sendMail = jest.fn();
    const verify = jest.fn().mockResolvedValue(true);
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      verify,
      sendMail,
    });
    jest
      .spyOn(dns, 'lookup')
      // @ts-expect-error — { all: true } overload returns an array.
      .mockResolvedValue([{ address: '93.184.216.34', family: 4 }]);
    const service = new IntegrationsMessagingTestService({} as never);
    const result = await service.testEmail({
      smtpHost: 'smtp.example.com',
      smtpPort: 587,
      smtpUsername: 'u',
      smtpPassword: 'p',
    });
    expect(result.success).toBe(true);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
