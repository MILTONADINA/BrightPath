import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  IdempotencyCheckDto,
  IdempotencyRecordDto,
} from './dto/idempotency.dto';

const TTL_MS = 24 * 60 * 60 * 1000; // memoized results live 24h

/**
 * Backs the portal's client-side idempotency for one-shot money mutations
 * (subscription billing). Keys are namespaced per tenant (derived from the JWT,
 * never the body) so two tenants can reuse the same client-generated key
 * without colliding. Expired rows are treated as absent (fail-open re-execute).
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

  /** Has this key already executed (and not expired)? Returns the memoized result. */
  async check(userId: string, dto: IdempotencyCheckDto) {
    const t = await this.tenant(userId);
    if (!t) return { executed: false };
    const row = await this.prisma.idempotency_keys.findUnique({
      where: { key: this.scopedKey(t, dto.key) },
    });
    if (!row || row.expires_at.getTime() <= Date.now()) {
      return { executed: false };
    }
    return { executed: true, result: row.response ?? undefined };
  }

  /** Memoize a successful execution's result under the key. Upsert is idempotent. */
  async record(userId: string, dto: IdempotencyRecordDto) {
    const t = await this.tenant(userId);
    if (!t) return { recorded: false };
    const key = this.scopedKey(t, dto.key);
    const response = (dto.result ?? null) as Prisma.InputJsonValue;
    const expires_at = new Date(Date.now() + TTL_MS);
    await this.prisma.idempotency_keys.upsert({
      where: { key },
      create: {
        key,
        method: 'POST',
        path: '/finance/idempotency',
        response,
        status_code: 200,
        tenant_id: t,
        expires_at,
      },
      update: { response, status_code: 200, expires_at },
    });
    return { recorded: true };
  }
}
