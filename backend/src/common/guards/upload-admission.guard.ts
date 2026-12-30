import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  Optional,
} from '@nestjs/common';
import type { Request } from 'express';
import {
  ACTIVE_RELEASE_PROFILE,
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  type ActiveReleaseProfile,
} from '../active-release-profile';
import { assertStorageUploadAdmitted } from '../storage-object-lifecycle.helper';

/**
 * Feature 40 FR-007 (BP-UX-DRAFT-FILE-001): upload admission.
 *
 * Every route that issues an upload (a byte-transfer capability, a multipart
 * receipt or an upload confirmation) refuses unless the active release profile
 * enables uploads. In FIRST_SCHOOL_PORTAL_V1 uploads are not enabled
 * (OWNER-FILE-001) and `uploadsEnabled` admits no profile today, so every
 * upload is denied with the registered `OPERATION.NOT_PERMITTED` (403) before
 * any domain read, storage call or multipart parse (guards run before
 * interceptors, so Multer never buffers the bytes).
 *
 * The active profile is server-derived exactly like the other release
 * admissions: it is injected through `ACTIVE_RELEASE_PROFILE` (never chosen by
 * a request) and, when no provider is bound in the module, falls back to the
 * unsigned empty profile. Only a SIGNED profile contributes an id; an
 * unsigned profile has no id and therefore admits nothing (INV-AUTHZ-028).
 *
 * Deliberately no environment switch: development and test are denied too,
 * because the policy is the profile, not the runtime.
 */
export function activeUploadProfileId(
  profile: ActiveReleaseProfile | undefined,
): string {
  const p = profile ?? UNSIGNED_EMPTY_RELEASE_PROFILE;
  return p.signed && typeof p.profileId === 'string' ? p.profileId : '';
}

@Injectable()
export class UploadAdmissionGuard implements CanActivate {
  protected readonly logger = new Logger('UploadAdmission');

  constructor(
    @Optional()
    @Inject(ACTIVE_RELEASE_PROFILE)
    private readonly profile?: ActiveReleaseProfile,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    if (!this.appliesTo(context)) return true;
    try {
      assertStorageUploadAdmitted(activeUploadProfileId(this.profile));
    } catch (error) {
      // Denial signal without identifiers, paths or payloads (rule 8).
      this.logger.warn(
        'upload_admission_denied_total{reason=profile_not_upload_enabled}',
      );
      throw error;
    }
    return true;
  }

  /** Every request on a guarded route is an upload. */
  protected appliesTo(_context: ExecutionContext): boolean {
    return true;
  }
}

/**
 * For a route that accepts either JSON metadata or a multipart file (for
 * example a course material that is a link or a file): only the multipart
 * request carries bytes, so only it is refused. Multer parses nothing that is
 * not multipart, so a non-multipart request cannot smuggle a file.
 */
@Injectable()
export class MultipartUploadAdmissionGuard extends UploadAdmissionGuard {
  protected appliesTo(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const type = req?.headers?.['content-type'];
    return typeof type === 'string' && /^\s*multipart\//i.test(type);
  }
}
