import { Prisma } from '@prisma/client';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { timetableEntryOrganizationWhere } from './timetable-organization-scope.helper';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function timetableEntriesWhere(
  tenantId: string,
  scope: ActorOrganizationScope,
  filters: {
    timetableId?: string;
    classSectionId?: string;
    teacherId?: string;
    dayOfWeek?: string;
  },
): Prisma.timetable_entriesWhereInput {
  const where: Prisma.timetable_entriesWhereInput = {
    tenant_id: tenantId,
    ...timetableEntryOrganizationWhere(scope),
  };
  if (filters.timetableId && UUID.test(filters.timetableId))
    where.timetable_id = filters.timetableId;
  if (filters.classSectionId && UUID.test(filters.classSectionId))
    where.class_section_id = filters.classSectionId;
  if (filters.teacherId && UUID.test(filters.teacherId))
    where.teacher_id = filters.teacherId;
  if (filters.dayOfWeek) where.day_of_week = filters.dayOfWeek;
  return where;
}
