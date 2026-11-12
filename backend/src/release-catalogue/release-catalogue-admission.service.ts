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
 *
 * Control-plane tables (closed catalogue class, no tenant_id).
 */
@Injectable()
export class ReleaseCatalogueAdmissionService {
  private readonly logger = new Logger(ReleaseCatalogueAdmissionService.name);
  private cached: ReadonlySet<string> = new Set();
  private fetchedAt = 0;
  static readonly REFRESH_MS = 5_000;

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RELEASE_CATALOGUE_DIGEST) private readonly catalogueDigest: string,
  ) {}

  async admittedOperationIds(now = Date.now()): Promise<ReadonlySet<string> | null> {
    if (!PRODUCTION_ADMISSION_ACCEPTED) return new Set();
    if (this.fetchedAt !== 0 && now - this.fetchedAt < ReleaseCatalogueAdmissionService.REFRESH_MS) {
      return this.cached;
    }
    try {
      this.cached = await this.readActive(new Date(now));
      this.fetchedAt = now;
      return this.cached;
    } catch {
      this.logger.warn('release admission store unreadable; operations answer RELEASE.AUTHORITY.UNAVAILABLE');
      this.fetchedAt = 0;
      return null;
    }
  }

  private async readActive(now: Date): Promise<ReadonlySet<string>> {
    const state = await this.prisma.release_control_state.findUnique({
      where: { id: STATE_ROW_ID },
      select: { active_manifest_id: true, emergency_disabled: true },
    });
    if (!state?.active_manifest_id || state.emergency_disabled) return new Set();
    const manifest = await this.prisma.release_profile_manifests.findUnique({
      where: { manifest_id: state.active_manifest_id },
      select: { operation_ids: true, effective_from: true, effective_to: true, catalogue_digest: true },
    });
    if (!manifest) return new Set();
    if (now < manifest.effective_from || now >= manifest.effective_to) return new Set();
    if (manifest.catalogue_digest !== this.catalogueDigest) return new Set();
    return new Set(manifest.operation_ids);
  }
}
