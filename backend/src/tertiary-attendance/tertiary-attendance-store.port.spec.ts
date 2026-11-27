import { ErrorCode } from '../common/errors/error-codes';
import {
  DisabledTertiaryAttendanceStore,
  TERTIARY_ATTENDANCE_STORE_PROVIDER,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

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
] as const;

describe('DisabledTertiaryAttendanceStore', () => {
  const store = new DisabledTertiaryAttendanceStore();

  it('is the default provider for the store port', () => {
    expect(TERTIARY_ATTENDANCE_STORE_PROVIDER).toEqual({
      provide: TertiaryAttendanceStore,
      useClass: DisabledTertiaryAttendanceStore,
    });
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
