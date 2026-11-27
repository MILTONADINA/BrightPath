import { ForbiddenException } from '@nestjs/common';
import {
  consumeAttendanceMarkAuthorization,
  createAttendanceMarkAuthorization,
} from './attendance-mark-authorization.helper';

const ORG = 'org-1';
const input = {
  userId: 'user-1',
  tenantId: 'tenant-1',
  authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
  organizationScope: { tenantWide: false, organizationIds: [ORG] },
};

describe('attendance mark authorization factory', () => {
  it('refuses an incomplete authorization', () => {
    expect(() =>
      createAttendanceMarkAuthorization({ ...input, userId: '' }),
    ).toThrow(ForbiddenException);
    expect(() =>
      createAttendanceMarkAuthorization({ ...input, authorizedRoleRows: [] }),
    ).toThrow('Attendance authorization is incomplete');
  });

  it('refuses a role row that cannot mark attendance', () => {
    expect(() =>
      createAttendanceMarkAuthorization({
        ...input,
        authorizedRoleRows: [{ role: 'student', organization_id: ORG }],
      }),
    ).toThrow('Attendance authority contains a non-authorizing role row');
  });

  it('refuses a minted snapshot that is no longer frozen', () => {
    const auth = createAttendanceMarkAuthorization(input);
    const real = Object.isFrozen.bind(Object);
    jest
      .spyOn(Object, 'isFrozen')
      .mockImplementation((value) => (value === auth ? false : real(value)));
    expect(() => consumeAttendanceMarkAuthorization(auth)).toThrow(
      'Trusted attendance authorization is required',
    );
    jest.restoreAllMocks();
  });
});
