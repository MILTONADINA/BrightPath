import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface SentNotification {
  id: string;
  tenant_id: string;
  user_id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  action_url?: string;
  metadata?: Record<string, unknown>;
  created_at: string;
}

/**
 * Read side for notifications a user has sent. The `notifications` table tracks
 * a `recipient_id` but has no sender column, so there is no persisted notion of
 * a "sent" notification to query. We still resolve the caller's tenant from the
 * JWT subject (sub -> profiles.tenant_id) to enforce isolation, then return a
 * well-formed empty list of the exact shape the portal expects.
 */
@Injectable()
export class NotificationsSentService {
  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User not found or no tenant assigned');
    }
    return profile.tenant_id;
  }

  async listSent(userId: string): Promise<SentNotification[]> {
    await this.resolveTenant(userId);
    return [];
  }
}
