/**
 * Timetable draft and publish hooks (feature 89). Barrel.
 */
export * from './types';
export {
  TimetableDraftApiError,
  describeTimetableDraftError,
  toTimetableDraftError,
  type TimetableDraftOperation,
} from './errors';
export { chunkDraftSlots, slotInputProblems, type TimetableDraftChunk } from './chunking';
export { intentKeys, hasPendingIntent, resetTimetableIntents } from './intents';
export {
  createTimetableDraft,
  fetchTimetableDraft,
  saveTimetableDraftSlots,
  validateTimetableDraft,
  publishTimetableDraft,
} from './api';
export {
  timetableDraftKeys,
  useTimetableDraft,
  useTimetableDraftOptions,
  useTimetableDraftPeriods,
} from './queries';
export {
  TIMETABLE_PUBLISHED_QUERY_PREFIXES,
  useCreateTimetableDraft,
  usePublishTimetableDraft,
  useSaveTimetableDraftSlots,
  useValidateTimetableDraft,
  type SaveTimetableDraftInput,
} from './mutations';
