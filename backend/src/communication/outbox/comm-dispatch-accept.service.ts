import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import { acceptDispatchTx } from './comm-dispatch-accept.helper';
import { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import {
  type CommDispatchDto,
  type CommDispatchResponseDto,
} from '../dto/comm-dispatch.dto';

/**
 * features/feature-09 FR-023 + FR-024 (BP-COMMS-PROVIDER-CHANNEL-001). Accepts one
 * conversation dispatch. Authority is the communication.dispatch capability for the
 * named school, never a role label; it is denied until a grant source admits it. Every
 * query carries the tenant and school predicates because the backend bypasses RLS. The
 * effect is never performed here: acceptance commits and the outbox worker dispatches.
 */
@Injectable()
export class CommDispatchAcceptService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
    private readonly authority: CommDispatchLiveAuthority,
  ) {}

  async accept(
    tenantId: string,
    actorId: string,
    dto: CommDispatchDto,
    sessionId: string | null = null,
  ): Promise<CommDispatchResponseDto> {
    return acceptDispatchTx(this.prisma, {
      tenantId,
      actorId,
      dto,
      grants: this.grants,
      authority: this.authority,
      sessionId,
      now: new Date(),
    });
  }
}
