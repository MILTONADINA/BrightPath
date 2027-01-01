import { ForbiddenException } from '@nestjs/common';
import {
  ATTENDANCE_CAPTURE_CAPABILITY,
  ATTENDANCE_CAPTURE_NOT_GRANTED,
  captureCoversSchool,
  captureGrantsAt,
  requireAttendanceCaptureGrants,
} from './attendance-capture-grant.helper';
import { captureGrantStore } from './attendance-capture-grant.spec-helper';

/**
 * Feature 01 FR-002 (BP-ATTENDANCE-CAPTURE-001) and Write scope ("a role label
 * or rank ... grants none"): the capture grant is read from the grant store
 * for the verified principal, in the request tenant, before any target read.
 */
describe('FR-002 attendance capture grant', () => {
  it('reads only the capture capability, for the principal, in the tenant, from SCHOOL grants', async () => {
    const store = captureGrantStore([
      { principal: 'u-1', organizationId: 'org-A', tenantId: 't-1' },
    ]);
    const grants = await requireAttendanceCaptureGrants(
      store as never,
      'u-1',
      't-1',
    );
    expect(grants).toEqual([
      {
        organizationId: 'org-A',
        role: 'teacher',
        capability: ATTENDANCE_CAPTURE_CAPABILITY,
        requiresFactor: true,
      },
    ]);
    expect(store.access_grants.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 't-1',
          principal_id: 'u-1',
          scope_kind: 'SCHOOL',
          status: 'ACTIVE',
          role: { in: ['teacher'] },
        }),
      }),
    );
  });

  it.each([
    ['another principal', 'u-2', 't-1', false],
    ['another tenant', 'u-1', 't-2', false],
    ['a revoked grant', 'u-1', 't-1', true],
  ])(
    'refuses %s with one answer that names no target',
    async (_, principal, tenant, revoked) => {
      const store = captureGrantStore([
        { principal: 'u-1', organizationId: 'org-A', tenantId: 't-1', revoked },
      ]);
      const error = await requireAttendanceCaptureGrants(
        store as never,
        principal,
        tenant,
      ).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).message).toBe(
        ATTENDANCE_CAPTURE_NOT_GRANTED,
      );
    },
  );

  it('a grant reaches only its own school, and only a non-teacher grant covers every class there', () => {
    const teacher = {
      organizationId: 'org-A',
      role: 'teacher' as const,
      capability: ATTENDANCE_CAPTURE_CAPABILITY,
    };
    expect(captureGrantsAt([teacher], 'org-A')).toEqual([teacher]);
    expect(captureGrantsAt([teacher], 'org-B')).toEqual([]);
    expect(captureCoversSchool([teacher])).toBe(false);
    expect(
      captureCoversSchool([
        { ...teacher, role: 'school_administrator' as const },
      ]),
    ).toBe(true);
  });
});
