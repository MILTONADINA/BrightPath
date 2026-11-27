import { Inject, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { STATE_ROW_ID } from '../release-control/release-control.helper';
import { PRODUCTION_ADMISSION_ACCEPTED } from '../release-control/release-control-runtime.helper';
import { RELEASE_CATALOGUE_DIGEST } from './release-catalogue.tokens';

/**
 * Feature 39 (FR-008, O-53-4): the set of `catalogue_operation_id`s the
 * ACTIVE manifest admits, as the operation gate needs it.
 *
 * - No accepted production admission (ADR-007 Proposed, TRUST-R1/R2 absent):
 *   nothing is admitted; no store read happens.
 * - No active manifest, a manifest outside its effective window, or a
 *   manifest bound to a different catalogue digest: nothing is admitted
 *   (activation fails closed; reconciliation boot rules are unaffected).
 * - Store unreadable: null, which the gate answers with 503
 *   RELEASE.AUTHORITY.UNAVAILABLE. An outage never widens admission.
 * - Never cached: ADR-007 section 7 caches no positive authorization decision.
 *   A release-restricted runtime never consults this set at all; there the
 *   feature-39 guard only denies and ADR-007 is the only grant (INV-AUTHZ-028).
 *
 * Control-plane tables (closed catalogue class, no tenant_id).
 */
@Injectable()
export class ReleaseCatalogueAdmissionService {
  private readonly logger = new Logger(ReleaseCatalogueAdmissionService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_CATALOGUE_DIGEST) private readonly catalogueDigest: string,
  ) {}

  /** Read afresh on every call: no positive admission is cached (ADR-007 section 7). */
  async admittedOperationIds(
    now = Date.now(),
  ): Promise<ReadonlySet<string> | null> {
    if (!PRODUCTION_ADMISSION_ACCEPTED) return new Set();
    try {
      return await this.readActive(new Date(now));
    } catch {
      this.logger.warn(
        'release admission store unreadable; operations answer RELEASE.AUTHORITY.UNAVAILABLE',
      );
      return null;
    }
  }

  private async readActive(now: Date): Promise<ReadonlySet<string>> {
    const state = await this.prisma.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
      select: { active_manifest_id: true, emergency_disabled: true },
    });
    if (!state?.active_manifest_id || state.emergency_disabled)
      return new Set();
    const manifest = await this.prisma.release_profile_manifests.findUnique({
      where: { manifest_id: state.active_manifest_id },
      select: {
        operation_ids: true,
        effective_from: true,
        effective_to: true,
        catalogue_digest: true,
      },
    });
    if (!manifest) return new Set();
    if (now < manifest.effective_from || now >= manifest.effective_to)
      return new Set();
    if (manifest.catalogue_digest !== this.catalogueDigest) return new Set();
    return new Set(manifest.operation_ids);
  }
}
