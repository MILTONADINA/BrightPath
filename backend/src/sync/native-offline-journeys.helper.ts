/**
 * Feature 25 (BPA-NATIVE-OFFLINE-JOURNEYS) server primitives.
 *
 * - Registry publication, keyset-paged at most 100 (FR-001/FR-002).
 * - Durable intent receipt: one intent_id binds catalogue operation, owner
 *   principal, tenant, ADR-006 leaf school and request digest to a
 *   server-issued reconciliation id and effect id set (FR-009, US-25.4).
 * - Authenticated status-by-intent read, non-disclosing (FR-007/FR-009).
 *
 * Every query carries tenant_id AND organization_id AND owner predicates:
 * Prisma connects as service_role and bypasses RLS.
 *
 * Non-activating: NATIVE_OFFLINE_ADMITTED_OPERATIONS is empty because LB-09
 * has not assigned catalogue_operation_id values and FIRST_SCHOOL_PORTAL_V1
 * admits no native offline journey (LB-18). Registration therefore answers
 * RELEASE.OPERATION.DISABLED before any database access.
 */
import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ERROR_ENVELOPE_VERSION,
  ERROR_REGISTRY,
} from '../common/errors/error-contract.registry';
import { operationalSchoolExists } from '../common/operational-school-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  NativeOfflineJourneysIntentStatusDto,
  NativeOfflineJourneysRegisterIntentDto,
  NativeOfflineJourneysRegistryPageDto,
} from './dto/native-offline-journeys.dto';

/** Closed allowlist of admitted catalogue operations (LB-09: none yet). */
export const NATIVE_OFFLINE_ADMITTED_OPERATIONS: ReadonlySet<string> =
  new Set<string>();

export interface NativeOfflineScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly userId: string;
}

type IntentRow = {
  intent_id: string;
  catalogue_operation_id: string;
  state: string;
  effect_ids: string[];
  reconciliation_id: string;
  owner_user_id: string;
  request_digest: string;
  updated_at: Date;
};

const SELECT = {
  intent_id: true,
  catalogue_operation_id: true,
  state: true,
  effect_ids: true,
  reconciliation_id: true,
  owner_user_id: true,
  request_digest: true,
  updated_at: true,
} as const;

export function toIntentStatus(
  row: IntentRow,
): NativeOfflineJourneysIntentStatusDto {
  return {
    intent_id: row.intent_id,
    catalogue_operation_id: row.catalogue_operation_id,
    state: row.state,
    effect_ids: [...row.effect_ids],
    reconciliation_id: row.reconciliation_id,
    updated_at: row.updated_at.toISOString(),
  };
}

/** The non-disclosing answer: missing and out-of-scope are identical. */
export function intentNotFound(): DomainException {
  return new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
}

export function registryPage(
  cursor: string | undefined,
  limit: number | undefined,
): NativeOfflineJourneysRegistryPageDto {
  const size = Math.min(Math.max(limit ?? 25, 1), 100);
  const sorted = [...ERROR_REGISTRY].sort((a, b) =>
    a.code < b.code ? -1 : a.code > b.code ? 1 : 0,
  );
  const start = cursor ? sorted.filter((e) => e.code <= cursor).length : 0;
  const page = sorted.slice(start, start + size);
  const more = start + size < sorted.length;
  return {
    envelope_version: ERROR_ENVELOPE_VERSION,
    items: page.map((e) => ({ ...e, details: [...e.details] })),
    next_cursor: more && page.length > 0 ? page[page.length - 1].code : null,
  };
}

@Injectable()
export class NativeOfflineJourneysHelper {
  constructor(private readonly prisma: PrismaService) {}

  /** Caller holds a role in this tenant at this leaf school (or tenant-wide). */
  async assertSchoolScope(scope: NativeOfflineScope): Promise<void> {
    const [school, role] = await Promise.all([
      operationalSchoolExists(
        this.prisma,
        scope.tenantId,
        scope.organizationId,
      ),
      this.prisma.user_roles.findFirst({
        where: {
          user_id: scope.userId,
          tenant_id: scope.tenantId,
          OR: [
            { organization_id: scope.organizationId },
            { organization_id: null },
          ],
        },
        select: { id: true },
      }),
    ]);
    if (!school || !role) throw intentNotFound();
  }

  async registerIntent(
    scope: NativeOfflineScope,
    dto: NativeOfflineJourneysRegisterIntentDto,
  ): Promise<NativeOfflineJourneysIntentStatusDto> {
    if (!NATIVE_OFFLINE_ADMITTED_OPERATIONS.has(dto.catalogue_operation_id)) {
      throw new DomainException(
        ErrorCode.RELEASE_OPERATION_DISABLED,
        'This operation is not available',
      );
    }
    await this.assertSchoolScope(scope);
    const existing = await this.findOwned(scope, dto.intent_id);
    if (existing) return this.replayOrReject(existing, dto);
    try {
      const created = await this.prisma.native_offline_intent_receipts.create({
        data: {
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
          owner_user_id: scope.userId,
          intent_id: dto.intent_id,
          catalogue_operation_id: dto.catalogue_operation_id,
          request_digest: dto.request_digest,
          reconciliation_id: randomUUID(),
          state: 'received',
          effect_ids: [],
        },
        select: SELECT,
      });
      return toIntentStatus(created);
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const raced = await this.findOwned(scope, dto.intent_id);
        if (raced) return this.replayOrReject(raced, dto);
        throw this.identityConflict();
      }
      throw error;
    }
  }

  async readStatus(
    scope: NativeOfflineScope,
    intentId: string,
  ): Promise<NativeOfflineJourneysIntentStatusDto> {
    await this.assertSchoolScope(scope);
    const row = await this.findOwned(scope, intentId);
    if (!row) throw intentNotFound();
    return toIntentStatus(row);
  }

  private findOwned(
    scope: NativeOfflineScope,
    intentId: string,
  ): Promise<IntentRow | null> {
    return this.prisma.native_offline_intent_receipts.findFirst({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        owner_user_id: scope.userId,
        intent_id: intentId,
      },
      select: SELECT,
    });
  }

  /** Idempotent replay returns the one existing result; a changed request is refused. */
  private replayOrReject(
    row: IntentRow,
    dto: NativeOfflineJourneysRegisterIntentDto,
  ): NativeOfflineJourneysIntentStatusDto {
    if (
      row.catalogue_operation_id !== dto.catalogue_operation_id ||
      row.request_digest !== dto.request_digest
    ) {
      throw this.identityConflict();
    }
    return toIntentStatus(row);
  }

  private identityConflict(): ConflictException {
    return new ConflictException({
      // The shared IdempotencyInterceptor code (registry alias of
      // ErrorCode.IDEMPOTENCY_KEY_REUSED), so clients see one code.
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent id was already used for a different request',
    });
  }
}
