import { AttendanceSessionsController } from './attendance-sessions.controller';

describe('AttendanceSessionsController missing actor', () => {
  const service = {
    listSessions: jest.fn(),
    getSession: jest.fn(),
    getWeeklySummary: jest.fn(),
  };
  const controller = new AttendanceSessionsController(service as never);
  const req = { user: {}, userRoles: ['teacher'] } as never;

  beforeEach(() => jest.clearAllMocks());

  it('listSessions refuses without an actor', () => {
    expect(() => controller.listSessions(req, {})).toThrow();
    expect(service.listSessions).not.toHaveBeenCalled();
  });

  it('getSession refuses without an actor', () => {
    expect(() =>
      controller.getSession(req, '11111111-1111-4111-8111-111111111111'),
    ).toThrow();
    expect(service.getSession).not.toHaveBeenCalled();
  });

  it('getWeeklySummary refuses without an actor', () => {
    expect(() => controller.getWeeklySummary(req)).toThrow();
    expect(service.getWeeklySummary).not.toHaveBeenCalled();
  });

  it('passes the actor through when present', () => {
    const ok = { user: { sub: 'u1' }, userRoles: ['teacher'] } as never;
    controller.getWeeklySummary(ok);
    expect(service.getWeeklySummary).toHaveBeenCalledWith('u1', ['teacher']);
  });
});
