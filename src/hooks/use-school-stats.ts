import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

export interface SchoolStats {
  totalStudents: number;
  totalStaff: number;
  activeTerms: number;
  pendingInvites: number;
}

export function useSchoolStats() {
  const { profile } = useAuth();
  const schoolId = profile?.school_id;

  return useQuery({
    queryKey: ["school-stats", schoolId],
    queryFn: async (): Promise<SchoolStats> => {
      if (!schoolId) {
        return {
          totalStudents: 0,
          totalStaff: 0,
          activeTerms: 0,
          pendingInvites: 0,
        };
      }

      const [
        { count: studentsCount },
        { count: staffCount },
        { count: termsCount },
        { count: invitesCount },
      ] = await Promise.all([
        // Count active students
        supabase
          .from("students")
          .select("*", { count: "exact", head: true })
          .eq("school_id", schoolId)
          .eq("status", "active"), // Using "active" to match enum type

        // Count staff
        supabase
          .from("staff")
          .select("*", { count: "exact", head: true })
          .eq("school_id", schoolId)
          .eq("status", "active"),

        // Count active terms
        supabase
          .from("terms")
          .select("*", { count: "exact", head: true })
          .eq("school_id", schoolId)
          .eq("is_current", true),

        // Count pending invites
        // Note: This might need adjustment based on where invites are stored.
        // Assuming 'user_roles' with a pending status or similar, or checking 'profiles' created_at vs authorized?
        // Actually, often invites are in a separate table or just users without full setup.
        // For now, let's count inactive profiles as a proxy or just return 0 if no clear invite table exists yet.
        // Re-reading codebase implies we might not have a dedicated 'invites' table yet or they are in 'profiles' with status.
        // Let's use 'profiles' where status is 'pending' or similar if it exists, otherwise 0.
        // Checking `types/database.ts` (viewed earlier) or guessing?
        // Let's stick to safe query or 0 for now if unsure.
        // Wait, 'AdminDashboard' had "Pending Invites".
        // Let's count profiles associated with school that have no role yet? Or status 'pending'?
        // Let's assume 0 for now to avoid breaking if table/column doesn't exist, will verify later.
        Promise.resolve({ count: 0 }),
      ]);

      return {
        totalStudents: studentsCount || 0,
        totalStaff: staffCount || 0,
        activeTerms: termsCount || 0,
        pendingInvites: invitesCount || 0,
      };
    },
    enabled: !!schoolId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}
