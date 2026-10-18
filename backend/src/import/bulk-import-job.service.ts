import { BadRequestException, Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  BulkImportRequestDto,
  CreateBulkImportJobDto,
} from './dto/bulk-import.dto';
import { BulkImportJobStore, bulkImportJobView } from './bulk-import-job.store';
import { bulkImportDigest } from './bulk-import-digest.helper';
import {
  assertBulkImportRequestSize,
  prepareBulkImport,
} from './bulk-import-preflight.helper';
import { operationalSchoolWhere } from '../common/operational-school-scope.helper';

const ORG_OPTION_LIMIT = 100;

@Injectable()
export class BulkImportJobService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly store: BulkImportJobStore,
  ) {}

  async organizations(tenantId: string, scope: ActorOrganizationScope) {
    const rows = await this.prisma.organizations.findMany({
      where: {
        ...operationalSchoolWhere(tenantId),
        ...(scope.tenantWide ? {} : { id: { in: scope.organizationIds } }),
      },
      select: { id: true, name: true },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: ORG_OPTION_LIMIT + 1,
    });
    return {
      organizations: rows.slice(0, ORG_OPTION_LIMIT),
      hasMore: rows.length > ORG_OPTION_LIMIT,
    };
  }

  async validate(
    dto: BulkImportRequestDto,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
  ) {
    const prepared = await prepareBulkImport(
      this.prisma,
      dto,
      tenantId,
      actorId,
      scope,
    );
    return prepared.result;
  }

  async create(
    dto: CreateBulkImportJobDto,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
  ) {
    assertBulkImportRequestSize(dto);
    assertScopeCoversOrganization(
      scope,
      dto.organizationId,
      'that organization',
    );
    const idempotencyKey = bulkImportDigest({
      namespace: 'bulk-import-job',
      tenantId,
      actorId,
      key: dto.idempotencyKey,
    });
    const fingerprint = bulkImportDigest({
      namespace: 'bulk-import-raw-intent-v1',
      entityType: dto.entityType,
      organizationId: dto.organizationId,
      mapping: dto.mapping ?? {},
      rows: dto.rows,
    });
    const replay = await this.store.replayExact({
      tenantId,
      actorId,
      idempotencyKey,
      fingerprint,
    });
    if (replay) return bulkImportJobView(replay);
    const validated = await prepareBulkImport(
      this.prisma,
      dto,
      tenantId,
      actorId,
      scope,
    );
    if (!validated.result.valid) {
      throw new BadRequestException({
        message: 'Import validation failed',
        ...validated.result,
      });
    }
    const job = await this.store.createOrReplay({
      tenantId,
      organizationId: dto.organizationId,
      actorId,
      entityType: dto.entityType,
      idempotencyKey,
      fingerprint,
      fileName: dto.fileName,
      mapping: dto.mapping ?? {},
      rows: validated.prepared,
    });
    return bulkImportJobView(job);
  }

  async get(
    jobId: string,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
  ) {
    const job = await this.store.owned(jobId, tenantId, actorId);
    assertScopeCoversOrganization(scope, job.organization_id, 'this import');
    return bulkImportJobView(job);
  }

  async errors(
    jobId: string,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
    page: number,
    limit: number,
  ) {
    const job = await this.store.owned(jobId, tenantId, actorId);
    assertScopeCoversOrganization(scope, job.organization_id, 'this import');
    return this.store.errors(job, page, limit);
  }

  async cancel(
    jobId: string,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
  ) {
    const job = await this.store.owned(jobId, tenantId, actorId);
    assertScopeCoversOrganization(scope, job.organization_id, 'this import');
    return bulkImportJobView(await this.store.cancel(job));
  }

  async retry(
    jobId: string,
    tenantId: string,
    actorId: string,
    scope: ActorOrganizationScope,
  ) {
    const job = await this.store.owned(jobId, tenantId, actorId);
    assertScopeCoversOrganization(scope, job.organization_id, 'this import');
    return bulkImportJobView(await this.store.retry(job));
  }
}
