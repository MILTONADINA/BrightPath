import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RecordUserConsentDto } from './dto/user-consent-history.dto';

export interface UserConsentHistoryRow {
  id: string;
  user_id: string;
  tenant_id: string | null;
  purpose: string;
  version: string;
  accepted: boolean;
  accepted_at: Date;
  ip_address: string | null;
  created_at: Date;
}

@Injectable()
export class UserConsentHistoryService {
  constructor(private readonly prisma: PrismaService) {}

  listOwn(userId: string): Promise<UserConsentHistoryRow[]> {
    // Prisma's backend connection bypasses RLS. `user_id` is therefore the
    // mandatory server-side ownership boundary; it comes only from the JWT.
    return this.prisma.$queryRaw<UserConsentHistoryRow[]>`
      SELECT id, user_id, tenant_id, purpose, version, accepted,
             accepted_at, host(ip_address) AS ip_address, created_at
      FROM public.user_consents
      WHERE user_id = ${userId}::uuid
      ORDER BY accepted_at DESC, created_at DESC, id DESC
    `;
  }

  recordOwn(
    userId: string,
    tenantId: string | null,
    ipAddress: string | null,
    consents: RecordUserConsentDto[],
  ): Promise<UserConsentHistoryRow[]> {
    return this.prisma.$transaction(async (tx) => {
      const inserted: UserConsentHistoryRow[] = [];
      for (const consent of consents) {
        const rows = await tx.$queryRaw<UserConsentHistoryRow[]>(Prisma.sql`
          INSERT INTO public.user_consents (
            user_id, tenant_id, purpose, version, accepted, ip_address
          ) VALUES (
            ${userId}::uuid,
            ${tenantId}::uuid,
            ${consent.purpose},
            ${consent.version},
            ${consent.accepted},
            ${ipAddress}::inet
          )
          RETURNING id, user_id, tenant_id, purpose, version, accepted,
                    accepted_at, host(ip_address) AS ip_address, created_at
        `);
        inserted.push(...rows);
      }
      return inserted;
    });
  }
}
