import { DashboardLayout } from "@/components/DashboardLayout";
import { TeacherDashboardView } from "@/components/teachers/TeacherDashboardView";

const TeacherDashboard = () => {
  return (
    <DashboardLayout>
      <TeacherDashboardView />
    </DashboardLayout>
  );
};

export default TeacherDashboard;
