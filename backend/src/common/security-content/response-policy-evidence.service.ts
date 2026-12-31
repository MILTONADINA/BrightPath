import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { PrismaService } from '../../prisma/prisma.service';
import {
  HeaderPolicy,
  ObservedResponse,
  SecurityHeadersDecision,
  requiredKinds,
} from './header-policy.helper';
import { evaluateCapturedResponse } from './captured-response.helper';
import { SECURITY_CONTENT_SIGNALS } from './security-content.signals';

export interface CapturedResponse extends ObservedResponse {
  artifactId: string;
  environment: string;
  capturedAt: Date;
}

/** Canonical digest of a header set: lower-cased names, sorted, newline-joined. */
export function headersDigest(headers: ObservedResponse['headers']): string {
  const lines = Object.entries(headers)
    .filter(([, v]) => v !== undefined)
    .map(
      ([k, v]) =>
        `${k.toLowerCase()}: ${Array.isArray(v) ? v.join(', ') : String(v)}`,
    )
    .sort();
  return createHash('sha256').update(lines.join('\n')).digest('hex');
}

/**
 * Feature 79 FR-011 / US-79.3 - append-only response-policy evidence.
 *
 * Each captured deployed response (success, 4xx, 5xx, static asset, service
 * worker) is evaluated with the D2 header policy and appended to the
 * CONTROL_PLANE table `response_policy_evidence` (no tenant route; an
 * update/delete trigger keeps it append-only). Only the digest and verdict are
 * stored, never the header values or a response body.
 */
@Injectable()
export class ResponsePolicyEvidenceService {
  private readonly logger = new Logger(ResponsePolicyEvidenceService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record(
    captured: CapturedResponse,
    policy: HeaderPolicy,
  ): Promise<SecurityHeadersDecision> {
    const decision = evaluateCapturedResponse(captured, policy);
    await this.prisma.response_policy_evidence.create({
      data: {
        artifact_id: captured.artifactId,
        environment: captured.environment,
        url: captured.url,
        status: captured.status,
        response_kind: captured.kind,
        headers_digest: headersDigest(captured.headers),
        result: decision.outcome,
        violations:
          decision.outcome === 'fail'
            ? decision.violations.map((v) => ({ ...v }))
            : [],
        captured_at: captured.capturedAt,
      },
      select: { id: true },
    });
    this.logger.log(
      JSON.stringify({
        event:
          decision.outcome === 'pass'
            ? SECURITY_CONTENT_SIGNALS.headerEvidenceCaptured
            : SECURITY_CONTENT_SIGNALS.headerPolicyFailed,
        kind: captured.kind,
      }),
    );
    return decision;
  }

  /** Release gate: every kind the surface requires is recorded and none failed. */
  async artifactPasses(
    artifactId: string,
    environment: string,
    surface: HeaderPolicy['surface'] = 'portal',
  ): Promise<boolean> {
    const rows = await this.prisma.response_policy_evidence.findMany({
      where: { artifact_id: artifactId, environment },
      select: { response_kind: true, result: true },
      // 'fail' sorts first, so the page bound can never hide a failure.
      orderBy: { result: 'asc' },
      take: 100,
    });
    return (
      rows.length > 0 &&
      rows.every((r) => r.result === 'pass') &&
      requiredKinds(surface).every((k) =>
        rows.some((r) => r.response_kind === k),
      )
    );
  }
}
