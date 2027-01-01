import 'reflect-metadata';
import { ReportCardEmailController } from './report-card-email.controller';

const USER = '22222222-2222-2222-2222-222222222222';
const req = {
  user: { sub: USER },
  authorizedRoles: ['teacher'],
} as never;

describe('ReportCardEmailController', () => {
  let service: { send: jest.Mock };
  let controller: ReportCardEmailController;

  beforeEach(() => {
    service = {
      send: jest
        .fn()
        .mockResolvedValue({ success: true, logId: 'l1', status: 'sent' }),
    };
    controller = new ReportCardEmailController(service as never);
  });

  it('forwards the caller sub and dto to the service', async () => {
    const dto = {
      studentId: '33333333-3333-3333-3333-333333333333',
      termId: '44444444-4444-4444-4444-444444444444',
      recipientEmail: 'parent@example.com',
    };
    const res = await controller.send(dto, req);
    expect(service.send).toHaveBeenCalledWith(USER, dto, ['teacher'], {
      schoolId: null,
      byNamedGrant: false,
      sessionId: null,
    });
    expect(res).toEqual({ success: true, logId: 'l1', status: 'sent' });
  });

  // POST /notifications/send-report-card renders a PDF AND sends an email per
  // call. It must carry a strict @Throttle keyed to a CONFIGURED throttler
  // ('long' in app.module) — an override under an unconfigured name is inert.
  it('send carries a @Throttle on the configured "long" throttler', () => {
    const handler = ReportCardEmailController.prototype.send;
    const limit = Reflect.getMetadata('THROTTLER:LIMITlong', handler);
    const ttl = Reflect.getMetadata('THROTTLER:TTLlong', handler);
    expect(limit).toBeDefined();
    expect(typeof limit).toBe('number');
    expect(limit).toBeLessThanOrEqual(30);
    expect(ttl).toBe(60000);
  });
});
