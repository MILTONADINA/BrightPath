import { Prisma } from '@prisma/client';
import { TimetableEntriesService } from './timetable-entries.service';
import { MISSING_TIMETABLE_ACTOR } from './timetable-organization-scope.helper';

/** Keeps the historical timetable facade while scoped entry logic stays isolated. */
export class TimetableEntryFacadeHelper {
  constructor(private readonly entriesFacade: TimetableEntriesService) {}

  createEntry(
    data: Prisma.timetable_entriesUncheckedCreateInput,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.createEntry(data, tenantId, actorUserId);
  }

  findEntries(
    tenantId: string,
    filters: Parameters<TimetableEntriesService['findEntries']>[1] = {},
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.findEntries(tenantId, filters, actorUserId);
  }

  findEntryById(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.findEntryById(id, tenantId, actorUserId);
  }

  updateEntry(
    id: string,
    tenantId: string,
    data: Prisma.timetable_entriesUncheckedUpdateInput,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.updateEntry(id, tenantId, data, actorUserId);
  }

  deleteEntry(
    id: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.deleteEntry(id, tenantId, actorUserId);
  }

  bulkCreateEntries(
    entries: Prisma.timetable_entriesUncheckedCreateInput[],
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.bulkCreateEntries(entries, tenantId, actorUserId);
  }

  clearTimetable(
    timetableId: string,
    tenantId: string,
    actorUserId = MISSING_TIMETABLE_ACTOR,
  ) {
    return this.entriesFacade.clearTimetable(
      timetableId,
      tenantId,
      actorUserId,
    );
  }
}
