import { AdmissionsExpiryCronController } from './admissions-expiry-cron.controller';
import { AdmissionsOutboxRelayCronController } from './admissions-outbox-relay-cron.controller';

describe('admissions cron controllers', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-03-04T05:06:07Z'));
  });
  afterEach(() => jest.useRealTimers());

  it('sweeps due offers using the server clock only', async () => {
    const expiry = {
      sweepDueOffers: jest.fn().mockResolvedValue({ expired: 2 }),
    };
    const c = new AdmissionsExpiryCronController(expiry as never);
    await expect(c.run()).resolves.toEqual({ expired: 2 });
    expect(expiry.sweepDueOffers).toHaveBeenCalledWith(
      new Date('2026-03-04T05:06:07Z'),
    );
  });

  it('sweeps the notice outbox using the server clock only', async () => {
    const relay = { sweep: jest.fn().mockResolvedValue({ sent: 1 }) };
    const c = new AdmissionsOutboxRelayCronController(relay as never);
    await expect(c.run()).resolves.toEqual({ sent: 1 });
    expect(relay.sweep).toHaveBeenCalledWith(new Date('2026-03-04T05:06:07Z'));
  });

  it('propagates sweep failures instead of swallowing them', async () => {
    const relay = {
      sweep: jest.fn().mockRejectedValue(new Error('relay down')),
    };
    await expect(
      new AdmissionsOutboxRelayCronController(relay as never).run(),
    ).rejects.toThrow('relay down');
  });
});
