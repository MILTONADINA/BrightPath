/// <reference types="vite/client" />
/**
 * PREFLIGHT G4.5 (FIRST_SCHOOL_PORTAL_V1): OWNER-FILE-001 decides no portal
 * uploads in release 1, so no upload control or upload dialog is part of a
 * release build. The state is version-controlled data, like the route
 * release profile (`routes/release-profile-routes.ts`), not an environment
 * switch: admitting uploads is an edit of this constant together with the
 * backend profile row. Development and test builds keep the controls so they
 * stay verifiable against the backend; any other build mode, including an
 * unknown one, is a release build. Showing a control never grants anything:
 * the backend refuses every upload route under the V1 defaults.
 */
import { currentBuildMode, type PortalRouteReleaseState } from "@/routes/release-profile-routes";

export const PORTAL_FILE_UPLOADS_RELEASE_STATE: PortalRouteReleaseState = "ABSENT";

const NON_RELEASE_BUILD_MODES: ReadonlySet<string> = new Set(["development", "test"]);

/** Whether upload controls and dialogs are part of this build. */
export function portalFileUploadsInBuild(
  mode: string = currentBuildMode(),
  state: PortalRouteReleaseState = PORTAL_FILE_UPLOADS_RELEASE_STATE,
): boolean {
  return state === "ENABLED" || NON_RELEASE_BUILD_MODES.has(mode);
}

/** FR-007 (BP-UX-DRAFT-FILE-001): refusal raised by every client byte-transfer path. */
export class FileUploadNotEnabledError extends Error {
  readonly code = 'FILE_UPLOAD_NOT_ENABLED';

  constructor() {
    super('File uploads are not enabled in this release profile.');
    this.name = 'FileUploadNotEnabledError';
  }
}

/**
 * Refuses before any network request or byte transfer when this build carries
 * no portal uploads. The sole release switch for uploads is
 * PORTAL_FILE_UPLOADS_RELEASE_STATE; this function only reads it.
 */
export function assertPortalFileUploadsInBuild(): void {
  if (!portalFileUploadsInBuild()) {
    throw new FileUploadNotEnabledError();
  }
}
