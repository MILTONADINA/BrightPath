import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { OperationDenialReason } from '../common/graph-provider-money-messages-identity-policy-helper';
import { admitAuthFactor } from './auth-factor-provider-operation.helper';
import {
  deniedOutcome,
  loadProviderAdmissionFacts,
  recordProviderAdmissionDenial,
  type ProviderAdmissionOutcome,
} from '../communication/communication-provider-admission.helper';
import {
  isProviderBackedFactor,
  type AuthFactorEffectRequest,
} from './auth-factor-admission.helper';

/**
 * FR-015 / US-75.5: provider-operation admission for provider-backed identity
 * factors, applied at the point the factor's provider effect would happen
 * (code delivery, provider ceremony). It loads the tenant school's current
 * provider_operation_decisions for the EXACT factor and asks admitAuthFactor,
 * so approving sms_otp never admits email_otp or passkey for the same provider.
 *
 * It is never called on the password sign-in or session path, so it cannot
 * block core login. It never throws: callers get a denial outcome. A denial
 * inside a tenant records a sanitized audit fact (no address, phone, code or
 * payload); a pre-tenant denial can only be logged, because audit_logs needs
 * a tenant.
 */
@Injectable()
export class AuthFactorAdmissionService {
  private readonly logger = new Logger(AuthFactorAdmissionService.name);

  constructor(private readonly prisma: PrismaService) {}

  async admitFactorEffect(
    request: AuthFactorEffectRequest,
    now: Date = new Date(),
  ): Promise<ProviderAdmissionOutcome> {
    if (!isProviderBackedFactor(request.factor)) {
      return deniedOutcome('operation_not_admitted');
    }
    const { tenantId, organizationId } = request;
    if (!tenantId) {
      this.logger.warn(
        `factor admission denied: ${request.factor} has no tenant scope`,
      );
      return deniedOutcome('scope_mismatch');
    }
    if (!organizationId) {
      return this.deny(request, tenantId, 'scope_mismatch');
    }
    try {
      const facts = await loadProviderAdmissionFacts(
        this.prisma,
        tenantId,
        organizationId,
        'IDENTITY',
        request.factor,
      );
      if (!facts) return this.deny(request, tenantId, 'scope_mismatch', true);
      const verdict = admitAuthFactor(
        {
          tenantId,
          organizationId,
          factor: request.factor,
          provider: request.provider,
          accountRef: request.accountRef,
          environment: request.environment,
          country: facts.country,
        },
        facts.decisions,
        now,
      );
      if (verdict.outcome === 'allow') {
        return { admitted: true, decisionId: verdict.decisionId };
      }
      return this.deny(request, tenantId, verdict.reason);
    } catch {
      this.logger.error(
        `factor admission store unavailable; ${request.factor} denied`,
      );
      return this.deny(request, tenantId, 'operation_not_admitted');
    }
  }

  private async deny(
    request: AuthFactorEffectRequest,
    tenantId: string,
    reason: OperationDenialReason,
    foreignSchool = false,
  ): Promise<ProviderAdmissionOutcome> {
    try {
      await recordProviderAdmissionDenial(this.prisma, {
        tenantId,
        organizationId: foreignSchool ? null : request.organizationId,
        actorId: request.actorId,
        family: 'IDENTITY',
        operation: request.factor,
        reason,
      });
    } catch {
      this.logger.error('factor admission denial audit write failed');
    }
    return deniedOutcome(reason);
  }
}
