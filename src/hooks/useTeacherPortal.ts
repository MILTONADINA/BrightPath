import { useQuery } from "@tanstack/react-query";
import { teacherPortalService } from "@/lib/api/teacher-portal";
import { useAuth } from "@/contexts/AuthContext";

export function useTeacherStaffId() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["teacher-staff-id", user?.id],
    queryFn: () => teacherPortalService.getStaffId(user?.id || ""),
    enabled: !!user?.id,
  });
}

export function useTeacherClasses() {
  const { profile } = useAuth();
  const { data: staffId } = useTeacherStaffId();

  return useQuery({
    queryKey: ["teacher-classes", staffId, profile?.tenant_id],
    queryFn: () => teacherPortalService.getTeacherClasses(staffId || "", profile?.tenant_id || ""),
    enabled: !!staffId && !!profile?.tenant_id,
  });
}

export function useClassRoster(classId: string | undefined) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["class-roster", classId, profile?.tenant_id],
    queryFn: () => teacherPortalService.getClassRoster(classId || "", profile?.tenant_id || ""),
    enabled: !!classId && !!profile?.tenant_id,
  });
}
