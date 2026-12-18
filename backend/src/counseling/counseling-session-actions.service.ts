import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  AddSessionNoteDto,
  CompleteSessionDto,
} from './dto/session-action.dto';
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
 * Non-terminal statuses a session may legally transition OUT of. A session that
 * has already been completed or cancelled is terminal and must not flip to the
 * other terminal state (or back), so complete()/cancel() only fire from here.
 */
const NON_TERMINAL_STATUSES = ['scheduled', 'in_progress'] as const;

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
    allowedPriorStatuses?: readonly string[],
  ) {
    const patch = { ...data, updated_at: new Date() };
    // Compare-and-set: a guarded transition only writes when the row is still in
    // an allowed prior status. count===0 means it already reached a terminal
    // state — reject rather than silently flip completed<->cancelled.
    if (allowedPriorStatuses) {
      return this.prisma.$transaction(async (tx) => {
        const { count } = await tx.counseling_sessions.updateMany({
          where: {
            id,
            tenant_id: tenantId,
            status: { in: [...allowedPriorStatuses] },
          },
          data: patch,
        });
        const current = await tx.counseling_sessions.findFirst({
          where: { id, tenant_id: tenantId },
        });
        if (!current) {
          throw new NotFoundException(`Counseling session ${id} not found`);
        }
        const intendedStatus =
          typeof data.status === 'string' ? data.status : undefined;
        // A retry of the same terminal intent is unambiguous and idempotent: the
        // committed state is the requested result, so return it instead of 409.
        if (count === 0 && current.status !== intendedStatus) {
          throw new ConflictException(`Session is already ${current.status}`);
        }
        // Enrichment stays inside the transaction. If it fails, a newly applied
        // CAS rolls back instead of returning an error after a committed success.
        return composeSession(tx as unknown as PrismaService, current);
      });
    }
    await assertSessionExists(this.prisma, tenantId, id);
    const row = await this.prisma.counseling_sessions.update({
      where: { id, tenant_id: tenantId },
      data: patch,
    });
    return composeSession(this.prisma, row);
  }

  async complete(tenantId: string, id: string, dto: CompleteSessionDto) {
    const data: Prisma.counseling_sessionsUpdateInput = { status: 'completed' };
    if (dto.summary !== undefined) data.reason = dto.summary;
    if (dto.recommendations !== undefined)
      data.recommendations = dto.recommendations;
    return this.apply(tenantId, id, data, NON_TERMINAL_STATUSES);
  }

  async cancel(tenantId: string, id: string) {
    return this.apply(
      tenantId,
      id,
      { status: 'cancelled' },
      NON_TERMINAL_STATUSES,
    );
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
    const createdAt = new Date();
    const entry = `[${createdAt.toISOString()}] ${dto.note_type}: ${dto.content}`;
    // Atomic server-side append: `notes || chr(10) || entry` is computed inside
    // one UPDATE so two concurrent addNote() calls (or an offline-queue replay)
    // cannot lost-update each other — Postgres row-locks the row, so the second
    // writer sees the first's appended text. A JS read-modify-write would read
    // the same base `notes`, each append its own line, and silently clobber a
    // confidential counseling note. The tenant-scoped WHERE + affected-count
    // also folds in the not-found (0 rows ⇒ wrong tenant or no such session).
    const affected = await this.prisma.$executeRaw(Prisma.sql`
      UPDATE public.counseling_sessions
         SET notes = CASE
               WHEN notes IS NULL OR notes = '' THEN ${entry}
               ELSE notes || chr(10) || ${entry}
             END,
             updated_at = ${createdAt}
       WHERE id = ${id}::uuid
         AND tenant_id = ${tenantId}::uuid
    `);
    if (affected === 0) {
      throw new NotFoundException(`Counseling session ${id} not found`);
    }
    return {
      id: randomUUID(),
      session_id: id,
      note_type: dto.note_type,
      content: dto.content,
      created_at: createdAt.toISOString(),
    };
  }
}
