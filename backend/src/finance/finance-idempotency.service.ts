import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  IdempotencyCheckDto,
  IdempotencyRecordDto,
} from './dto/idempotency.dto';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';

const TTL_MS = 24 * 60 * 60 * 1000; // memoized results live 24h
const RESERVATION_TTL_MS = 5 * 60 * 1000;

/**
 * Backs the portal's client-side idempotency for one-shot money mutations
 * (subscription billing). Keys are namespaced per tenant (derived from the JWT,
 * never the body) so two tenants can reuse the same client-generated key
 * without colliding. Only completed results can expire; an unresolved
 * reservation remains a duplicate barrier until its outcome is reconciled.
 */
@Injectable()
export class FinanceIdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private scopedKey(tenant: string, key: string): string {
    return `finance:${tenant}:${key}`;
  }

  /** Atomically reserve a key before its external money effect may execute. */
  async check(userId: string, dto: IdempotencyCheckDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ConflictException('Tenant context is required');
    const key = this.scopedKey(t, dto.key);
    return withNaturalKeyLock(
      this.prisma,
      'finance-idempotency',
      [t, dto.key],
      async (tx) => {
        const row = await tx.idempotency_keys.findUnique({
          where: { key, tenant_id: t },
        });
        if (row) {
          // 102 is this service's durable unresolved marker. Historical NULL
          // and any unfamiliar status are also retained conservatively: time
          // alone cannot prove whether the external money effect happened.
          if (
            row.status_code !== 200 ||
            row.expires_at.getTime() > Date.now()
          ) {
            return { executed: true, result: row.response ?? undefined };
          }
          await tx.idempotency_keys.deleteMany({
            where: {
              key,
              tenant_id: t,
              status_code: 200,
              expires_at: { lte: new Date() },
            },
          });
        }
        await tx.idempotency_keys.create({
          data: {
            key,
            method: 'POST',
            path: '/finance/idempotency',
            response: Prisma.JsonNull,
            status_code: 102,
            tenant_id: t,
            expires_at: new Date(Date.now() + RESERVATION_TTL_MS),
          },
        });
        return { executed: false };
      },
    );
  }

  /** Finalize an existing reservation after the money effect succeeds. */
  async record(userId: string, dto: IdempotencyRecordDto) {
    const t = await this.tenant(userId);
    if (!t) throw new ConflictException('Tenant context is required');
    const key = this.scopedKey(t, dto.key);
    const response = (dto.result ?? null) as Prisma.InputJsonValue;
    const expires_at = new Date(Date.now() + TTL_MS);
    const updated = await this.prisma.idempotency_keys.updateMany({
      where: {
        key,
        tenant_id: t,
        status_code: 102,
        expires_at: { gt: new Date() },
      },
      data: { response, status_code: 200, expires_at },
    });
    if (updated.count !== 1) {
      throw new ConflictException('No live idempotency reservation exists');
    }
    return { recorded: true };
  }
}
