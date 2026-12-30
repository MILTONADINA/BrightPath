import { ReportCardsController } from './report-cards.controller';

// Ledger academic-26: the bulk route enqueues a whole-class job on every GET,
// so it must carry the same per-caller throttle as the single-card route.
describe('academic-26 report-cards throttle', () => {
  const proto = ReportCardsController.prototype;

  it('academic-26 bulk report-card enqueue route carries the 10/min throttle', () => {
    expect(
      Reflect.getMetadata('THROTTLER:LIMITlong', proto.generateBulkReportCards),
    ).toBe(10);
    expect(
      Reflect.getMetadata('THROTTLER:TTLlong', proto.generateBulkReportCards),
    ).toBe(60000);
  });

  it('academic-26 positive control: the single-card route keeps its throttle', () => {
    expect(
      Reflect.getMetadata('THROTTLER:LIMITlong', proto.generateReportCard),
    ).toBe(10);
  });
});
