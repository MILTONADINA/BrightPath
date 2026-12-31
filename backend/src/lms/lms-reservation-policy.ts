import { FILE_SIZE_LIMITS, FileCategory } from '../files/dto';
import type { TransferPolicyPort } from './governance/lms-governance.contract';
import type { LmsStoragePolicySource } from './lms-offline-transfer.service';

/** Exact category ceiling checked by FileReservationService.reserve. Never
 * create a reservation as a side effect of a policy read, and never translate
 * an unrecognised profile category into a generic upload permission. */
export const reservationPolicy: LmsStoragePolicySource = {
  maxBytesFor(category) {
    const file = Object.values(FileCategory).find(
      (value) => String(value) === category,
    );
    return Promise.resolve(file ? FILE_SIZE_LIMITS[file] : null);
  },
};

/** This is the reservation ceiling only. The school and signed profile must
 * independently approve the category and the identical byte limit. */
export const governanceReservationPolicy: TransferPolicyPort = {
  maxBytesFor(tenantId, schoolId, profileVersion, category) {
    if (!tenantId || !schoolId || !profileVersion) return Promise.resolve(null);
    return reservationPolicy.maxBytesFor(category);
  },
};
