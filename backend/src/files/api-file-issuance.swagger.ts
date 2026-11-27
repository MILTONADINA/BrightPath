import {
  FileIssuanceLifecycleResponseDto,
  FileIssuanceReservationResponseDto,
} from './dto/api-file-issuance.dto';

/** Swagger decorator arguments of ApiFileIssuanceController. */
export const RESERVE_OP = {
  summary: 'Reserve an upload (opaque server-chosen address)',
};
export const CONFIRM_OP = {
  summary: 'Confirm the exact transferred object into QUARANTINED',
};
export const PROMOTE_OP = {
  summary: 'Promote the verified version to the immutable destination',
};
export const SCAN_OP = { summary: 'Scan the promoted exact version' };
export const ATTACH_OP = {
  summary: 'Attach the exact USABLE object to one record',
};
export const RESERVATION_OK = { type: FileIssuanceReservationResponseDto };
export const LIFECYCLE_OK = { type: FileIssuanceLifecycleResponseDto };
