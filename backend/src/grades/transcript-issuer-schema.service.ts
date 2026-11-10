import {
  ConflictException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { ApproveIssuerSchemaDto } from './dto/transcript-issuer.dto';
import {
  assertApprovedIssuerSchema,
  TranscriptMinimizationError,
  type ApprovedIssuerSchema,
} from './transcript-minimization.helper';

/**
 * FR-011 / US-90.6: approves and reads the append-only field allowlist per issuer.
 * An allowlist naming a field outside the closed transcript catalogue is refused.
 */
@Injectable()
export class TranscriptIssuerSchemaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async approveSchema(
    tenantId: string,
    userId: string,
    dto: ApproveIssuerSchemaDto,
  ) {
    const replay = await this.prisma.transcript_issuer_schemas.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.issuer_id !== dto.issuer_id) {
        throw new ConflictException(
          'This intent_id was already used for a different issuer schema',
        );
      }
      return replay;
    }
    try {
      return await this.prisma.$transaction(async (tx) => {
        const latest = await tx.transcript_issuer_schemas.findFirst({
          where: { tenant_id: tenantId, issuer_id: dto.issuer_id },
          orderBy: { schema_version: 'desc' },
          select: { schema_version: true },
        });
        const schemaVersion = (latest?.schema_version ?? 0) + 1;
        const schema = requireValidSchema({
          issuer_id: dto.issuer_id,
          schema_version: schemaVersion,
          allowed_fields: dto.allowed_fields,
        });
        const row = await tx.transcript_issuer_schemas.create({
          data: {
            tenant_id: tenantId,
            issuer_id: dto.issuer_id,
            schema_version: schemaVersion,
            intent_id: dto.intent_id,
            allowed_fields: [...schema.allowed_fields],
            approved_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'TranscriptIssuerSchema',
            resourceId: row.id,
            changes: {
              issuer_id: dto.issuer_id,
              schema_version: schemaVersion,
              allowed_fields: [...schema.allowed_fields],
            },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw new ConflictException(
        'A concurrent approval won this issuer schema version',
      );
    }
  }

  /** The latest approved schema for an issuer, or null when none is configured. */
  async findLatestApproved(
    tenantId: string,
    issuerId: string,
  ): Promise<ApprovedIssuerSchema | null> {
    const row = await this.prisma.transcript_issuer_schemas.findFirst({
      where: { tenant_id: tenantId, issuer_id: issuerId },
      orderBy: { schema_version: 'desc' },
    });
    if (!row) return null;
    return {
      issuer_id: row.issuer_id,
      schema_version: row.schema_version,
      allowed_fields: row.allowed_fields,
    };
  }
}

/** Maps a helper refusal to a coded 422 so the caller sees the reason, not a 500. */
export function requireValidSchema(
  schema: ApprovedIssuerSchema | null,
): ApprovedIssuerSchema {
  try {
    return assertApprovedIssuerSchema(schema);
  } catch (error) {
    if (error instanceof TranscriptMinimizationError) {
      throw new UnprocessableEntityException({
        code: error.code,
        message: error.message,
      });
    }
    throw error;
  }
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
