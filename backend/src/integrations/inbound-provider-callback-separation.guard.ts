import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import { inboundCallbackSeparation } from '../common/graph-provider-webhook-delivery-policy-helper';

/**
 * Feature 76 FR-009 / FR-010 / US-76.3. Inbound provider callbacks are NOT the
 * tenant webhook feature: each authenticates only with its provider's own
 * raw-body contract and secret, and resolves to exactly one tenant merchant
 * configuration (INV-TENANCY-007, feature 75). The two secret spaces and code
 * paths are disjoint by construction:
 *
 * - tenant webhook secrets are generated server-side in the `bpwhsec_` namespace,
 *   stored only in `webhook_signing_keys`, and used only by the outbound
 *   signer in `graph-provider-webhook-delivery-policy-helper.ts`;
 * - provider secrets are the per-provider variables below, read only by their
 *   own callback verifier, and never by the outbound signer.
 *
 * Every inbound provider callback entry point is listed here by name (O-55-6
 * route-scan) with the provider secret variables its verifier may read.
 */
export const INBOUND_PROVIDER_CALLBACK_ENDPOINTS = [
  {
    name: 'mpesa-webhook',
    kind: 'edge-function',
    providerSecrets: [] as string[],
  },
  {
    name: 'mtn-webhook',
    kind: 'edge-function',
    providerSecrets: ['MTN_API_KEY', 'MTN_API_USER', 'MTN_SUBSCRIPTION_KEY'],
  },
  {
    name: 'airtel-webhook',
    kind: 'edge-function',
    providerSecrets: ['AIRTEL_WEBHOOK_SECRET'],
  },
  {
    name: 'stripe-webhook',
    kind: 'edge-function',
    providerSecrets: ['STRIPE_WEBHOOK_SECRET', 'STRIPE_SECRET_KEY'],
  },
  {
    name: 'whatsapp-webhook',
    kind: 'edge-function',
    providerSecrets: ['WHATSAPP_APP_SECRET', 'WHATSAPP_VERIFY_TOKEN'],
  },
  {
    name: 'POST /internal/mobile-money/settle',
    kind: 'nestjs',
    providerSecrets: [] as string[],
  },
] as const;

/**
 * Applied first on every NestJS inbound provider callback route. A request
 * that presents tenant outbound-webhook signature material is refused before
 * provider verification or any correlation lookup, with an identity-opaque
 * 401 and no financial state change. The denial is logged by reason class.
 */
@Injectable()
export class InboundProviderCallbackSeparationGuard implements CanActivate {
  private readonly logger = new Logger(
    InboundProviderCallbackSeparationGuard.name,
  );

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    const decision = inboundCallbackSeparation(req.headers ?? {});
    if (decision.accept) return true;
    this.logger.warn(`inbound callback refused reason=${decision.reason}`);
    throw new UnauthorizedException({
      statusCode: 401,
      message: 'Unauthorized',
    });
  }
}
