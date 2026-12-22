import { ErrorCode } from '../common/errors/error-codes';
import { DisabledTertiaryAttendanceEvidenceStore } from './tertiary-attendance-evidence-flow.helper';
import { database } from './tertiary-attendance-prisma-components.spec-helper';
import {
  PrismaTertiaryAttendanceEvidenceStore,
  PrismaTertiaryAttendanceStore,
} from './tertiary-attendance-prisma-store.helper';
import {
  TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER,
  TERTIARY_ATTENDANCE_STORE_PROVIDER,
  attendanceEvidenceStoreFor,
  attendanceStoreFor,
} from './tertiary-attendance-runtime.helper';
import { DisabledTertiaryAttendanceStore } from './tertiary-attendance-store.port';

describe('AC6 runtime binding of the course-attendance store', () => {
  const db = database();

  it.each([{ NODE_ENV: 'development' }, { NODE_ENV: 'test' }])(
    'binds persistence in %p',
    (env) => {
      expect(attendanceStoreFor(db, env)).toBeInstanceOf(
        PrismaTertiaryAttendanceStore,
      );
      expect(attendanceEvidenceStoreFor(db, env)).toBeInstanceOf(
        PrismaTertiaryAttendanceEvidenceStore,
      );
    },
  );

  it.each([
    { NODE_ENV: 'production' },
    { NODE_ENV: 'staging' },
    {},
    { NODE_ENV: 'test', VERCEL_ENV: 'preview' },
    { NODE_ENV: 'development', VERCEL: '1' },
    { VERCEL_ENV: 'development' },
  ])('keeps the disabled providers in %p', async (env) => {
    const store = attendanceStoreFor(db, env);
    const evidence = attendanceEvidenceStoreFor(db, env);
    expect(store).toBeInstanceOf(DisabledTertiaryAttendanceStore);
    expect(evidence).toBeInstanceOf(DisabledTertiaryAttendanceEvidenceStore);
    for (const call of [
      () => (store as DisabledTertiaryAttendanceStore).findBatch(),
      () => (evidence as DisabledTertiaryAttendanceEvidenceStore).nfcCard(),
    ]) {
      await expect(call()).rejects.toMatchObject({
        code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED,
      });
    }
  });

  it('wires the factories to the process environment', () => {
    expect(TERTIARY_ATTENDANCE_STORE_PROVIDER.useFactory(db)).toBeInstanceOf(
      PrismaTertiaryAttendanceStore,
    );
    expect(
      TERTIARY_ATTENDANCE_EVIDENCE_STORE_PROVIDER.useFactory(db),
    ).toBeInstanceOf(PrismaTertiaryAttendanceEvidenceStore);
  });
});
