import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_PAGE_SIZE } from './dto/locale-policy-common.dto';
import type {
  LocalePolicyCreateLevelStructureDto,
  LocalePolicyLevelStructureDto,
  LocalePolicyLevelStructurePageDto,
  LocalePolicySupersedeLevelStructureDto,
} from './dto/locale-policy-level-structure.dto';
import {
  localePolicyDigest,
  mapUniqueRace,
  runWithLocalePolicyIntent,
} from './locale-policy-intent.helper';
import {
  createStructureEffect,
  supersedeStructureEffect,
} from './locale-policy-level-structure-effects.helper';
import {
  getStructure,
  listStructures,
  validatedStructureInput,
} from './locale-policy-level-structure.helper';
import { assertSchoolInScope } from './locale-policy-request';

export interface LocalePolicyActor {
  tenantId: string;
  actorId: string;
  scope: ActorOrganizationScope | undefined;
}

/**
 * BP-ACADEMIC-LEVEL-001 (US-24.1, FR-012). A school owns one current level
 * structure; a change is a new effective-dated version and the prior version is
 * kept immutable, so memberships and historical labels that reference its
 * levels never change. Every query carries tenant AND school predicates.
 */
@Injectable()
export class LocalePolicyLevelStructureService {
  constructor(private readonly prisma: PrismaService) {}

  async create(
    actor: LocalePolicyActor,
    dto: LocalePolicyCreateLevelStructureDto,
  ): Promise<LocalePolicyLevelStructureDto> {
    assertSchoolInScope(actor.scope, dto.organization_id);
    const input = validatedStructureInput(dto.levels, dto.effective_from);
    const scope = {
      tenantId: actor.tenantId,
      organizationId: dto.organization_id,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest(
      'LOCALE_LEVEL_STRUCTURE_CREATE',
      dto.organization_id,
      {
        ...dto,
      },
    );
    return mapUniqueRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: 'LOCALE_LEVEL_STRUCTURE_CREATE',
              intentId: dto.intent_id,
              digest,
            },
            () => createStructureEffect(tx, scope, dto, input),
          ),
        ),
      'STRUCTURE_EXISTS',
    );
  }

  async supersede(
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
    dto: LocalePolicySupersedeLevelStructureDto,
  ): Promise<LocalePolicyLevelStructureDto> {
    assertSchoolInScope(actor.scope, organizationId);
    const input = validatedStructureInput(dto.levels, dto.effective_from);
    const scope = {
      tenantId: actor.tenantId,
      organizationId,
      actorId: actor.actorId,
    };
    const digest = localePolicyDigest('LOCALE_LEVEL_STRUCTURE_SUPERSEDE', id, {
      ...dto,
    });
    return mapUniqueRace(
      () =>
        this.prisma.$transaction((tx) =>
          runWithLocalePolicyIntent(
            tx,
            {
              ...scope,
              operation: 'LOCALE_LEVEL_STRUCTURE_SUPERSEDE',
              intentId: dto.intent_id,
              digest,
            },
            () => supersedeStructureEffect(tx, scope, id, dto, input),
          ),
        ),
      'STALE_BASE_VERSION',
    );
  }

  async list(
    actor: LocalePolicyActor,
    organizationId: string,
    limit = DEFAULT_PAGE_SIZE,
    after?: string,
  ): Promise<LocalePolicyLevelStructurePageDto> {
    assertSchoolInScope(actor.scope, organizationId);
    return listStructures(
      this.prisma,
      actor.tenantId,
      organizationId,
      limit,
      after,
    );
  }

  async get(
    actor: LocalePolicyActor,
    id: string,
    organizationId: string,
  ): Promise<LocalePolicyLevelStructureDto> {
    assertSchoolInScope(actor.scope, organizationId);
    return getStructure(this.prisma, actor.tenantId, organizationId, id);
  }
}
