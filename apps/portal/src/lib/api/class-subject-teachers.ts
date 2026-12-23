/**
 * Feature 31 FR-047: the four reads behind choosing a class subject teacher.
 * Same-origin BFF through backendApi; no school id is sent. The write is
 * `assignTeacherToSubject` (lib/api/timetable).
 */
import { unwrapEnvelope } from '@/lib/api/academic-versions';
import { backendApi } from '@/lib/backend-api';

export interface AssignableSection {
  classId: string;
  sectionName: string;
  className: string | null;
}

export interface AssignableSubject {
  subjectId: string;
  name: string;
  code: string;
}

export interface AssignableTeacher {
  userId: string;
  displayName: string;
}

export interface ClassSubjectTeacher extends AssignableSection, AssignableTeacher {
  id: string;
  subjectId: string;
  subjectName: string;
}

const BASE = '/timetables/assign-teacher/options';
/** One school's lists are short; more pages than this is a fault. */
const PAGE_CEILING = 50;

interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

async function readPage<T>(list: string, params: Record<string, string>): Promise<Page<T>> {
  const response = await backendApi.get(`${BASE}/${list}`, { params });
  const body = unwrapEnvelope<Page<T>>(response.data);
  if (!Array.isArray(body?.items)) throw new Error(`Unreadable list: ${list}`);
  return body;
}

/** Every row of one list, following next_cursor. */
async function every<T>(list: string, params: Record<string, string> = {}): Promise<T[]> {
  const items: T[] = [];
  let after: string | null = null;
  for (let page = 0; page < PAGE_CEILING; page += 1) {
    const body: Page<T> = await readPage<T>(list, { ...params, ...(after ? { after } : {}) });
    items.push(...body.items);
    if (!body.next_cursor) return items;
    after = body.next_cursor;
  }
  throw new Error(`The list ${list} did not end`);
}

export const fetchAssignableSections = () => every<AssignableSection>('class-sections');
export const fetchAssignableSubjects = () => every<AssignableSubject>('subjects');
export const fetchAssignableTeachers = (classSectionId: string) =>
  every<AssignableTeacher>('teachers', { class_section_id: classSectionId });
export const fetchClassSubjectTeachers = () => every<ClassSubjectTeacher>('assignments');
