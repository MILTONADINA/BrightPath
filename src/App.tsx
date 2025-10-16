import React, { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { RBACRoute } from "@/components/RBACRoute";
import { LoadingSpinner } from "@/components/shared/LoadingSpinner";
import { ErrorBoundary } from "@/components/shared/ErrorBoundary";
import { useSecurityHeaders } from "@/hooks/useSecurityHeaders";
import { getConfig } from "@/lib/config";
import { ThemeProvider } from "@/components/theme-provider";
import { InstallPrompt } from "@/components/pwa/InstallPrompt";
import { UpdateNotification } from "@/components/pwa/UpdateNotification";
import { CommandMenu } from "@/components/navigation/CommandMenu";
import { OnboardingGuard } from "@/components/auth/OnboardingGuard";
import "@/i18n/config";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import AcceptInvitation from "./pages/AcceptInvitation";
import OwnerOnboarding from "./pages/OwnerOnboarding";
import EndUserOnboarding from "./pages/EndUserOnboarding";
import SchoolAdminSignup from "./pages/SchoolAdminSignup";

// Import frequently used pages directly for instant loading
import Dashboard from "./pages/Dashboard";
import Grades from "./pages/Grades";
import Fees from "./pages/Fees";
import Settings from "./pages/Settings";
import AcademicSetup from "./pages/AcademicSetup";
import Timetable from "./pages/Timetable";

// Lazy load less frequently accessed pages
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const GradeEntry = lazy(() => import("./pages/GradeEntry"));
const InvoiceDetail = lazy(() => import("./pages/InvoiceDetail"));
const MarkAttendance = lazy(() => import("./pages/MarkAttendance"));
const Communication = lazy(() => import("./pages/Communication"));
const Analytics = lazy(() => import("./pages/Analytics"));
const ParentPortal = lazy(() => import("./pages/ParentPortal"));
const ParentDashboard = lazy(() => import("./pages/ParentDashboard"));
const TenantManagement = lazy(() => import("./pages/TenantManagement"));
const PlatformAdminDashboard = lazy(() => import("./pages/PlatformAdminDashboard"));
const SchoolAdminConsole = lazy(() => import("./pages/OwnerConsole"));
const StudentGrades = lazy(() => import("./pages/StudentGrades"));
const StudentFees = lazy(() => import("./pages/StudentFees"));
const Reports = lazy(() => import("./pages/Reports"));
const Library = lazy(() => import("./pages/Library"));
const Integrations = lazy(() => import("./pages/Integrations"));
const TeacherDashboard = lazy(() => import("./pages/TeacherDashboard"));
const HODDashboard = lazy(() => import("./pages/HODDashboard"));
const Calendar = lazy(() => import("./pages/Calendar"));
const VendorSubscriptionManagement = lazy(() => import("./pages/VendorSubscriptionManagement"));
const InstitutionManagement = lazy(() => import("./pages/InstitutionManagement"));
const EmailWhitelistManagement = lazy(() => import("./pages/EmailWhitelistManagement"));
const NotFound = lazy(() => import("./pages/NotFound"));
const OnboardingWelcome = lazy(() => import("./pages/onboarding/Welcome"));
const StandaloneSchool = lazy(() => import("./pages/onboarding/StandaloneSchool"));
const GroupOrganization = lazy(() => import("./pages/onboarding/GroupOrganization"));
const GroupSchools = lazy(() => import("./pages/onboarding/GroupSchools"));
const OwnerDashboard = lazy(() => import("./pages/OwnerDashboard"));
const OwnerPolicies = lazy(() => import("./pages/OwnerPolicies"));
const MFASettings = lazy(() => import("./pages/MFASettings"));
const PaymentPlans = lazy(() => import("./pages/PaymentPlans"));
const HouseholdsPage = lazy(() => import("./pages/HouseholdsPage"));
const OfflinePacksPage = lazy(() => import("./pages/OfflinePacksPage"));
const MessagingPreferences = lazy(() => import("./pages/MessagingPreferences"));
const LocaleSettings = lazy(() => import("./pages/LocaleSettings"));
const AccessibilitySettings = lazy(() => import("./pages/AccessibilitySettings"));
const AdvancedAnalytics = lazy(() => import("./pages/AdvancedAnalytics"));
const ResourceLibrary = lazy(() => import("./pages/ResourceLibrary"));
const CommunicationHub = lazy(() => import("./pages/CommunicationHub"));
const BroadcastCenter = lazy(() => import("./pages/BroadcastCenter"));
const SecurityDashboard = lazy(() => import("./pages/SecurityDashboard"));
const IntegrationsManagement = lazy(() => import("./pages/IntegrationsManagement"));
const BatchOperations = lazy(() => import("./pages/BatchOperations"));
const MonitoringDashboard = lazy(() => import("./pages/MonitoringDashboard"));
const PlanSelection = lazy(() => import("./pages/PlanSelection"));

// Platform Console (lazy load)
const PlatformLayout = lazy(() => import("./pages/platform/PlatformLayout"));
const TenantDirectory = lazy(() => import("./pages/platform/TenantDirectory"));
const FeatureFlagsManager = lazy(() => import("./pages/platform/FeatureFlagsManager"));
const NetworkWizard = lazy(() => import("./pages/platform/NetworkWizard"));
const NetworkManagement = lazy(() => import("./pages/platform/NetworkManagement"));
const PlanManagement = lazy(() => import("./pages/platform/PlanManagement"));
const ConsentManagement = lazy(() => import("./pages/ConsentManagement"));
const Examples = lazy(() => import("./pages/Examples"));
const NetworkDashboard = lazy(() => import("./pages/owner/NetworkDashboard"));
const NetworkInstitutions = lazy(() => import("./pages/owner/NetworkInstitutions"));
const AdmissionNumberSettings = lazy(() => import("./pages/settings/AdmissionNumberSettings"));
const ContractOverrides = lazy(() => import("./pages/settings/ContractOverrides"));
const OfflinePacksManagement = lazy(() => import("./pages/OfflinePacksManagement"));
const GoogleSSOSetup = lazy(() => import("./pages/integrations/GoogleSSOSetup"));
const AdvancedDashboard = lazy(() => import("./pages/analytics/AdvancedDashboard"));
const StudentRankings = lazy(() => import("./pages/analytics/StudentRankings"));
const ReportCardGenerator = lazy(() => import("./pages/analytics/ReportCardGenerator"));
const CSVManagement = lazy(() => import("./pages/CSVManagement"));
const LibraryManagement = lazy(() => import("./pages/library/LibraryManagement"));
const TransportManagement = lazy(() => import("./pages/transport/TransportManagement"));
const InventoryManagement = lazy(() => import("./pages/inventory/InventoryManagement"));
const AdvancedScheduling = lazy(() => import("./pages/scheduling/AdvancedScheduling"));
const SecurityDashboardPage = lazy(() => import("./pages/security/SecurityDashboard"));
const TwoFactorSetup = lazy(() => import("./pages/security/TwoFactorSetup"));
const AuditLogs = lazy(() => import("./pages/security/AuditLogs"));
const About = lazy(() => import("./pages/About"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const SecurityPage = lazy(() => import("./pages/Security"));

// Phase 1-3: New Auth & Entitlements Pages
const AcceptInvite = lazy(() => import("./pages/AcceptInvite"));
const UserInvitations = lazy(() => import("./pages/admin/UserInvitations"));
const SubscriptionPlans = lazy(() => import("./pages/platform/SubscriptionPlans"));
const SubscriptionSettings = lazy(() => import("./pages/settings/SubscriptionSettings"));
const SubjectCatalog = lazy(() => import("./pages/admin/SubjectCatalog"));
const Students = lazy(() => import("./pages/students/Students"));
const StaffManagement = lazy(() => import("./pages/staff/StaffManagement"));
const FeesManagement = lazy(() => import("./pages/finance/FeesManagement"));
const AttendanceManagement = lazy(() => import("./pages/attendance/AttendanceManagement"));
const CoursesManagement = lazy(() => import("./pages/courses/CoursesManagement"));
const AssessmentsManagement = lazy(() => import("./pages/assessments/AssessmentsManagement"));
const InvoicesManagement = lazy(() => import("./pages/finance/InvoicesManagement"));
const MessagingCenter = lazy(() => import("./pages/communication/MessagingCenter"));
const AnalyticsDashboard = lazy(() => import("./pages/analytics/AnalyticsDashboard"));
const CalendarManagement = lazy(() => import("./pages/calendar/CalendarManagement"));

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

const App = () => {
  useSecurityHeaders();
  
  // Add error boundary logger
  React.useEffect(() => {
    const handleError = (event: ErrorEvent) => {
      console.error('Global error caught:', event.error);
    };
    
    const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
      console.error('Unhandled promise rejection:', event.reason);
    };
    
    window.addEventListener('error', handleError);
    window.addEventListener('unhandledrejection', handleUnhandledRejection);
    
    return () => {
      window.removeEventListener('error', handleError);
      window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    };
  }, []);
  
  return (
    <QueryClientProvider client={queryClient}>
      <ErrorBoundary>
        <ThemeProvider defaultTheme="system" storageKey="school-hub-theme">
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
              <AuthProvider>
                <OnboardingGuard>
                  <CommandMenu />
                  <Suspense fallback={<LoadingSpinner size="lg" text="Loading..." className="min-h-screen" />}>
                    <Routes>
        <Route path="/" element={<Index />} />
        <Route path="/auth" element={<Auth />} />
        <Route path="/about" element={<About />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/security-info" element={<SecurityPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitation />} />
        <Route path="/school-admin/signup" element={<SchoolAdminSignup />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/onboarding/welcome" element={<OnboardingWelcome />} />
            <Route path="/onboarding/standalone/school" element={<StandaloneSchool />} />
            <Route path="/onboarding/group/organization" element={<GroupOrganization />} />
            <Route path="/onboarding/group/schools" element={<GroupSchools />} />
            <Route path="/onboarding/school-admin" element={
              <ErrorBoundary>
                <ProtectedRoute>
                  <OwnerOnboarding />
                </ProtectedRoute>
              </ErrorBoundary>
            } />
            <Route path="/onboarding/user" element={<EndUserOnboarding />} />
            
            {/* School Admin Console Routes */}
            <Route
              path="/owner"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/owner">
                      <OwnerDashboard />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/owner/policies"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/owner/policies">
                      <OwnerPolicies />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Security & Preferences Routes */}
            <Route
              path="/settings/mfa"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <MFASettings />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/settings/messaging"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <MessagingPreferences />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/settings/locale"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <LocaleSettings />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/settings/accessibility"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <AccessibilitySettings />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Finance Routes */}
            <Route
              path="/finance/payment-plans"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <PaymentPlans />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/finance/households"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <HouseholdsPage />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Content Routes */}
            <Route
              path="/content/offline-packs"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <OfflinePacksPage />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/resources"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <ResourceLibrary />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Analytics & Reporting Routes */}
            <Route
              path="/analytics/advanced"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <AdvancedAnalytics />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Communication Routes */}
            <Route
              path="/communication/hub"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <CommunicationHub />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/communication/broadcast"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <BroadcastCenter />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Security Dashboard */}
            <Route
              path="/security"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <SecurityDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Integrations Management */}
            <Route
              path="/integrations"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <IntegrationsManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Batch Operations */}
            <Route
              path="/batch-operations"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <BatchOperations />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Monitoring Dashboard */}
            <Route
              path="/monitoring"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <MonitoringDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Plan Selection */}
            <Route
              path="/plans"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <PlanSelection />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            <Route
              path="/dashboard"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Dashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/students"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/students">
                      <Students />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/grades"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/grades">
                      <Grades />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/grades/enter/:assessmentId"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/grades">
                      <GradeEntry />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/fees"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/fees">
                      <FeesManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/fees/invoice/:invoiceId"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <InvoiceDetail />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/attendance"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/attendance">
                      <AttendanceManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/courses"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/courses">
                      <CoursesManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/assessments"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/assessments">
                      <AssessmentsManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/grades"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/grades">
                      <AssessmentsManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/exams"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/exams">
                      <AssessmentsManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/invoices"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/invoices">
                      <InvoicesManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/messages"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <MessagingCenter />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/analytics-dashboard"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/analytics-dashboard">
                      <AnalyticsDashboard />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/calendar-events"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <CalendarManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/attendance/mark/:classId"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <MarkAttendance />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/timetable"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Timetable />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/staff"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/staff">
                      <StaffManagement />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/communication"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Communication />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/analytics"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/analytics">
                      <Analytics />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/parent-dashboard"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <ParentDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/parent-portal"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <ParentPortal />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/tenants"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <TenantManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/platform-admin"
              element={
                <ErrorBoundary>
                  <ProtectedRoute requiredRole="platform_admin">
                    <PlatformAdminDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
          <Route
            path="/school-admin/console"
            element={
              <ErrorBoundary>
                <ProtectedRoute requiredRole="school_admin">
                  <SchoolAdminConsole />
                </ProtectedRoute>
              </ErrorBoundary>
            }
          />
            <Route
              path="/settings"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/settings">
                      <Settings />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/academic-setup"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <AcademicSetup />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/reports"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Reports />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/library"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Library />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/integrations"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Integrations />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/teacher-dashboard"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <TeacherDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/hod-dashboard"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <HODDashboard />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/calendar"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Calendar />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/platform-admin/subscriptions"
              element={
                <ErrorBoundary>
                  <ProtectedRoute requiredRole="platform_admin">
                    <VendorSubscriptionManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/school-admin/institutions"
              element={
                <ErrorBoundary>
                  <ProtectedRoute requiredRole="school_admin">
                    <InstitutionManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/admin/email-whitelist"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <EmailWhitelistManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/student/grades"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <StudentGrades />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/student/fees"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <StudentFees />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Communication Preferences */}
            <Route
              path="/settings/communication-preferences"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <ConsentManagement />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Examples (Dev Only) */}
            <Route
              path="/examples"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <Examples />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Phase 2 Routes */}
            <Route path="/owner" element={<NetworkDashboard />} />
            <Route path="/owner/institutions" element={<NetworkInstitutions />} />
            <Route path="/settings/admission-numbers" element={<AdmissionNumberSettings />} />
            <Route path="/settings/contracts" element={<ContractOverrides />} />
            <Route path="/offline-packs" element={<OfflinePacksManagement />} />
            
            {/* Phase 4: Integrations */}
            <Route path="/integrations/google-sso" element={<GoogleSSOSetup />} />
            <Route path="/csv-management" element={<CSVManagement />} />
            
            {/* Phase 5: Analytics & Reporting */}
            <Route path="/analytics/advanced" element={<AdvancedDashboard />} />
            <Route path="/analytics/rankings" element={<StudentRankings />} />
            <Route path="/analytics/report-cards" element={<ReportCardGenerator />} />
            
            {/* Phase 6: Advanced Features */}
            <Route path="/library" element={<LibraryManagement />} />
            <Route path="/transport" element={<TransportManagement />} />
            <Route path="/inventory" element={<InventoryManagement />} />
            <Route path="/scheduling/advanced" element={<AdvancedScheduling />} />
            
            {/* Phase 7: Security & Compliance */}
            <Route path="/security" element={<SecurityDashboardPage />} />
            <Route path="/security/2fa" element={<TwoFactorSetup />} />
            <Route path="/security/audit-logs" element={<AuditLogs />} />
            
            {/* Phase 8: Auth & Entitlements System */}
            <Route path="/accept-invite" element={<AcceptInvite />} />
            <Route
              path="/admin/invitations"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/admin/invitations">
                      <UserInvitations />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/admin/subjects"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <RBACRoute path="/admin/subjects">
                      <SubjectCatalog />
                    </RBACRoute>
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            <Route
              path="/settings/subscription"
              element={
                <ErrorBoundary>
                  <ProtectedRoute>
                    <SubscriptionSettings />
                  </ProtectedRoute>
                </ErrorBoundary>
              }
            />
            
            {/* Platform Console Routes */}
            <Route path="/platform" element={<PlatformLayout />}>
              <Route path="tenants" element={<TenantDirectory />} />
              <Route path="flags" element={<FeatureFlagsManager />} />
              <Route path="networks" element={<NetworkManagement />} />
              <Route path="networks/create" element={<NetworkWizard />} />
              <Route path="plans" element={<PlanManagement />} />
              <Route path="subscription-plans" element={<SubscriptionPlans />} />
            </Route>
            
            <Route path="*" element={<NotFound />} />
                </Routes>
              </Suspense>
            </OnboardingGuard>
            </AuthProvider>
          </BrowserRouter>
        </TooltipProvider>
      </ThemeProvider>
      </ErrorBoundary>
      <Toaster />
      <Sonner />
      <InstallPrompt />
      <UpdateNotification />
    </QueryClientProvider>
  );
};

export default App;
