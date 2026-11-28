import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { type AuthorityActor } from '../common/capabilities/institution-model-authority.capabilities';
import { InstitutionModelSandboxAdapter } from '../institution-model/institution-model-sandbox-adapter';
import { rejectClientRecipients } from './organization-communication-audience.helper';
import {
  composeComposition,
  listCompositionAudience,
} from './organization-communication-compositions.helper';
import { dispatchComposition } from './organization-communication-dispatch.helper';
import {
  InstitutionModelCompositionCreateDto,
  InstitutionModelDispatchDto,
  InstitutionModelLeafPageQueryDto,
} from './dto/organization-authority.dto';

/**
 * FR-011: a current authorized author (exact-leaf grant + current assignment)
 * composes exact versioned content for one purpose; the audience is derived
 * server-side and snapshotted. Dispatch is a DISTINCT capability: before any
 * provider effect it rechecks the dispatcher, the author, the content digest
 * and each recipient's consent. Provider effect goes only through the sandbox
 * adapter (no live provider, no keys).
 */
@Injectable()
export class OrganizationCommunicationCompositionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly sandbox: InstitutionModelSandboxAdapter,
  ) {}

  async compose(
    actor: AuthorityActor,
    dto: InstitutionModelCompositionCreateDto,
  ) {
    rejectClientRecipients(dto);
    return composeComposition(this.prisma, actor, dto);
  }

  async audience(
    actor: AuthorityActor,
    id: string,
    query: InstitutionModelLeafPageQueryDto,
  ) {
    return listCompositionAudience(this.prisma, actor, id, query);
  }

  async dispatch(
    actor: AuthorityActor,
    id: string,
    dto: InstitutionModelDispatchDto,
  ) {
    return dispatchComposition(this.prisma, this.sandbox, actor, id, dto);
  }
}
