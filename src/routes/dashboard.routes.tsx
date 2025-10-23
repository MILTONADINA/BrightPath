/**
 * Dashboard and main application routes
 */

import { Route } from "react-router-dom";
import { lazy } from "react";
import { RBACRoute } from "@/components/RBACRoute";

// Lazy load all pages for better code splitting
const Dashboard = lazy(() => import("@/pages/Dashboard"));
const Grades = lazy(() => import("@/pages/Grades"));
const Fees = lazy(() => import("@/pages/Fees"));
const Settings = lazy(() => import("@/pages/Settings"));
const AcademicSetup = lazy(() => import("@/pages/AcademicSetup"));
const Timetable = lazy(() => import("@/pages/Timetable"));

// Role-specific dashboards
const AdminDashboard = lazy(() => import("@/pages/admin/AdminDashboard"));
const PrincipalDashboard = lazy(() => import("@/pages/principal/PrincipalDashboard"));
const TeacherHome = lazy(() => import("@/pages/teacher/TeacherHome"));
const FinanceDashboard = lazy(() => import("@/pages/finance/FinanceDashboard"));
const ParentHome = lazy(() => import("@/pages/parent/ParentHome"));
const StudentHome = lazy(() => import("@/pages/student/StudentHome"));
const ExamDashboard = lazy(() => import("@/pages/exam/ExamDashboard"));
const HODDashboardNew = lazy(() => import("@/pages/hod/HODDashboardNew"));

// Lazy loaded pages
const Students = lazy(() => import("@/pages/students/Students"));
const StaffManagement = lazy(() => import("@/pages/staff/StaffManagement"));
const UserInvitations = lazy(() => import("@/pages/admin/UserInvitations"));
const GradeEntry = lazy(() => import("@/pages/GradeEntry"));
const AssessmentDetail = lazy(() => import("@/pages/grades/AssessmentDetail"));
const StudentGrades = lazy(() => import("@/pages/StudentGrades"));
const StudentFees = lazy(() => import("@/pages/StudentFees"));
const InvoiceDetail = lazy(() => import("@/pages/InvoiceDetail"));
const MarkAttendance = lazy(() => import("@/pages/MarkAttendance"));
const ParentPortal = lazy(() => import("@/pages/ParentPortal"));
const ParentDashboard = lazy(() => import("@/pages/ParentDashboard"));
const TeacherDashboard = lazy(() => import("@/pages/TeacherDashboard"));
const HODDashboard = lazy(() => import("@/pages/HODDashboard"));
const Reports = lazy(() => import("@/pages/Reports"));
const Library = lazy(() => import("@/pages/Library"));
const Calendar = lazy(() => import("@/pages/Calendar"));
const CoursesManagement = lazy(() => import("@/pages/courses/CoursesManagement"));
const AssessmentsManagement = lazy(() => import("@/pages/assessments/AssessmentsManagement"));
const AttendanceManagement = lazy(() => import("@/pages/attendance/AttendanceManagement"));
const FeesManagement = lazy(() => import("@/pages/finance/FeesManagement"));
const InvoicesManagement = lazy(() => import("@/pages/finance/InvoicesManagement"));
const CalendarManagement = lazy(() => import("@/pages/calendar/CalendarManagement"));
const CSVManagement = lazy(() => import("@/pages/CSVManagement"));
const LibraryManagement = lazy(() => import("@/pages/library/LibraryManagement"));
const TransportManagement = lazy(() => import("@/pages/transport/TransportManagement"));
const InventoryManagement = lazy(() => import("@/pages/inventory/InventoryManagement"));
const AdvancedScheduling = lazy(() => import("@/pages/scheduling/AdvancedScheduling"));

export const dashboardRoutes = (
  <>
    {/* Generic fallback dashboard */}
    <Route path="/dashboard" element={<Dashboard />} />
    
    {/* Role-specific dashboards */}
    <Route path="/admin/dashboard" element={<AdminDashboard />} />
    <Route path="/principal/dashboard" element={<PrincipalDashboard />} />
    <Route path="/exam/dashboard" element={<ExamDashboard />} />
    <Route path="/hod/dashboard" element={<HODDashboardNew />} />
    <Route path="/teacher/home" element={<TeacherHome />} />
    <Route path="/finance/dashboard" element={<FinanceDashboard />} />
    <Route path="/parent/home" element={<ParentHome />} />
    <Route path="/student/home" element={<StudentHome />} />
    
    {/* Legacy routes - preserved for backwards compatibility */}
    <Route path="/students" element={<RBACRoute path="/students"><Students /></RBACRoute>} />
    <Route path="/staff" element={<RBACRoute path="/staff"><StaffManagement /></RBACRoute>} />
    <Route path="/admin/invitations" element={<RBACRoute path="/admin/invitations"><UserInvitations /></RBACRoute>} />
    <Route path="/grades" element={<Grades />} />
    <Route path="/grades/assessment/:id" element={<AssessmentDetail />} />
    <Route path="/grades/entry" element={<GradeEntry />} />
    <Route path="/student-grades" element={<StudentGrades />} />
    <Route path="/fees" element={<Fees />} />
    <Route path="/student-fees" element={<StudentFees />} />
    <Route path="/invoice/:id" element={<InvoiceDetail />} />
    <Route path="/attendance" element={<MarkAttendance />} />
    <Route path="/attendance-management" element={<AttendanceManagement />} />
    <Route path="/parent-portal" element={<ParentPortal />} />
    <Route path="/parent-dashboard" element={<ParentDashboard />} />
    <Route path="/teacher-dashboard" element={<TeacherDashboard />} />
    <Route path="/hod-dashboard" element={<HODDashboard />} />
    <Route path="/reports" element={<Reports />} />
    <Route path="/library" element={<Library />} />
    <Route path="/library-management" element={<LibraryManagement />} />
    <Route path="/calendar" element={<Calendar />} />
    <Route path="/calendar-management" element={<CalendarManagement />} />
    <Route path="/settings" element={<Settings />} />
    <Route path="/academic-setup" element={<AcademicSetup />} />
    <Route path="/timetable" element={<Timetable />} />
    <Route path="/courses" element={<CoursesManagement />} />
    <Route path="/assessments" element={<AssessmentsManagement />} />
    <Route path="/fees-management" element={<FeesManagement />} />
    <Route path="/invoices" element={<InvoicesManagement />} />
    <Route path="/csv-management" element={<RBACRoute path="/csv-management"><CSVManagement /></RBACRoute>} />
    <Route path="/transport" element={<TransportManagement />} />
    <Route path="/inventory" element={<InventoryManagement />} />
    <Route path="/scheduling" element={<AdvancedScheduling />} />
  </>
);
