import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ResearchCatalogueApproverPort } from './research-catalogue-approver.port';
import type {
  ResearchCatalogueActivateDto,
  ResearchCatalogueListQueryDto,
  ResearchCatalogueRevokeDto,
} from './dto/research-catalogue.dto';

export interface CatalogueActor {
  readonly tenantId: string;
  readonly userId: string;
}

@Injectable()
export class ResearchCatalogueService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly approver: ResearchCatalogueApproverPort,
  ) {}

  list(
    _actor: CatalogueActor,
    _organizationId: string,
    _query: ResearchCatalogueListQueryDto,
  ): Promise<unknown> {
    return Promise.reject(new Error('not implemented'));
  }

  activate(
    _actor: CatalogueActor,
    _organizationId: string,
    _dto: ResearchCatalogueActivateDto,
  ): Promise<unknown> {
    return Promise.reject(new Error('not implemented'));
  }

  revoke(
    _actor: CatalogueActor,
    _organizationId: string,
    _activationId: string,
    _dto: ResearchCatalogueRevokeDto,
  ): Promise<unknown> {
    return Promise.reject(new Error('not implemented'));
  }
}
