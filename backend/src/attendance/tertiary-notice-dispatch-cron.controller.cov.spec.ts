import { TertiaryNoticeDispatchCronController } from './tertiary-notice-dispatch-cron.controller';
import { PendingMigrationException } from '../common/pending-schema.helper';

describe('TertiaryNoticeDispatchCronController', () => {
  const svc = { dispatchDue: jest.fn() };
  const ctrl = new TertiaryNoticeDispatchCronController(svc as never);
  beforeEach(() => jest.resetAllMocks());

  it('returns ok with the dispatch summary', async () => {
    svc.dispatchDue.mockResolvedValue({ dispatched: 2 });
    await expect(ctrl.run()).resolves.toEqual({ ok: true, dispatched: 2 });
  });

  it('skips with schema_pending when the migration is unapplied', async () => {
    svc.dispatchDue.mockRejectedValue(new PendingMigrationException('f', 'm'));
    await expect(ctrl.run()).resolves.toEqual({
      ok: true,
      skipped: 'schema_pending',
    });
  });

  it('rethrows other errors', async () => {
    svc.dispatchDue.mockRejectedValue(new Error('boom'));
    await expect(ctrl.run()).rejects.toThrow('boom');
  });
});
