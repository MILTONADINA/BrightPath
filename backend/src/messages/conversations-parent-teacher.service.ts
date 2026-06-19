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

  /**
   * Teachers a parent can start a conversation with. Resolved from real
   * tenant data (user_roles -> profiles for the 'teacher' role) so the
   * recipient picker is populated even though the conversation itself is not
   * yet persisted (no parent_teacher_conversations table).
   */
  async availableTeachers(
    userId: string,
  ): Promise<Array<{ id: string; first_name: string; last_name: string }>> {
    const tenantId = await this.resolveTenant(userId);
    const roles = await this.prisma.user_roles.findMany({
      where: { tenant_id: tenantId, role: 'teacher' },
      select: { user_id: true },
      take: 1000,
    });
    const teacherIds = [...new Set(roles.map((r) => r.user_id))];
    if (teacherIds.length === 0) return [];
    const profiles = await this.prisma.profiles.findMany({
      where: { id: { in: teacherIds }, tenant_id: tenantId },
      // R115: name only — the recipient picker never displays email, and this
      // @SkipRoles endpoint is reachable by any role (don't leak teacher PII).
      select: { id: true, full_name: true },
      take: teacherIds.length,
    });
    return profiles.map((p) => {
      const [first, ...rest] = (p.full_name ?? '').trim().split(/\s+/);
      return {
        id: p.id,
        first_name: first ?? '',
        last_name: rest.join(' '),
      };
    });
  }

  /**
   * Mark a parent-teacher thread read / close it. The dedicated
   * parent_teacher_conversations table does not exist yet, so these resolve the
   * caller's tenant for isolation and acknowledge — there is no per-thread row
   * to mutate. Kept as honest no-ops (not fabricated data) so the portal's
   * read/close actions resolve instead of 404-ing.
   */
  async markRead(userId: string): Promise<{ success: boolean }> {
    await this.resolveTenant(userId);
    return { success: true };
  }

  async closeConversation(userId: string): Promise<{ success: boolean }> {
    await this.resolveTenant(userId);
    return { success: true };
  }
}
