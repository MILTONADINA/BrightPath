/**
 * Departments Page
 * Manages academic departments across the institution
 */

import { PageHeader } from "@/components/shared/PageHeader";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";

export default function Departments() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Departments"
        description="Manage academic departments and their structures"
      />
      <DepartmentsTab />
    </div>
  );
}

