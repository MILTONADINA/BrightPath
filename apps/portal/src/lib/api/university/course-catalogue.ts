/**
 * Feature 88 FR-025: the university course catalogue routes. The server decides
 * the school from the caller's own grant; no school id is sent.
 */
import { isAxiosError } from 'axios';
import { backendApi } from '../backendApi';

const BASE = '/university/course-catalogue';
const PAGE = 100;

export interface CourseFields {
  code: string;
  name: string;
  description?: string;
  credits: number;
  lecture_hours: number;
  lab_hours: number;
  tutorial_hours: number;
}

export type CourseView = Omit<CourseFields, 'description'> & {
  id: string;
  department_id: string;
  description: string | null;
  state: 'published' | 'retired';
  version: number;
};

export type DraftView = Omit<CourseFields, 'description'> & {
  id: string;
  course_id: string;
  department_id: string;
  description: string | null;
  version: number;
  revision: number;
  written_by_me: boolean;
  can_discard: boolean;
};

export interface Department { id: string; code: string; name: string }

export interface Page<T> { items: T[]; next_cursor: string | null }

export interface CoursePage extends Page<CourseView> {
  counts: { published: number; drafts: number; retired: number };
}

async function read<T extends Page<unknown>>(path: string, cursor: string | null): Promise<T> {
  const { data } = await backendApi.get<T>(`${BASE}/${path}`, {
    params: { limit: PAGE, ...(cursor ? { cursor } : {}) },
  });
  // A body that is not a page is a failed read, never an empty list.
  if (!Array.isArray(data?.items)) throw new Error('Malformed course catalogue page');
  return data;
}

export async function listCourses(cursor: string | null): Promise<CoursePage> {
  const data = await read<CoursePage>('courses', cursor);
  if (typeof data.counts?.published !== 'number') throw new Error('Malformed course figures');
  return data;
}

export const listDrafts = (cursor: string | null) => read<Page<DraftView>>('drafts', cursor);
export const listDepartments = (cursor: string | null) => read<Page<Department>>('departments', cursor);

export async function createDraft(
  body: CourseFields & { intent_id: string; course_id?: string; department_id?: string },
): Promise<void> {
  await backendApi.post(`${BASE}/drafts`, body);
}

export async function editDraft(
  draftId: string,
  body: CourseFields & { expected_revision: number },
): Promise<void> {
  await backendApi.put(`${BASE}/drafts/${encodeURIComponent(draftId)}`, body);
}

export async function publishDraft(draftId: string, expectedRevision: number): Promise<void> {
  await backendApi.post(`${BASE}/drafts/${encodeURIComponent(draftId)}/publish`, {
    expected_revision: expectedRevision,
  });
}

export async function discardDraft(draftId: string): Promise<void> {
  await backendApi.post(`${BASE}/drafts/${encodeURIComponent(draftId)}/discard`, {});
}

export async function retireCourse(courseId: string): Promise<void> {
  await backendApi.post(`${BASE}/courses/${encodeURIComponent(courseId)}/retire`, {});
}

/** Read the canonical `{ error: { code, message } }` envelope. */
export function courseCatalogueError(error: unknown): { code: string | null; message: string | null } {
  const envelope = isAxiosError(error)
    ? (error.response?.data as { error?: { code?: unknown; message?: unknown } } | undefined)?.error
    : undefined;
  return {
    code: typeof envelope?.code === 'string' ? envelope.code : null,
    message: typeof envelope?.message === 'string' ? envelope.message : null,
  };
}
