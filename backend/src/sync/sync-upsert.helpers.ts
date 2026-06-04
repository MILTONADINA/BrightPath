import { BadRequestException } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** Validate + whitelist a raw sync body against a per-table DTO; rejects any
 *  field not declared on the DTO (the mass-assignment guard). */
export async function validateSyncDto<T extends object>(
  Cls: new () => T,
  raw: Record<string, unknown>,
): Promise<T> {
  const instance = plainToInstance(Cls, raw, {
    enableImplicitConversion: false,
  });
  const errors = await validate(instance, {
    whitelist: true,
    forbidNonWhitelisted: true,
  });
  if (errors.length) {
    throw new BadRequestException({
      message: 'Sync payload validation failed',
      errors: errors.map((e) => ({
        field: e.property,
        constraints: e.constraints,
      })),
    });
  }
  return instance;
}

/** Server-authoritative last-write-wins: throw 409 (with the server record)
 *  when the server's row is newer than the client's known base version. */
export function assertNoConflict(
  serverUpdatedAt: Date | null | undefined,
  baseUpdatedAt: string | undefined,
  serverRecord: Record<string, unknown>,
): void {
  // No base version supplied ⇒ conflict detection is opt-in; client write wins.
  if (!serverUpdatedAt || !baseUpdatedAt) return;
  if (serverUpdatedAt.getTime() > new Date(baseUpdatedAt).getTime()) {
    const { tenant_id: _t, ...safe } = serverRecord;
    throw new DomainException(
      ErrorCode.SYNC_CONFLICT,
      'Record was modified by another client',
      {
        server_id: serverRecord.id,
        server_updated_at: serverUpdatedAt.toISOString(),
        server_record: safe,
      },
    );
  }
}

/** Confirm an FK belongs to the caller's tenant (cross-tenant write guard).
 *  Returns 400 SYNC_DEPENDENCY_MISSING (not 404) so existence in another tenant
 *  is never confirmed. */
export async function assertOwnedInTenant(
  prisma: PrismaService,
  model: 'classes' | 'students' | 'assessments' | 'class_sections',
  id: string,
  tenantId: string,
  label: string,
): Promise<void> {
  const where: Record<string, unknown> = { id, tenant_id: tenantId };
  if (model === 'students') where.deleted_at = null;
  const found = await (
    prisma[model] as { findFirst: (a: unknown) => Promise<unknown> }
  ).findFirst({ where, select: { id: true } });
  if (!found) {
    throw new DomainException(
      ErrorCode.SYNC_DEPENDENCY_MISSING,
      `${label} not found in your tenant`,
      { id },
    );
  }
}
