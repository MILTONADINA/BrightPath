import React, { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { getConfig } from "@/lib/config";
import Index from "./pages/Index";
import Auth from "./pages/Auth";

// Import frequently used pages directly for instant loading
import Dashboard from "./pages/Dashboard";
import Students from "./pages/Students";
import Grades from "./pages/Grades";
import Fees from "./pages/Fees";
import Attendance from "./pages/Attendance";
import Staff from "./pages/Staff";
import Settings from "./pages/Settings";
import AcademicSetup from "./pages/AcademicSetup";
import Timetable from "./pages/Timetable";

// Lazy load less frequently accessed pages
const GradeEntry = lazy(() => import("./pages/GradeEntry"));
const InvoiceDetail = lazy(() => import("./pages/InvoiceDetail"));
const MarkAttendance = lazy(() => import("./pages/MarkAttendance"));
const Communication = lazy(() => import("./pages/Communication"));
const Analytics = lazy(() => import("./pages/Analytics"));
const ParentPortal = lazy(() => import("./pages/ParentPortal"));
const ParentDashboard = lazy(() => import("./pages/ParentDashboard"));
const TenantManagement = lazy(() => import("./pages/TenantManagement"));
const VendorDashboard = lazy(() => import("./pages/VendorDashboard"));
const OwnerConsole = lazy(() => import("./pages/OwnerConsole"));
const StudentGrades = lazy(() => import("./pages/StudentGrades"));
const StudentFees = lazy(() => import("./pages/StudentFees"));
const Reports = lazy(() => import("./pages/Reports"));
const Library = lazy(() => import("./pages/Library"));
const Integrations = lazy(() => import("./pages/Integrations"));
const TeacherDashboard = lazy(() => import("./pages/TeacherDashboard"));
const HODDashboard = lazy(() => import("./pages/HODDashboard"));
const Calendar = lazy(() => import("./pages/Calendar"));
const NotFound = lazy(() => import("./pages/NotFound"));

const config = getConfig();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: config.api.query.staleTime,
      gcTime: config.api.query.gcTime,
      refetchOnWindowFocus: config.api.query.refetchOnWindowFocus,
      refetchOnMount: config.api.query.refetchOnMount,
      retry: config.api.query.retry,
    },
  },
});

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ErrorBoundary>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
          <AuthProvider>
            <Suspense fallback={<LoadingSpinner size="lg" text="Loading..." className="min-h-screen" />}>
              <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Dashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/students"
              element={
                <ProtectedRoute>
                  <Students />
                </ProtectedRoute>
              }
            />
            <Route
              path="/grades"
              element={
                <ProtectedRoute>
                  <Grades />
                </ProtectedRoute>
              }
            />
            <Route
              path="/grades/enter/:assessmentId"
              element={
                <ProtectedRoute>
                  <GradeEntry />
                </ProtectedRoute>
              }
            />
            <Route
              path="/fees"
              element={
                <ProtectedRoute>
                  <Fees />
                </ProtectedRoute>
              }
            />
            <Route
              path="/fees/invoice/:invoiceId"
              element={
                <ProtectedRoute>
                  <InvoiceDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance"
              element={
                <ProtectedRoute>
                  <Attendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance/mark/:classId"
              element={
                <ProtectedRoute>
                  <MarkAttendance />
                </ProtectedRoute>
              }
            />
            <Route
              path="/timetable"
              element={
                <ProtectedRoute>
                  <Timetable />
                </ProtectedRoute>
              }
            />
            <Route
              path="/staff"
              element={
                <ProtectedRoute>
                  <Staff />
                </ProtectedRoute>
              }
            />
            <Route
              path="/communication"
              element={
                <ProtectedRoute>
                  <Communication />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/parent-dashboard"
              element={
                <ProtectedRoute>
                  <ParentDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/parent-portal"
              element={
                <ProtectedRoute>
                  <ParentPortal />
                </ProtectedRoute>
              }
            />
            <Route
              path="/tenants"
              element={
                <ProtectedRoute>
                  <TenantManagement />
                </ProtectedRoute>
              }
            />
            <Route
              path="/vendor"
              element={
                <ProtectedRoute>
                  <VendorDashboard />
                </ProtectedRoute>
              }
            />
          <Route
            path="/owner"
            element={
              <ProtectedRoute requiredRole="owner">
                <OwnerConsole />
              </ProtectedRoute>
            }
          />
            <Route
              path="/settings"
              element={
                <ProtectedRoute>
                  <Settings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/academic-setup"
              element={
                <ProtectedRoute>
                  <AcademicSetup />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute>
                  <Reports />
                </ProtectedRoute>
              }
            />
            <Route
              path="/library"
              element={
                <ProtectedRoute>
                  <Library />
                </ProtectedRoute>
              }
            />
            <Route
              path="/integrations"
              element={
                <ProtectedRoute>
                  <Integrations />
                </ProtectedRoute>
              }
            />
            <Route
              path="/teacher-dashboard"
              element={
                <ProtectedRoute>
                  <TeacherDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/hod-dashboard"
              element={
                <ProtectedRoute>
                  <HODDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/calendar"
              element={
                <ProtectedRoute>
                  <Calendar />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/grades"
              element={
                <ProtectedRoute>
                  <StudentGrades />
                </ProtectedRoute>
              }
            />
            <Route
              path="/student/fees"
              element={
                <ProtectedRoute>
                  <StudentFees />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ErrorBoundary>
  </QueryClientProvider>
);

export default App;
