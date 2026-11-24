/**
 * Parent hooks (barrel)
 */

export type {
  ParentChild,
  ChildGrade,
  ChildFee,
  TermItem,
  GradeWithDetails,
  CurrentTerm,
} from './children-academics';
export {
  useParentChildren,
  useChildGrades,
  useChildFees,
  useParentMessages,
  useParentTerms,
  useParentGradesForTerm,
  useChildFeesDetails,
  useCurrentTerm,
} from './children-academics';
export { useMyLearners, LIVE_LEARNERS_QUERY_KEY } from './learners';

export type {
  ParentProfileData,
  NotificationPreferences,
  UpdateProfileData,
  UpdatePreferencesData,
  ConsentRequest,
  LinkedStudent,
  ConsentRecordWithStudent,
} from './profile-consent';
export {
  useParentProfile,
  useNotificationPreferences,
  useUpdateParentProfile,
  useUpdateNotificationPreferences,
  useParentalConsents,
  useUpdateConsentResponse,
  useParentLinkedStudents,
  useConsentRecords,
  useGrantConsent,
} from './profile-consent';

export type {
  StudentClassInfo,
  PrincipalInfo,
  ChildFeeWithType,
  ChildInvoice,
  ChildPayment,
  LinkedChildWithProfile,
  AttendanceRecordForMonth,
  PaymentReceiptInfo,
} from './school-fees';
export {
  useStudentClassInfo,
  usePrincipal,
  useChildInvoices,
  useChildPayments,
  useParentLinkedChildrenActive,
  useChildAttendanceForMonth,
  usePaymentReceipts,
} from './school-fees';
