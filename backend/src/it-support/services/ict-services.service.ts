import { Injectable } from '@nestjs/common';
import { AuditService } from '../../audit/audit.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../../common/keyset-pagination.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type { IctAdminScope } from './ict-admin-capability.guard';
import { ictSemanticDigest, runIctIntent } from './ict-intent.helper';
import type {
  IctServiceCreateDto,
  IctServiceListQueryDto,
  IctServicePageDto,
  IctServiceRecordResponseDto,
  IctServiceUpdateDto,
} from './ict-services.dto';
import {
  ICT_SERVICE_SELECT,
  ictNotFound,
  ictServiceAuditChanges,
  ictServiceCreateData,
  ictServiceScopeWhere,
  ictServiceUpdateData,
  requireGrantedLeaf,
  requireOwnerInLeaf,
  toIctServiceResponse,
} from './ict-services.helper';

/**
 * Feature 20 US-20.4 / FR-013 (BP-ICT-SERVICE-INVENTORY-001): register and
 * update ICT service/integration dependency records. A record is metadata
 * only: this service writes `ict_service_records`, its intent row and its
 * audit fact and nothing else, so creating or updating a record never changes
 * an integration change, a provider account, a credential or an activation.
 */
@Injectable()
export class IctServicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async list(
    scope: IctAdminScope,
    query: IctServiceListQueryDto,
  ): Promise<IctServicePageDto> {
    const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
    const where = ictServiceScopeWhere(scope);
    const [rows, total] = await Promise.all([
      this.prisma.ict_service_records.findMany({
        where,
        select: ICT_SERVICE_SELECT,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        take: limit + 1,
        ...createdAtCursorArgs(decodeCreatedAtCursor(query.after)),
      }),
      this.prisma.ict_service_records.count({ where }),
    ]);
    const page = toCursorPage(rows, limit, total);
    return { data: page.data.map(toIctServiceResponse), meta: page.meta };
  }

  async create(
    scope: IctAdminScope,
    dto: IctServiceCreateDto,
  ): Promise<IctServiceRecordResponseDto> {
    const organizationId = requireGrantedLeaf(scope, dto.organization_id);
    const ref = {
      tenantId: scope.tenantId,
      organizationId,
      actorId: scope.actorId,
      intentId: dto.intent_id,
      operation: 'ict.service.create' as const,
      digest: ictSemanticDigest({ ...dto }),
    };
    return runIctIntent(
      this.prisma,
      ref,
      async (tx) => {
        await requireOwnerInLeaf(
          tx,
          scope.tenantId,
          organizationId,
          dto.owner_id,
        );
        const row = await tx.ict_service_records.create({
          data: ictServiceCreateData(scope, organizationId, dto),
          select: ICT_SERVICE_SELECT,
        });
        await this.audit.logAwait(
          {
            tenantId: scope.tenantId,
            userId: scope.actorId,
            action: 'CREATE',
            resourceType: 'ict_service_record',
            resourceId: row.id,
            schoolId: organizationId,
            changes: ictServiceAuditChanges(fieldsOf(dto), row.version),
          },
          { tx },
        );
        return { resourceId: row.id, result: toIctServiceResponse(row) };
      },
      (id) => this.findOne(scope, id),
    );
  }

  async update(
    scope: IctAdminScope,
    serviceId: string,
    dto: IctServiceUpdateDto,
  ): Promise<IctServiceRecordResponseDto> {
    const current = await this.prisma.ict_service_records.findFirst({
      where: ictServiceScopeWhere(scope, serviceId),
      select: { organization_id: true },
    });
    if (!current) throw ictNotFound();
    const organizationId = current.organization_id;
    const where = {
      ...ictServiceScopeWhere(scope, serviceId),
      organization_id: organizationId,
    };
    const ref = {
      tenantId: scope.tenantId,
      organizationId,
      actorId: scope.actorId,
      intentId: dto.intent_id,
      operation: 'ict.service.update' as const,
      digest: ictSemanticDigest({ ...dto, service_id: serviceId }),
    };
    return runIctIntent(
      this.prisma,
      ref,
      async (tx) => {
        if (dto.owner_id) {
          await requireOwnerInLeaf(
            tx,
            scope.tenantId,
            organizationId,
            dto.owner_id,
          );
        }
        const changed = await tx.ict_service_records.updateMany({
          where: { ...where, version: dto.version },
          data: ictServiceUpdateData(scope.actorId, dto),
        });
        if (changed.count !== 1) {
          throw new DomainException(
            ErrorCode.ICT_VERSION_CONFLICT,
            'The record changed since it was read. Reload and reapply.',
          );
        }
        const row = await tx.ict_service_records.findFirstOrThrow({
          where,
          select: ICT_SERVICE_SELECT,
        });
        await this.audit.logAwait(
          {
            tenantId: scope.tenantId,
            userId: scope.actorId,
            action: 'UPDATE',
            resourceType: 'ict_service_record',
            resourceId: row.id,
            schoolId: organizationId,
            changes: ictServiceAuditChanges(fieldsOf(dto), row.version),
          },
          { tx },
        );
        return { resourceId: row.id, result: toIctServiceResponse(row) };
      },
      (id) => this.findOne(scope, id),
    );
  }

  /** Scoped read used for intent replay; uniform not-found. */
  async findOne(
    scope: IctAdminScope,
    serviceId: string,
  ): Promise<IctServiceRecordResponseDto> {
    const row = await this.prisma.ict_service_records.findFirst({
      where: ictServiceScopeWhere(scope, serviceId),
      select: ICT_SERVICE_SELECT,
    });
    if (!row) throw ictNotFound();
    return toIctServiceResponse(row);
  }
}

function fieldsOf(dto: object): string[] {
  return Object.keys(dto).filter(
    (key) => key !== 'intent_id' && key !== 'version',
  );
}
