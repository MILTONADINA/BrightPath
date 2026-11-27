/**
 * Boarding hooks (barrel)
 */

export type {
  Dormitory,
  DormitoryRoom,
  BedAllocation,
  ExeatRequest,
  BoardingStats,
  UniversityHostel,
  MessBill,
} from './types';

export {
  useDormitories,
  useDormitory,
  useCreateDormitory,
  useUpdateDormitory,
  useDormitoryRooms,
  useCreateRoom,
} from './dormitories-rooms';

export {
  useBedAllocations,
  useAllocateBed,
  useEndBedAllocation,
  useExeatRequests,
  useCreateExeatRequest,
  useRejectExeat,
  useRecordExeatReturn,
} from './allocations-exeats';

export { useApproveExeat } from './exeat-approve';
export type { ApproveExeatInput } from './exeat-approve';

export {
  useBoardingStats,
  useUniversityHostels,
  useMessBills,
} from './stats-tertiary';
