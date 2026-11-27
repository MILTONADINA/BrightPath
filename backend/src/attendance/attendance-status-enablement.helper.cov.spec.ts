import { ErrorCode } from '../common/errors/error-codes';
import {
  enabledStatusesOf,
  statusEnablementDbRefusal,
} from './attendance-status-enablement.helper';

describe('status enablement edges', () => {
  it('enables nothing when the configuration is not an object', () => {
    expect(enabledStatusesOf(['PRESENT'])).toEqual([]);
    expect(enabledStatusesOf(null)).toEqual([]);
  });

  it('maps the database status guard', () => {
    expect(
      statusEnablementDbRefusal(new Error('attendance.status_not_enabled'))
        ?.code,
    ).toBe(ErrorCode.ATTENDANCE_STATUS_NOT_ENABLED);
    expect(statusEnablementDbRefusal('x')).toBeNull();
  });
});
