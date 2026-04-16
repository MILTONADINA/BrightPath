/**
 * Extra-Curricular hooks (barrel)
 */

export type {
  Activity,
  ActivityParticipation,
  ActivitySession,
  House,
  HousePoints,
  ActivitiesStats,
} from './types';

export {
  useActivities,
  useActivity,
  useCreateActivity,
  useUpdateActivity,
  useActivityParticipation,
  useEnrollInActivity,
  useUnenrollFromActivity,
} from './activities';

export {
  useActivitySessions,
  useCreateActivitySession,
  useCancelSession,
  useRecordSessionAttendance,
} from './sessions';

export {
  useHouses,
  useCreateHouse,
  useUpdateHouse,
  useAssignStudentToHouse,
  useHousePointsLeaderboard,
  useHousePointsHistory,
  useAwardHousePoints,
  useDeductHousePoints,
  useStudentActivities,
  useActivitiesStats,
} from './houses';
