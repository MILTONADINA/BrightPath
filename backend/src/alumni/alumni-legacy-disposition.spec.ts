import 'reflect-metadata';
import { ErrorCode, ERROR_STATUS_MAP } from '../common/errors/error-codes';
import { AlumniController } from './alumni.controller';
import { AlumniEventsController } from './alumni-events.controller';

/**
 * Legacy-writer disposition (spec API Requirements, O-48-6): every replaced
 * writer answers the single registered disabled response before any domain
 * read, and is never left reachable beside the new path.
 */

const ID = '11111111-1111-4111-8111-111111111111';

function service() {
  return new Proxy({} as Record<string, jest.Mock>, {
    get: (target, prop: string) => (target[prop] ??= jest.fn(async () => ({ id: ID }))),
  });
}

function disabledCode(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    const response = (error as { getResponse(): { code: string }; getStatus(): number });
    expect(response.getStatus()).toBe(ERROR_STATUS_MAP[ErrorCode.RELEASE_OPERATION_DISABLED]);
    return response.getResponse().code;
  }
  throw new Error('expected the disabled response');
}

const summaryOf = (proto: object, method: string): string =>
  (Reflect.getMetadata('swagger/apiOperation', (proto as Record<string, object>)[method]) as { summary: string })
    .summary;

describe('FR-002 legacy profile writers create no searchable profile', () => {
  it('POST /alumni (createAlumni) answers RELEASE.OPERATION.DISABLED and never reaches the service', () => {
    const svc = service();
    const controller = new AlumniController(svc as never);
    expect(disabledCode(() => (controller.createAlumni as (d: unknown) => unknown)({ firstName: 'A' }))).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect(svc.createAlumni).not.toHaveBeenCalled();
    expect(summaryOf(AlumniController.prototype, 'createAlumni')).toMatch(/^Disabled \(FR-002\)/);
  });

  it('POST /alumni/convert/:studentId stays disabled', () => {
    const svc = service();
    const controller = new AlumniController(svc as never);
    expect(disabledCode(() => controller.convertToAlumni(ID, {} as never))).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(svc.convertToAlumni).not.toHaveBeenCalled();
  });
});

describe('FR-008 legacy event writers are replaced by versioned publication', () => {
  const writers: Array<[string, (c: AlumniEventsController) => unknown]> = [
    ['createEvent', (c) => c.createEvent({} as never)],
    ['updateEvent', (c) => c.updateEvent(ID, {} as never)],
    ['deleteEvent', (c) => c.deleteEvent(ID)],
    ['registerForEvent', (c) => c.registerForEvent(ID, { alumniId: ID } as never)],
    ['cancelRegistration', (c) => c.cancelRegistration(ID)],
  ];

  it.each(writers)('%s answers RELEASE.OPERATION.DISABLED with no domain read or write', (name, call) => {
    const svc = service();
    const controller = new AlumniEventsController(svc as never);
    expect(disabledCode(() => call(controller))).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(Object.values(svc).length).toBe(0);
    expect(summaryOf(AlumniEventsController.prototype, name)).toMatch(/^Disabled \(FR-008\)/);
  });

  it('FR-011 POST registrations/:id/attend stays disabled', () => {
    const svc = service();
    const controller = new AlumniEventsController(svc as never);
    expect(disabledCode(() => controller.markAttendance(ID))).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
  });

  it('read routes still delegate to the scoped service', async () => {
    const svc = service();
    const controller = new AlumniEventsController(svc as never);
    const scope = { kind: 'test-scope' };
    const req = { user: { tenant_id: ID }, organizationScope: scope } as never;
    await controller.findEvent(ID, req);
    expect(svc.findEventById).toHaveBeenCalledWith(ID, ID, scope);
  });
});
