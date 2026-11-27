// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
import { endLearnerTripAssignments } from './transport-assignment.helper';

const NOW = new Date('2026-10-12T07:00:00.000Z');

describe('endLearnerTripAssignments [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments]', () => {
  const txWith = (present: boolean | undefined) => ({
    $queryRaw: jest
      .fn()
      .mockResolvedValue(present === undefined ? [] : [{ present }]),
    transport_trip_assignments: { updateMany: jest.fn() },
    audit_logs: { create: jest.fn() },
  });

  it.each([false, undefined])(
    'is a no-op while the trip-assignment table is not applied (present=%s)',
    async (present) => {
      const tx = txWith(present);
      await expect(
        endLearnerTripAssignments(tx as never, 'tenant-1', 'stu-1', NOW),
      ).resolves.toBe(0);
      expect(tx.transport_trip_assignments.updateMany).not.toHaveBeenCalled();
      expect(tx.audit_logs.create).not.toHaveBeenCalled();
    },
  );
});
