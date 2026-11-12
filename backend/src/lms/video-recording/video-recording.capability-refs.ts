/**
 * FR-004 capability references. The capability vocabulary is owned by feature
 * 72 group A (`backend/src/common/capabilities/lms-video-provider.capabilities.ts`);
 * this file only names which of those ids each recording transition needs, so
 * a rename there surfaces here as one type error. A role title or rank never
 * answers any of these (RBAC.md); grants are deny-by-default (OWNER-GRANT-001).
 */
import {
  LMS_VIDEO_PROVIDER_OPERATIONS as OPS,
  type LmsVideoProviderOperation,
} from '../../common/capabilities/lms-video-provider.capabilities';

export const RECORDING_CAPABILITY = {
  /**
   * Host authority over a lesson's recording (start and stop). Group A also
   * names RECORDING_STOP separately; one host capability covers both until
   * OWNER-GRANT-001 decides whether stop is a separate grant.
   */
  host: OPS.RECORDING_START,
  /** Emergency stop by someone other than the host (safeguarding/DPO). */
  emergencyStop: OPS.RECORDING_EMERGENCY_STOP,
  /** Record a lawful-purpose or consent grant with its notice record. */
  authorize: OPS.RECORDING_CONSENT,
  /** Withdraw a lawful-purpose or consent grant. */
  withdraw: OPS.RECORDING_WITHDRAW,
  /** Release a quarantined recording (BPB-LMS-CONTENT; not built). */
  publish: OPS.RECORDING_PUBLISH,
} as const satisfies Record<string, LmsVideoProviderOperation>;

export type RecordingCapability =
  (typeof RECORDING_CAPABILITY)[keyof typeof RECORDING_CAPABILITY];
