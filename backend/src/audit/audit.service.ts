import {
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  writeImportOutcome,
  type ImportOutcomeParams,
} from './import-audit-write.helper';
import type { AuditLogParams, AuditWriteOptions } from './audit-log.types';

export type { AuditLogParams, AuditWriteOptions } from './audit-log.types';

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Fire-and-forget audit persist for mutation actions (the mutation's own row
   * is the primary evidence, so a dropped audit row is tolerable). NEVER blocks.
   */
  log(params: AuditLogParams): void {
    this.logAwait(params).catch((err: Error) =>
      this.logger.error(`Audit log not persisted: ${err.message}`),
    );
  }

  /**
   * Awaitable audit persist — use for actions that MUST leave a durable record
   * (a READ of sensitive PII has NO mutation row as secondary evidence, and on
   * Vercel serverless a post-response fire-and-forget write is dropped when the
   * instance freezes). Awaits the create; swallows DB failures so auditing never
   * breaks the request. The one exception is a READ with no tenant: that
   * audit cannot be written at all, so it THROWS and the caller must not
   * release the PII it was about to return.
   */
  async logAwait(
    params: AuditLogParams,
    opts: AuditWriteOptions = {},
  ): Promise<void> {
    // INV-CONC-002 / INV-VERIFY-068: a mutation of an official record passes
    // `tx` (the row commits or rolls back with the mutation) or `failClosed`
    // (a persist failure is surfaced to the caller, never acknowledged).
    const strict = opts.failClosed === true || opts.tx !== undefined;
    const writer: Pick<Prisma.TransactionClient, 'audit_logs'> =
      opts.tx ?? this.prisma;
    // Runtime guard: the column is NOT NULL, so a tenant-less row can only be
    // rejected by the DB. Refuse it loudly instead of coercing or dropping.
    if (!params.tenantId) {
      this.logger.error(
        `Audit log refused: no tenant (${params.action} ${params.resourceType})`,
      );
      if (params.action === 'READ') {
        throw new InternalServerErrorException(
          'Access audit could not be recorded',
        );
      }
      if (strict) {
        throw new InternalServerErrorException(
          'Audit record could not be written',
        );
      }
      return;
    }
    // Structured log for Loki/Grafana visibility (synchronous).
    this.logger.log(
      JSON.stringify({
        message: 'AUDIT',
        action: params.action,
        resource: params.resourceType,
        resourceId: params.resourceId,
        tenantId: params.tenantId,
        userId: params.userId,
      }),
    );
    try {
      await writer.audit_logs.create({
        data: {
          tenant_id: params.tenantId,
          user_id: params.userId,
          action: params.action,
          resource_type: params.resourceType,
          resource_id: params.resourceId,
          school_id: params.schoolId,
          changes: (params.changes ?? {}) as Prisma.InputJsonValue,
          ip_address: params.ipAddress,
          user_agent: params.userAgent,
          status: 'success',
        },
      });
    } catch (err) {
      if (strict) {
        this.logger.error(`Audit log not persisted: ${(err as Error).message}`);
        throw new InternalServerErrorException(
          'Audit record could not be written',
        );
      }
      this.logger.warn(`Audit log failed: ${(err as Error).message}`);
    }
  }

  /**
   * Persist a free-form audit entry written by a client (POST /audit-logs) and
   * return the stored row. Unlike {@link log}, this awaits the write so the API
   * can confirm persistence and echo the created record. tenant_id/user_id are
   * supplied by the controller from the JWT — never from the request body.
   */
  async record(params: {
    tenantId: string;
    userId?: string;
    action: string;
    resourceType?: string;
    resourceId?: string;
    changes?: Record<string, unknown>;
    ipAddress?: string;
    userAgent?: string;
  }) {
    return this.prisma.audit_logs.create({
      data: {
        tenant_id: params.tenantId,
        user_id: params.userId,
        // A client may report telemetry, but it cannot attest that an
        // authoritative domain mutation succeeded. Preserve the claim inside
        // changes and keep it out of the successful resource audit stream.
        action: 'client.reported',
        resource_type: 'client_telemetry',
        resource_id: undefined,
        changes: {
          claimed_action: params.action,
          claimed_resource_type: params.resourceType ?? null,
          claimed_resource_id: params.resourceId ?? null,
          metadata: params.changes ?? {},
        } as Prisma.InputJsonValue,
        ip_address: params.ipAddress,
        user_agent: params.userAgent,
        status: 'client_reported',
      },
    });
  }

  /**
   * Server-authoritative outcome of a completed import job. Called only by
   * DataImportLogController after it derives the counts from the durable job
   * result, never from a client body. Writes the import-history discriminant
   * so GET /admin/import-history lists it.
   */
  async recordImportOutcome(params: ImportOutcomeParams) {
    return writeImportOutcome(this.prisma, params);
  }

  async findAll(params: {
    tenantId: string;
    resourceType?: string;
    resourceId?: string;
    userId?: string;
    page?: number;
    limit?: number;
  }) {
    const where: Prisma.audit_logsWhereInput = {
      tenant_id: params.tenantId,
    };
    if (params.resourceType) where.resource_type = params.resourceType;
    if (params.resourceId) where.resource_id = params.resourceId;
    if (params.userId) where.user_id = params.userId;

    const page = params.page ?? 1;
    const limit = Math.min(params.limit ?? 50, 100);

    const [data, total] = await Promise.all([
      this.prisma.audit_logs.findMany({
        where,
        orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.audit_logs.count({ where }),
    ]);

    return { data, meta: { total, page, limit } };
  }
}
