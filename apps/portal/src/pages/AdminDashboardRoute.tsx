/**
 * What /admin/dashboard opens. A development or test build opens the
 * first-school page. A release build keeps the released administrator
 * dashboard: the new page is not admitted there, and binding it would take an
 * enabled screen away. Presentation only.
 */
import FirstSchoolDashboard from '@/pages/AdminDashboard';
import ReleasedAdminDashboard from '@/pages/admin/AdminDashboard';
import { currentBuildMode, isNonReleaseBuildMode } from '@/routes/release-profile-routes';

export default function AdminDashboardRoute() {
  return isNonReleaseBuildMode(currentBuildMode()) ? <FirstSchoolDashboard /> : <ReleasedAdminDashboard />;
}
