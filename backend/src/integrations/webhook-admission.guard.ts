import { CanActivate, Injectable, NotFoundException } from '@nestjs/common';

/**
 * Feature 76 FR-001 (BP-BLUEPRINT-0459-001, O-76-1, O-53-4).
 *
 * `BP-INT-WEBHOOK-001` is a nonterminal candidate and is not admitted in any
 * release profile (O-76-1: "Not in release 1"). Every webhook control,
 * configuration/probe route and delivery effect is therefore unavailable at
 * this server boundary. The list below names the admitted webhook rows; it is
 * empty and can only change with a dedicated accepted outcome, threat model,
 * conforming evidence and the ADR-007 signed admission. No environment
 * variable, role label or client flag can enable a webhook route.
 */
export const WEBHOOK_ADMITTED_ROWS: readonly string[] = [];

/** True only when an approved profile admits a webhook row. */
export function isWebhookFeatureAdmitted(
  admittedRows: readonly string[] = WEBHOOK_ADMITTED_ROWS,
): boolean {
  return admittedRows.length > 0;
}

/**
 * Denies every webhook route while the feature is unadmitted. Per O-53-4 a
 * compiled-but-unadmitted operation answers 404 with the registered disabled
 * code, before authentication, with no tenant, school or user identifiers, so
 * a disabled route reveals nothing about the caller or any webhook.
 */
@Injectable()
export class WebhookAdmissionGuard implements CanActivate {
  canActivate(): boolean {
    if (isWebhookFeatureAdmitted()) return true;
    throw new NotFoundException({
      statusCode: 404,
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'Not found',
    });
  }
}
