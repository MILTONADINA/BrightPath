import { ForbiddenException } from '@nestjs/common';
import {
  attendanceMarkAuthorizationFromRequest,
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

  it('refuses a supplied organization scope that differs from the role rows', () => {
    expect(() =>
      createAttendanceMarkAuthorization({
        ...input,
        organizationScope: { tenantWide: false, organizationIds: ['org-2'] },
      }),
    ).toThrow('Attendance organization scope is inconsistent');
  });

  it('refuses a guard context that carries no organization scope', () => {
    // Object.create(null) keeps the request-shaped literal without a cast; the
    // guard reads only these members.
    const request = Object.assign(Object.create(null), {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      tenantId: 'tenant-1',
      authorizedRoleRows: [{ role: 'teacher', organization_id: ORG }],
    });
    expect(() => attendanceMarkAuthorizationFromRequest(request)).toThrow(
      'Attendance guard context is incomplete',
    );
  });
});
