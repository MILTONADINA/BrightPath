// The communication module extends the core service; export its typed result.
export { studentPortalServiceExtended as studentPortalService } from './communication';
export type {
  StudentProfileData,
  StudentGrade,
  DetailedGrade,
  StudentInvoice,
  StudentPayment,
  CourseMaterial,
  LibraryTransaction,
  AttendanceStatus,
  AttendanceRecord,
} from './core';
export type { StudentAnnouncement } from './announcement-mapper';
export type { StudentMessage } from './student-message-mapper';
