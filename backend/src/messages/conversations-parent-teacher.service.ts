import { ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface ParentTeacherConversation {
  id: string;
  tenant_id: string;
  parent_id: string;
  teacher_id: string;
  student_id?: string;
  subject_id?: string;
  subject_line?: string;
  status: 'open' | 'closed' | 'archived';
  last_message_at: string;
  created_at: string;
  parent?: { id: string; first_name: string; last_name: string };
  teacher?: { id: string; first_name: string; last_name: string };
  student?: { id: string; first_name: string; last_name: string };
  subject?: { id: string; name: string };
  unread_count?: number;
  last_message?: unknown;
}

/**
 * Parent-teacher conversation reads. The platform does not yet model a
 * dedicated `parent_teacher_conversations` table, so these endpoints resolve
 * the caller's tenant (JWT sub -> profiles.tenant_id) to enforce isolation and
 * return well-formed empty results of the exact shape the portal expects.
 */
@Injectable()
export class ConversationsParentTeacherService {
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

  async listParentTeacher(
    userId: string,
  ): Promise<ParentTeacherConversation[]> {
    await this.resolveTenant(userId);
    return [];
  }

  async unreadCount(userId: string): Promise<{ count: number }> {
    await this.resolveTenant(userId);
    return { count: 0 };
  }
}
