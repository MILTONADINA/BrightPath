import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
/** Singleton control-plane row, shared with the release-control writers. */
export const STATE_ROW_ID = 1;

/**
 * Feature 39 (FR-015 edge case): the emergency-disable state.
 *
 * The pre-admitted LOCAL policy takes effect first and needs no key registry,
 * throttler store or manifest store; the durable row then carries it to other
 * instances. A read failure keeps the last known state (never flips to
 * enabled because the store is unreachable).
 */
@Injectable()
export class ReleaseDisableStateService {
  private readonly logger = new Logger(ReleaseDisableStateService.name);
  private localDisabled = false;
  private cachedDisabled = false;
  private fetchedAt = 0;
  static readonly REFRESH_MS = 5_000;

  constructor(private readonly prisma: PrismaService) {}

  disableLocally(): void {
    this.localDisabled = true;
  }

  /** Cleared only by a committed activation (release-control.service). */
  clearLocal(): void {
    this.localDisabled = false;
    this.cachedDisabled = false;
    this.fetchedAt = 0;
  }

  async isDisabled(now = Date.now()): Promise<boolean> {
    if (this.localDisabled) return true;
    if (now - this.fetchedAt < ReleaseDisableStateService.REFRESH_MS)
      return this.cachedDisabled;
    try {
      const row = await this.prisma.release_control_state.findUnique({
        where: { id: STATE_ROW_ID },
        select: { emergency_disabled: true },
      });
      this.cachedDisabled = row?.emergency_disabled === true;
    } catch {
      // Keep the last known state; an outage must not re-enable operations.
      this.logger.warn(
        'release_control_state unreadable; keeping last known disable state',
      );
    }
    this.fetchedAt = now;
    return this.cachedDisabled;
  }

  /**
   * Uncached read for a release-restricted runtime (PLATFORM_INVARIANTS_SPEC
   * INV-AUTHZ-028: the feature-39 request-time read may only deny; ADR-007
   * section 7: no positive decision is cached). An unreadable row denies.
   */
  async isDisabledFresh(): Promise<boolean> {
    if (this.localDisabled) return true;
    try {
      const row = await this.prisma.release_control_state.findUnique({
        where: { id: STATE_ROW_ID },
        select: { emergency_disabled: true },
      });
      return row?.emergency_disabled === true;
    } catch {
      this.logger.warn(
        'release_control_state unreadable; denying (uncached read)',
      );
      return true;
    }
  }
}
