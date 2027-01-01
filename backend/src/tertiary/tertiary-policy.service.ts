import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { TertiaryPolicyListQueryDto } from './dto/tertiary-policy.dto';
import { keysetPage } from './tertiary-db.helper';
import {
  resolveTertiaryCtx,
  scopeWhere,
  type TertiaryActor,
} from './tertiary-scope.helper';

const POLICY_SELECT = {
  id: true,
  policy_kind: true,
  version_no: true,
  status: true,
  body: true,
} as const;

/**
 * Versioned tertiary policies (FR-001). A policy is a school-scoped record
 * with no default: until one is published, every dependent transition refuses
 * naming it. Publication is the two-person draft service.
 */
@Injectable()
export class TertiaryPolicyService {
  constructor(private readonly prisma: PrismaService) {}

  async list(actor: TertiaryActor, query: TertiaryPolicyListQueryDto) {
    const ctx = await resolveTertiaryCtx(
      this.prisma,
      actor,
      query.organization_id,
    );
    return keysetPage(
      (page) =>
        this.prisma.tertiary_policy_versions.findMany({
          where: {
            ...scopeWhere(ctx),
            ...(query.policy_kind ? { policy_kind: query.policy_kind } : {}),
          },
          select: POLICY_SELECT,
          ...page,
          take: page.take,
        }),
      query.limit,
      query.after,
    );
  }
}
