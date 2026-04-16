export { studentPortalService } from './core';
export type {
  StudentProfileData,
  StudentGrade,
  DetailedGrade,
  StudentInvoice,
  CourseMaterial,
  LibraryTransaction,
  AttendanceStatus,
  AttendanceRecord,
} from './core';

// Import communication module for side-effects (extends studentPortalService)
import './communication';
