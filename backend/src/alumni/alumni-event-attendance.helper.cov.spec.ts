import { attendanceProjection } from './alumni-event-attendance.helper';

describe('attendanceProjection', () => {
  const base = {
    id: 'dec-1',
    event_id: 'evt-1',
    event_version: 3,
    check_in_id: 'chk-1',
    outcome: 'PRESENT',
    reason: 'checked',
  };

  it('names the superseded version only after the first decision', () => {
    expect(attendanceProjection({ ...base, version: 1 } as never).supersedes_version).toBeNull();
    expect(attendanceProjection({ ...base, version: 4 } as never)).toMatchObject({
      id: 'dec-1',
      version: 4,
      supersedes_version: 3,
      outcome: 'PRESENT',
    });
  });
});
