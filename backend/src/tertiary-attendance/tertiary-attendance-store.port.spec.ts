import { ErrorCode } from '../common/errors/error-codes';
import {
  DisabledTertiaryAttendanceStore,
  TERTIARY_ATTENDANCE_STORE_PROVIDER,
  TertiaryAttendanceStore,
} from './tertiary-attendance-store.port';

/**
 * Release 1 binds the disabled store: every port operation refuses with the
 * lane's disabled code and never resolves data, so nothing can be read or
 * written through an unapproved store.
 */
describe('DisabledTertiaryAttendanceStore', () => {
  const store = new DisabledTertiaryAttendanceStore();
  const methods = Object.getOwnPropertyNames(
    DisabledTertiaryAttendanceStore.prototype,
  ).filter((m) => m !== 'constructor');

  it('implements the port', () => {
    expect(store).toBeInstanceOf(TertiaryAttendanceStore);
    expect(methods.length).toBeGreaterThanOrEqual(25);
  });

  it.each(methods)('%s refuses with TERTIARY_ATTENDANCE_DISABLED', async (m) => {
    const call = (store as unknown as Record<string, () => Promise<unknown>>)[m];
    await expect(call.call(store)).rejects.toMatchObject({
      response: { code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED },
    });
  });

  it('is the bound provider', () => {
    expect(TERTIARY_ATTENDANCE_STORE_PROVIDER).toMatchObject({
      provide: TertiaryAttendanceStore,
      useClass: DisabledTertiaryAttendanceStore,
    });
  });
});
