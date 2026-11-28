import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { toIdCursorPage } from '../common/id-cursor-page.helper';
import {
  AUTHORITY_SCHEMA,
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  authorizedLeafIds,
} from '../common/capabilities/institution-model-authority.capabilities';
import {
  MERCHANT_BINDING_SELECT as SELECT,
  projectBinding,
} from './organization-merchant-binding.helper';
import {
  approveMerchantBinding,
  proposeMerchantBinding,
  revokeMerchantBinding,
} from './organization-merchant-bindings-transitions.helper';
import {
  InstitutionModelMerchantBindingApproveDto,
  InstitutionModelMerchantBindingProposeDto,
  InstitutionModelOptionalLeafPageQueryDto,
  InstitutionModelRevocationDto,
} from './dto/organization-authority.dto';

/**
 * FR-013 / FR-014: a merchant binding is configured by an independently
 * authorized transition. A maker proposes; a DIFFERENT principal holding the
 * approve grant on the same exact leaf approves the exact reviewed digest.
 * Activation and revocation are compare-and-set on state, so a substituted
 * proposal or a revocation raced before activation leaves only the reviewed
 * binding effective. A group directory entry, a staff assignment or a payment
 * initiation never creates this authority.
 */
@Injectable()
export class OrganizationMerchantBindingsService {
  constructor(private readonly prisma: PrismaService) {}

  async propose(
    actor: AuthorityActor,
    dto: InstitutionModelMerchantBindingProposeDto,
  ) {
    return proposeMerchantBinding(this.prisma, actor, dto);
  }

  async approve(
    actor: AuthorityActor,
    id: string,
    dto: InstitutionModelMerchantBindingApproveDto,
  ) {
    return approveMerchantBinding(this.prisma, actor, id, dto);
  }

  async revoke(
    actor: AuthorityActor,
    id: string,
    dto: InstitutionModelRevocationDto,
  ) {
    return revokeMerchantBinding(this.prisma, actor, id, dto);
  }

  /** FR-009: only leaves with an explicit read grant; others are absent, not counted. */
  async list(
    actor: AuthorityActor,
    query: InstitutionModelOptionalLeafPageQueryDto,
  ) {
    const limit = query.limit ?? 25;
    return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
      let leaves = await authorizedLeafIds(
        this.prisma,
        actor,
        OPS.MERCHANT_BINDING_READ,
      );
      if (query.organization_id)
        leaves = leaves.filter((leaf) => leaf === query.organization_id);
      if (leaves.length === 0)
        return {
          data: [],
          meta: { total: 0, limit, hasMore: false, nextCursor: null },
        };
      const where = {
        tenant_id: actor.tenantId,
        organization_id: { in: leaves },
      };
      const [rows, total] = await Promise.all([
        this.prisma.merchant_bindings.findMany({
          where: {
            ...where,
            ...(query.after ? { id: { gt: query.after } } : {}),
          },
          select: SELECT,
          orderBy: { id: 'asc' },
          take: limit + 1,
        }),
        this.prisma.merchant_bindings.count({ where }),
      ]);
      const page = toIdCursorPage(rows, limit, total);
      return { data: page.data.map(projectBinding), meta: page.meta };
    });
  }
}
