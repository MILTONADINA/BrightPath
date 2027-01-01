/** Strings, fields and generated operations of the three two-person LMS records. */
import { API_OPERATIONS } from '@brightpath/shared/api';

export interface Field {
  name: string;
  label: string;
  /** Picked from the server's paged list, or from a fixed list. */
  choices?: 'course' | 'module' | 'learner' | 'material' | 'measurement';
  options?: readonly string[];
  /** Fields cleared and reloaded when this one changes. */
  resets?: readonly string[];
  needs?: string;
  number?: boolean;
  empty?: string;
}

export interface RecordKind {
  key: string;
  title: string;
  list: { method: string; path: string };
  choices?: { method: string; path: string };
  draft: { method: string; path: string };
  publish: { method: string; path: string };
  fields: readonly Field[];
}

export const DISCUSSION_RECORDS: RecordKind = {
  key: 'discussion-policies',
  title: 'Discussion policy',
  list: API_OPERATIONS.LmsDiscussionRecordsController_list,
  draft: API_OPERATIONS.LmsDiscussionRecordsController_draft,
  publish: API_OPERATIONS.LmsDiscussionRecordsController_publish,
  fields: [
    { name: 'appealWindowDays', label: 'Appeal window in days', number: true },
    {
      name: 'quarantineHidesDescendants',
      label: 'Replies under a quarantined post',
      options: ['Hidden', 'Kept visible'],
    },
  ],
};

export const COMPLETION_RECORDS: RecordKind = {
  key: 'completion-records',
  title: 'Module completion records',
  list: API_OPERATIONS.LmsCompletionRecordsController_list,
  choices: API_OPERATIONS.LmsCompletionRecordsController_options,
  draft: API_OPERATIONS.LmsCompletionRecordsController_draft,
  publish: API_OPERATIONS.LmsCompletionRecordsController_publish,
  fields: [
    {
      name: 'courseId',
      label: 'Course',
      choices: 'course',
      resets: ['moduleId', 'learnerId'],
      empty: 'Courses offered at this school appear here.',
    },
    {
      name: 'moduleId',
      label: 'Module',
      choices: 'module',
      needs: 'courseId',
      empty: 'Units added to the course appear here.',
    },
    {
      name: 'learnerId',
      label: 'Learner',
      choices: 'learner',
      needs: 'courseId',
      empty: 'Enrolled learners with a sign-in appear here.',
    },
  ],
};

export const MEDIA_RECORDS: RecordKind = {
  key: 'media-representations',
  title: 'Lesson media versions',
  list: API_OPERATIONS.LmsMediaRecordsController_list,
  choices: API_OPERATIONS.LmsMediaRecordsController_options,
  draft: API_OPERATIONS.LmsMediaRecordsController_draft,
  publish: API_OPERATIONS.LmsMediaRecordsController_publish,
  fields: [
    {
      name: 'materialId',
      label: 'Lesson material',
      choices: 'material',
      empty: 'Course materials added to this school appear here.',
    },
    {
      name: 'measurementId',
      label: 'Device measurement',
      choices: 'measurement',
      empty: 'A passed measurement recorded under Measurement evidence appears here.',
    },
    { name: 'codec', label: 'Codec', options: ['aac', 'mp3', 'opus', 'avif', 'jpeg', 'webp'] },
    { name: 'container', label: 'Container', options: ['m4a', 'mp3', 'ogg', 'webm', 'image'] },
    {
      name: 'alternativeMaterialId',
      label: 'Text alternative',
      choices: 'material',
      empty: 'Course materials added to this school appear here.',
    },
  ],
};
