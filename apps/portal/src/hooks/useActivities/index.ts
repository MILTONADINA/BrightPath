/**
 * Extra-Curricular Activities Hooks (barrel)
 */

export type {
    Activity,
    Participant,
    CreateActivityInput,
    UpdateActivityInput,
    SessionData,
    ApiError,
    ActivitiesStats,
    ActivityPage,
    ParticipantPage,
    NumberedPageMeta,
    ActivityListFilters,
    ParticipationListFilters,
} from './types';

export {
    useActivities,
    useActivity,
    useActivityParticipation,
    useCompleteActivityParticipation,
} from './queries';

export { useCreateActivity, useUpdateActivity, useDeleteActivity } from './mutations';

export {
    useEnrollStudent,
    useUnenrollStudent,
    useActivitySessions,
    useCreateSession,
    useEnrollInActivity,
    useUnenrollFromActivity,
} from './participation-sessions';

export {
    useHouses,
    useHousePointsLeaderboard,
    useAwardHousePoints,
    useActivitiesStats,
} from './houses-stats';
