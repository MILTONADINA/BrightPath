/**
 * Departments Page
 * Manages academic departments across the institution
 */

import { PageHeader } from "@/components/shared/PageHeader";
import { DepartmentsTab } from "@/components/staff/DepartmentsTab";
import Box from "@mui/material/Box";

export default function Departments() {
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
      <PageHeader
        title="Departments"
        description="Manage academic departments and their structures"
      />
      <DepartmentsTab />
    </Box>
  );
}

