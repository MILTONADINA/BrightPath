import { ErrorCode } from '../common/errors/error-codes';
import { database } from './tertiary-attendance-prisma-components.spec-helper';
import { attendanceStoreFor } from './tertiary-attendance-runtime.helper';
import { DisabledTertiaryAttendanceStore } from './tertiary-attendance-store.port';

const METHODS = [
  'findBatchByKey',
  'currentTimetableVersion',
  'offeringFacts',
  'staffAssignment',
  'createDraftBatch',
  'findBatch',
  'findPublicationByKey',
  'publicationVersions',
  'commitPublication',
  'listPublishedSessions',
  'sessionHistory',
  'sessionTransitionPolicy',
  'appendSessionVersion',
  'sessionRoster',
  'recordAggregate',
  'commitRecordAggregate',
  'appendSignal',
  'qrChallenge',
  'issueQrChallenge',
  'qrLearnerContext',
  'nfcReader',
  'nfcContext',
  'appendNfcBatch',
  'remarkApproval',
  'writeRemark',
  'isAssignedLecturer',
  'holdsStaffAssignments',
] as const;

describe('DisabledTertiaryAttendanceStore', () => {
  const store = new DisabledTertiaryAttendanceStore();

  it('is the provider a release runtime gets', () => {
    expect(
      attendanceStoreFor(database(), { NODE_ENV: 'production' }),
    ).toBeInstanceOf(DisabledTertiaryAttendanceStore);
  });

  it('implements every port method (no method is left unrefused)', () => {
    const own = Object.getOwnPropertyNames(
      DisabledTertiaryAttendanceStore.prototype,
    ).filter((name) => name !== 'constructor');
    expect([...own].sort()).toEqual([...METHODS].sort());
  });

  it.each(METHODS)(
    '%s refuses with the disabled code and reveals nothing',
    async (name) => {
      const call = (store[name] as () => Promise<unknown>).bind(store);
      await expect(call()).rejects.toMatchObject({
        message: 'Tertiary course attendance is not enabled',
        response: expect.objectContaining({
          code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
        }),
      });
    },
  );
});
