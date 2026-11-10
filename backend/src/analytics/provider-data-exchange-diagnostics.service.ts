import { Injectable, Logger } from '@nestjs/common';
import {
  PROVIDER_DATA_EXCHANGE_CAPABILITIES as CAP,
  assertProviderDataExchangeCapability,
} from '../common/capabilities/provider-data-exchange.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { describeDiagnosticsAdmission } from '../common/graph-provider-data-exchange-diagnostics-helper';
import { diagnosticsProfileStore } from '../common/monitoring/diagnostics-profile.store';
import {
  DiagnosticsProfileRefresherService,
  toDiagnosticsProfile,
} from '../common/monitoring/diagnostics-profile-refresher.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * FR-008 / FR-010 / US-74.3 operator surface for the control-plane
 * diagnostics profile. Diagnostic profiles carry no tenant content, so the
 * facts are logged as structured operator events (no tenant audit row).
 */
@Injectable()
export class ProviderDataExchangeDiagnosticsService {
  private readonly logger = new Logger(
    ProviderDataExchangeDiagnosticsService.name,
  );

  constructor(
    private readonly prisma: PrismaService,
    private readonly refresher: DiagnosticsProfileRefresherService,
  ) {}

  private async load(environment: string) {
    const row = await this.prisma.diagnostics_profiles.findUnique({
      where: { environment },
    });
    if (!row) {
      throw new DomainException(
        ErrorCode.DIAGNOSTICS_PROFILE_NOT_FOUND,
        'No diagnostics profile exists for this environment',
      );
    }
    return row;
  }

  /**
   * Evaluates the stored profile against the admission checklist. It never
   * enables or approves anything: a passing result is evidence for the owner,
   * not authority to transmit.
   */
  async evaluateAdmission(
    actorId: string,
    roles: string[],
    environment: string,
  ) {
    assertProviderDataExchangeCapability(roles, CAP.DIAGNOSTICS_ADMIT);
    const row = await this.load(environment);
    const profile = toDiagnosticsProfile(row);
    const result = describeDiagnosticsAdmission(profile);
    this.logger.log({
      event: 'diagnostics.profile.admission_evaluated',
      actor_id: actorId,
      environment,
      admitted: result.admitted,
      missing: result.missing.length,
      blockers: result.blockers.length,
    });
    return {
      environment,
      provider: profile.provider,
      enabled: profile.enabled,
      kill_switch: profile.killSwitch,
      sampling: profile.sampling,
      region: profile.region,
      retention_days: profile.retentionDays,
      field_allowlist: profile.fieldAllowlist,
      admitted: result.admitted,
      missing: result.missing,
      blockers: result.blockers,
    };
  }

  /**
   * Engaging the kill switch only ever reduces transmission, so the platform
   * operator role suffices (no grant needed to stop a leak). It takes effect
   * in this instance at once and in every instance at its next refresh.
   */
  async engageKillSwitch(actorId: string, environment: string) {
    await this.load(environment);
    await this.prisma.diagnostics_profiles.update({
      where: { environment },
      data: { kill_switch: true, updated_at: new Date() },
    });
    diagnosticsProfileStore.engageKillSwitch();
    await this.refresher.refresh();
    this.logger.warn({
      event: 'diagnostics.killswitch.engaged',
      actor_id: actorId,
      environment,
    });
    return { environment, kill_switch: true };
  }
}
