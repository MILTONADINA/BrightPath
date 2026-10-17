/**
 * Staff Management hooks (barrel)
 */

export { staffKeys } from './keys';

export {
  useStaff,
  useAllStaff,
  useStaffPage,
  useStaffMember,
  useStaffStats,
  useCreateStaff,
  useUpdateStaff,
  useDeleteStaff,
} from './staff-core';

export {
  useAssignSubject,
  useRemoveSubjectAssignment,
  useStaffAssignments,
  useAllStaffAssignments,
  useCreateLeaveRequest,
  useApproveLeaveRequest,
  useRejectLeaveRequest,
  useLeaveRequests,
  useStaffLeaveBalance,
} from './assignments-leave';

export { useDepartments, useCreateDepartment, useUpdateDepartment } from './departments';
