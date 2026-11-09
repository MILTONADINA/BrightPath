import { AttendanceServiceDelegates } from './attendance-service-delegates.helper';

describe('AttendanceServiceDelegates session methods', () => {
  const records = {};
  const bulk = {};
  const mark = {};
  const stats = {};
  const trends = {};
  const sessions = {
    listSessions: jest.fn(),
    getSession: jest.fn(),
    createSession: jest.fn(),
    weeklySummary: jest.fn(),
  };
  const delegates = new AttendanceServiceDelegates(
    records as never,
    bulk as never,
    mark as never,
    stats as never,
    trends as never,
    sessions as never,
  );

  beforeEach(() => jest.clearAllMocks());

  it('preserves list and detail defaults at the session service boundary', () => {
    sessions.listSessions.mockReturnValue('sessions');
    sessions.getSession.mockReturnValue('session');

    expect(delegates.listSessions('actor-a')).toBe('sessions');
    expect(delegates.getSession('actor-a', 'session-a')).toBe('session');
    expect(sessions.listSessions).toHaveBeenCalledWith(
      'actor-a',
      20,
      [],
      undefined,
    );
    expect(sessions.getSession).toHaveBeenCalledWith(
      'actor-a',
      'session-a',
      [],
    );
  });

  it('forwards explicit session roles and creation fields unchanged', () => {
    sessions.createSession.mockReturnValue('created');
    sessions.weeklySummary.mockReturnValue('summary');

    expect(
      delegates.createSession('actor-a', 'section-a', '2026-08-25', [
        'teacher',
      ]),
    ).toBe('created');
    expect(delegates.getWeeklySummary('actor-a', ['teacher'])).toBe('summary');
    expect(sessions.createSession).toHaveBeenCalledWith(
      'actor-a',
      'section-a',
      '2026-08-25',
      ['teacher'],
    );
    expect(sessions.weeklySummary).toHaveBeenCalledWith('actor-a', ['teacher']);
  });
});
