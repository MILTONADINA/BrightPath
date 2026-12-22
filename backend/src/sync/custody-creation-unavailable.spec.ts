import { SyncRetainedReportService } from './sync-retained-report.service';
import { DeliveryTestPrisma } from '../record-boundaries/report-cards/report-card-delivery.spec-helper';

describe('sync custody creation', () => {
  it('A5 refuses new custody pending counsel without touching existing records', () => {
    const prisma = new DeliveryTestPrisma();
    const transaction = jest.spyOn(prisma, '$transaction');
    const service = new SyncRetainedReportService(prisma);
    expect(() => service.retain()).toThrow(
      expect.objectContaining({
        code: 'RELEASE.OPERATION.DISABLED',
        details: expect.objectContaining({ reason: 'COUNSEL_POLICY_REQUIRED' }),
      }),
    );
    expect(transaction).not.toHaveBeenCalled();
  });
});
