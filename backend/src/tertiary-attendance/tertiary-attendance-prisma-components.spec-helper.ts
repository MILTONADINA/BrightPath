import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';

export const scope = { tenantId: 'tenant-1', organizationId: 'school-1' };
export const instant = new Date('2027-02-01T08:00:00.000Z');
export const version = {
  offeringId: 'offering-1',
  periodId: 'period-1',
  startsAtIso: instant.toISOString(),
  endsAtIso: '2027-02-01T09:00:00.000Z',
  timezone: 'Africa/Nairobi',
  calendarVersion: '1',
  roomId: null,
  staffId: 'staff-1',
  timetableVersion: 1,
};
export const draft = {
  idempotencyKey: 'idem-0001',
  intentId: 'draft-1',
  payloadDigest: 'fixture',
  offeringId: version.offeringId,
  periodId: version.periodId,
  timetableVersion: 1,
  createdBy: 'actor-1',
  sessions: [
    { sessionKind: 'kind-1', staffAssignmentId: 'assignment-1', version },
  ],
};
export const batch: Prisma.course_session_batchesGetPayload<
  Record<string, never>
> = {
  id: 'batch-1',
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
  offering_id: version.offeringId,
  period_id: version.periodId,
  timetable_version: 1,
  idempotency_key: draft.idempotencyKey,
  intent_id: draft.intentId,
  payload_digest: draft.payloadDigest,
  created_by: draft.createdBy,
  sessions: draft.sessions.map((s) => ({
    sessionKind: s.sessionKind,
    staffAssignmentId: s.staffAssignmentId,
    version: { ...s.version },
  })),
  publication_version: null,
  publication_data: [],
  created_at: instant,
};
export const session: Prisma.course_sessionsGetPayload<Record<string, never>> =
  {
    id: 'session-1',
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
    batch_id: batch.id,
    offering_id: version.offeringId,
    period_id: version.periodId,
    session_kind: 'kind-1',
    starts_at: instant,
    ends_at: new Date(version.endsAtIso),
    timezone: version.timezone,
    calendar_version: version.calendarVersion,
    staff_assignment_id: 'assignment-1',
    session_data: {},
    roster_version: 1,
    policy_version: 2,
    base_version: 3,
    lifecycle_version: 1,
    created_at: instant,
  };
export const qr = {
  challengeId: 'challenge-1',
  tenantId: scope.tenantId,
  schoolId: scope.organizationId,
  sessionId: session.id,
  offeringId: version.offeringId,
  issuerId: 'actor-1',
  issuerAuthorised: true,
  expiresAtIso: '2027-02-01T08:01:00.000Z',
};
export const qrRow: Prisma.attendance_qr_challengesGetPayload<
  Record<string, never>
> = {
  id: qr.challengeId,
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
  session_id: session.id,
  offering_id: version.offeringId,
  issuer_id: qr.issuerId,
  expires_at: new Date(qr.expiresAtIso),
  challenge_data: { issuerAuthorised: true },
  created_at: instant,
};

/** Real client shape; every exercised delegate is mocked, so no connection is opened. */
export function database() {
  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: 'postgresql://test:***@127.0.0.1/test',
    }),
  });
  Object.defineProperty(db, '$transaction', {
    value: jest.fn(
      async (run: (tx: Prisma.TransactionClient) => Promise<unknown>) =>
        run(db),
    ),
  });
  jest.spyOn(db, '$executeRaw').mockResolvedValue(0);
  jest
    .spyOn(db, '$queryRaw')
    .mockResolvedValue([{ id: 'offering-1', offering_id: version.offeringId }]);
  jest.spyOn(db.audit_logs, 'create').mockImplementation(jest.fn());
  return db;
}
