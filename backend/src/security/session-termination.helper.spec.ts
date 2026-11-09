import { terminateOtherSessionsPreservingCaller } from './session-termination.helper';

function fakeSecurity() {
  return {
    executeTerminateAllOtherSessions: jest.fn().mockResolvedValue(undefined),
    executeTerminateAllOtherSessionsByToken: jest
      .fn()
      .mockResolvedValue(undefined),
    terminateAllSessions: jest.fn().mockResolvedValue(undefined),
  };
}

describe('terminateOtherSessionsPreservingCaller', () => {
  it('uses the row id filter when the caller row id is known', async () => {
    const s = fakeSecurity();
    await terminateOtherSessionsPreservingCaller(s, {
      userId: 'u1',
      rowId: 'row-1',
      sessionToken: 'tok',
    });
    expect(s.executeTerminateAllOtherSessions).toHaveBeenCalledWith(
      'u1',
      'row-1',
    );
    expect(s.executeTerminateAllOtherSessionsByToken).not.toHaveBeenCalled();
    expect(s.terminateAllSessions).not.toHaveBeenCalled();
  });

  it('falls back to the session_token filter (never the id filter) when only the JWT claim is known', async () => {
    const s = fakeSecurity();
    await terminateOtherSessionsPreservingCaller(s, {
      userId: 'u1',
      rowId: null,
      sessionToken: 'tok',
    });
    expect(s.executeTerminateAllOtherSessionsByToken).toHaveBeenCalledWith(
      'u1',
      'tok',
    );
    expect(s.executeTerminateAllOtherSessions).not.toHaveBeenCalled();
    expect(s.terminateAllSessions).not.toHaveBeenCalled();
  });

  it('terminates everything only when nothing identifies the caller session', async () => {
    const s = fakeSecurity();
    await terminateOtherSessionsPreservingCaller(s, {
      userId: 'u1',
      rowId: null,
      sessionToken: null,
    });
    expect(s.terminateAllSessions).toHaveBeenCalledWith('u1');
    expect(s.executeTerminateAllOtherSessions).not.toHaveBeenCalled();
    expect(s.executeTerminateAllOtherSessionsByToken).not.toHaveBeenCalled();
  });
});
