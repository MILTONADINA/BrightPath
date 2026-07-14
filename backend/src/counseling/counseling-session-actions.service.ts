import { Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AddSessionNoteDto, CompleteSessionDto } from './dto/session-action.dto';
import {
  toDateOnly,
  composeSession,
  assertSessionExists,
} from './counseling.helpers';

/**
 * A recorded session note as the portal consumes it. There is no dedicated
 * notes table in the schema — note content is appended to the session's own
 * `notes` text column — so `id` is a synthesized handle for the returned entry.
 */
export interface SessionNoteResponse {
  id: string;
  session_id: string;
  note_type: string;
  content: string;
  created_at: string;
}

/**
 * Counseling session lifecycle transitions (complete / cancel / follow-up).
 * Split from the query service to keep each file within the surface budget.
 * Every method asserts tenant ownership before mutating.
 */
@Injectable()
export class CounselingSessionActionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async apply(
    tenantId: string,
    id: string,
    data: Prisma.counseling_sessionsUpdateInput,
  ) {
    await assertSessionExists(this.prisma, tenantId, id);
    const row = await this.prisma.counseling_sessions.update({
      where: { id },
      data: { ...data, updated_at: new Date() },
    });
    return composeSession(this.prisma, row);
  }

  async complete(tenantId: string, id: string, dto: CompleteSessionDto) {
    const data: Prisma.counseling_sessionsUpdateInput = { status: 'completed' };
    if (dto.summary !== undefined) data.reason = dto.summary;
    if (dto.recommendations !== undefined)
      data.recommendations = dto.recommendations;
    return this.apply(tenantId, id, data);
  }

  async cancel(tenantId: string, id: string) {
    return this.apply(tenantId, id, { status: 'cancelled' });
  }

  async scheduleFollowUp(tenantId: string, id: string, followUpDate: string) {
    return this.apply(tenantId, id, {
      follow_up_required: true,
      follow_up_date: toDateOnly(followUpDate),
    });
  }

  /**
   * Append a note to a session. The schema has no counseling-notes table, so the
   * content is persisted into the session's `notes` text column (prior notes are
   * preserved) and a synthesized note handle is returned for the client.
   */
  async addNote(
    tenantId: string,
    id: string,
    dto: AddSessionNoteDto,
  ): Promise<SessionNoteResponse> {
    const session = await this.prisma.counseling_sessions.findFirst({
      where: { id, tenant_id: tenantId },
      select: { notes: true },
    });
    if (!session) {
      throw new NotFoundException(`Counseling session ${id} not found`);
    }
    const createdAt = new Date();
    const entry = `[${createdAt.toISOString()}] ${dto.note_type}: ${dto.content}`;
    const combined = session.notes ? `${session.notes}\n${entry}` : entry;
    await this.prisma.counseling_sessions.update({
      where: { id },
      data: { notes: combined, updated_at: createdAt },
    });
    return {
      id: randomUUID(),
      session_id: id,
      note_type: dto.note_type,
      content: dto.content,
      created_at: createdAt.toISOString(),
    };
  }
}
