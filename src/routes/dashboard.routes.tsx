/**
 * Dashboard and main application routes
 */

import { Route } from "react-router-dom";
import { RBACRoute } from "@/components/RBACRoute";
import { FeatureGate } from "@/components/ui/FeatureGate";
import { lazyWithRetry } from "@/utils/lazyWithRetry";

// Lazy load all pages with retry logic for better reliability
const Dashboard = lazyWithRetry(() => import("@/pages/Dashboard"), "Dashboard");
const Grades = lazyWithRetry(() => import("@/pages/Grades"), "Grades");
const Fees = lazyWithRetry(() => import("@/pages/Fees"), "Fees");
const Settings = lazyWithRetry(() => import("@/pages/Settings"), "Settings");
const AcademicSetup = lazyWithRetry(() => import("@/pages/AcademicSetup"), "AcademicSetup");
const Timetable = lazyWithRetry(() => import("@/pages/Timetable"), "Timetable");

// Role-specific dashboards
const AdminDashboard = lazyWithRetry(() => import("@/pages/admin/AdminDashboard"), "AdminDashboard");
const PrincipalDashboard = lazyWithRetry(() => import("@/pages/principal/PrincipalDashboard"), "PrincipalDashboard");
const TeacherHome = lazyWithRetry(() => import("@/pages/teacher/TeacherHome"), "TeacherHome");
const FinanceDashboard = lazyWithRetry(() => import("@/pages/finance/FinanceDashboard"), "FinanceDashboard");
const ParentHome = lazyWithRetry(() => import("@/pages/parent/ParentHome"), "ParentHome");
const StudentHome = lazyWithRetry(() => import("@/pages/student/StudentHome"), "StudentHome");
const ExamDashboard = lazyWithRetry(() => import("@/pages/exam/ExamDashboard"), "ExamDashboard");
const HODDashboardNew = lazyWithRetry(() => import("@/pages/hod/HODDashboardNew"), "HODDashboardNew");

// Lazy loaded pages
const Students = lazyWithRetry(() => import("@/pages/students/Students"), "Students");
const StaffManagement = lazyWithRetry(() => import("@/pages/staff/StaffManagement"), "StaffManagement");
const UserInvitations = lazyWithRetry(() => import("@/pages/admin/UserInvitations"), "UserInvitations");
const GradeEntry = lazyWithRetry(() => import("@/pages/GradeEntry"), "GradeEntry");
const AssessmentDetail = lazyWithRetry(() => import("@/pages/grades/AssessmentDetail"), "AssessmentDetail");
const StudentGrades = lazyWithRetry(() => import("@/pages/StudentGrades"), "StudentGrades");
const StudentFees = lazyWithRetry(() => import("@/pages/StudentFees"), "StudentFees");
const InvoiceDetail = lazyWithRetry(() => import("@/pages/InvoiceDetail"), "InvoiceDetail");
const MarkAttendance = lazyWithRetry(() => import("@/pages/MarkAttendance"), "MarkAttendance");
const ParentPortal = lazyWithRetry(() => import("@/pages/ParentPortal"), "ParentPortal");
const ParentDashboard = lazyWithRetry(() => import("@/pages/ParentDashboard"), "ParentDashboard");
const TeacherDashboard = lazyWithRetry(() => import("@/pages/TeacherDashboard"), "TeacherDashboard");
const HODDashboard = lazyWithRetry(() => import("@/pages/HODDashboard"), "HODDashboard");
const Reports = lazyWithRetry(() => import("@/pages/Reports"), "Reports");
const Library = lazyWithRetry(() => import("@/pages/Library"), "Library");
const Calendar = lazyWithRetry(() => import("@/pages/Calendar"), "Calendar");
const CoursesManagement = lazyWithRetry(() => import("@/pages/courses/CoursesManagement"), "CoursesManagement");
const AssessmentsManagement = lazyWithRetry(() => import("@/pages/assessments/AssessmentsManagement"), "AssessmentsManagement");
const AttendanceManagement = lazyWithRetry(() => import("@/pages/attendance/AttendanceManagement"), "AttendanceManagement");
const FeesManagement = lazyWithRetry(() => import("@/pages/finance/FeesManagement"), "FeesManagement");
const InvoicesManagement = lazyWithRetry(() => import("@/pages/finance/InvoicesManagement"), "InvoicesManagement");
const CalendarManagement = lazyWithRetry(() => import("@/pages/calendar/CalendarManagement"), "CalendarManagement");
const CSVManagement = lazyWithRetry(() => import("@/pages/CSVManagement"), "CSVManagement");
const LibraryManagement = lazyWithRetry(() => import("@/pages/library/LibraryManagement"), "LibraryManagement");
const TransportManagement = lazyWithRetry(() => import("@/pages/transport/TransportManagement"), "TransportManagement");
const InventoryManagement = lazyWithRetry(() => import("@/pages/inventory/InventoryManagement"), "InventoryManagement");
const AdvancedScheduling = lazyWithRetry(() => import("@/pages/scheduling/AdvancedScheduling"), "AdvancedScheduling");

export const dashboardRoutes = (
  <>
    {/* Generic fallback dashboard */}
    <Route path="/dashboard" element={<Dashboard />} />

    {/* Role-specific dashboards */}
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
    <Route path="/grades" element={<Grades />} />
    <Route path="/grades/assessment/:id" element={<AssessmentDetail />} />
    <Route path="/grades/entry" element={<GradeEntry />} />
    <Route path="/grades/entry/:assessmentId" element={<GradeEntry />} />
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
    <Route path="/library-management" element={<FeatureGate featureKey="library"><LibraryManagement /></FeatureGate>} />
    <Route path="/calendar" element={<Calendar />} />
    <Route path="/calendar-management" element={<FeatureGate featureKey="calendar_management"><CalendarManagement /></FeatureGate>} />
    <Route path="/academic-setup" element={<AcademicSetup />} />
    <Route path="/timetable" element={<Timetable />} />
    <Route path="/courses" element={<CoursesManagement />} />
    <Route path="/assessments" element={<AssessmentsManagement />} />
    <Route path="/fees-management" element={<FeesManagement />} />
    <Route path="/invoices" element={<InvoicesManagement />} />
    <Route path="/csv-management" element={<RBACRoute path="/csv-management"><CSVManagement /></RBACRoute>} />
    <Route path="/transport" element={<FeatureGate featureKey="transport"><TransportManagement /></FeatureGate>} />
    <Route path="/inventory" element={<FeatureGate featureKey="inventory"><InventoryManagement /></FeatureGate>} />
    <Route path="/scheduling" element={<FeatureGate featureKey="advanced_scheduling"><AdvancedScheduling /></FeatureGate>} />
  </>
);
