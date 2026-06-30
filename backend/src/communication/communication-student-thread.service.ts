import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { validateParentChildAccess } from '../common/guards/parent-child.guard';

/** Wire shape consumed by the portal parent Communication Center. */
export interface StudentCommunicationMessage {
  id: string;
  type: 'email';
  content: string;
  timestamp: string;
  status: 'sent' | 'delivered' | 'read';
  sender: string;
}

type ThreadRow = {
  id: string;
  body: string;
  sent_at: Date;
  sender_id: string;
  users: { first_name: string | null; last_name: string | null } | null;
  message_recipients: { read_at: Date | null }[];
};

/**
 * Read-side of the parent↔school communication channel for a single child.
 *
 * The parent→school write path (CommunicationExtendedMessagesService) persists
 * a `messages` row whose subject is `Parent message re: <first> <last>`, with
 * the school's admins/principals as recipients; their replies hang off it via
 * `parent_message_id`. This service returns that thread, scoped to the caller's
 * tenant AND to messages the caller actually participates in (sender or live
 * recipient), only after verifying the caller is linked to the student.
 */
@Injectable()
export class CommunicationStudentThreadService {
  constructor(private readonly prisma: PrismaService) {}

  async studentThread(
    tenantId: string,
    userId: string,
    studentId: string,
    parentRoles: string[] = ['parent'],
  ): Promise<StudentCommunicationMessage[]> {
    const student = await this.prisma.students.findFirst({
      where: { id: studentId, tenant_id: tenantId, deleted_at: null },
      select: { first_name: true, last_name: true },
    });
    if (!student) {
      throw new NotFoundException('Student not found in your school');
    }

    // IDOR guard: parents may only read their OWN child's thread (staff and
    // student-self short-circuit inside the helper); throws Forbidden otherwise.
    await validateParentChildAccess(
      this.prisma,
      userId,
      studentId,
      parentRoles,
      tenantId,
    );

    const subject =
      `Parent message re: ${student.first_name} ${student.last_name}`.slice(
        0,
        500,
      );

    const participantOr = [
      { sender_id: userId },
      {
        message_recipients: {
          some: { recipient_id: userId, deleted_at: null },
        },
      },
    ];

    const roots = await this.prisma.messages.findMany({
      where: { tenant_id: tenantId, subject, OR: participantOr },
      select: { id: true },
      take: 200,
    });
    const rootIds = roots.map((r) => r.id);
    if (rootIds.length === 0) return [];

    const rows = await this.prisma.messages.findMany({
      where: {
        tenant_id: tenantId,
        OR: [{ id: { in: rootIds } }, { parent_message_id: { in: rootIds } }],
      },
      select: {
        id: true,
        body: true,
        sent_at: true,
        sender_id: true,
        users: { select: { first_name: true, last_name: true } },
        message_recipients: {
          where: { recipient_id: userId, deleted_at: null },
          select: { read_at: true },
        },
      },
      orderBy: { sent_at: 'asc' },
      take: 200,
    });

    return rows.map((row) => this.toMessage(row, userId));
  }

  private toMessage(
    row: ThreadRow,
    userId: string,
  ): StudentCommunicationMessage {
    const name =
      `${row.users?.first_name ?? ''} ${row.users?.last_name ?? ''}`.trim();
    let status: StudentCommunicationMessage['status'];
    if (row.sender_id === userId) {
      status = 'sent';
    } else {
      status = row.message_recipients.some((r) => r.read_at)
        ? 'read'
        : 'delivered';
    }
    return {
      id: row.id,
      type: 'email',
      content: row.body,
      timestamp: row.sent_at.toISOString(),
      status,
      sender: name || 'School',
    };
  }
}
