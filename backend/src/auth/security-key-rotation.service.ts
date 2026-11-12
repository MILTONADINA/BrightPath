import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { findRecentSessionReauthProof } from './session-reauth-proof.helper';
import {
  operatorPrincipal,
  requireCapability,
  requireFreshStepUp,
  toRotationDto,
  type OperatorPrincipal,
} from './security-keys-supply-chain.helper';
import { applyRotationInTx } from './security-key-rotation-apply.helper';
import type { AuthenticatedRequest } from './authenticated-request.interface';
import type {
  SecurityKeysApproveDto,
  SecurityKeysRotateDto,
  SecurityKeysRotationDto,
} from './dto/security-keys-supply-chain.dto';

/**
 * Feature 80 two-person key rotation. POST /security/keys/rotate records a
 * PENDING_APPROVAL request, idempotent per (purpose, requested_key_id) and per
 * intent_id; POST /security/keys/rotations/:id/approve applies it only when
 * the approver differs from the requester, both hold the operator capability
 * with a step-up younger than 5 minutes, and the request is younger than 24 h.
 * Nothing here receives or returns key material.
 */
@Injectable()
export class SecurityKeyRotationService {
  constructor(private readonly prisma: PrismaService) {}

  private async stepUp(p: OperatorPrincipal, now: Date): Promise<void> {
    const proof = p.sessionId
      ? await findRecentSessionReauthProof(this.prisma, p, now.getTime())
      : null;
    requireFreshStepUp(proof?.authenticated_at ?? null, now);
  }

  async request(
    req: AuthenticatedRequest,
    dto: SecurityKeysRotateDto,
    now = new Date(),
  ): Promise<SecurityKeysRotationDto> {
    const p = operatorPrincipal(req);
    requireCapability(p, 'security.keys.rotate.request');
    await this.stepUp(p, now);
    const prior = await this.prisma.key_rotation_requests.findFirst({
      where: {
        OR: [
          { intent_id: dto.intent_id },
          { purpose: dto.purpose, requested_key_id: dto.requested_key_id },
        ],
      },
    });
    if (prior) {
      const same =
        prior.intent_id === dto.intent_id &&
        prior.purpose === dto.purpose &&
        prior.requested_key_id === dto.requested_key_id &&
        prior.fingerprint_prefix === dto.fingerprint_prefix;
      if (!same)
        throw new DomainException(
          ErrorCode.SECURITY_KEY_VERSION_UNAVAILABLE,
          'Rotation already requested for this version',
        );
      return toRotationDto(prior);
    }
    const created = await this.prisma.key_rotation_requests.create({
      data: {
        intent_id: dto.intent_id,
        purpose: dto.purpose,
        requested_key_id: dto.requested_key_id,
        fingerprint_prefix: dto.fingerprint_prefix,
        status: 'PENDING_APPROVAL',
        requested_by: p.userId,
        requested_at: now,
      },
    });
    return toRotationDto(created);
  }

  async approve(
    req: AuthenticatedRequest,
    id: string,
    _dto: SecurityKeysApproveDto,
    now = new Date(),
  ): Promise<SecurityKeysRotationDto> {
    const p = operatorPrincipal(req);
    requireCapability(p, 'security.keys.rotate.approve');
    await this.stepUp(p, now);
    return this.prisma.$transaction((tx) => applyRotationInTx(tx, p, id, now));
  }
}
