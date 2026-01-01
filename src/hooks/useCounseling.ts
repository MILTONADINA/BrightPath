import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";
import { prodConsole } from "@/lib/production-logger";

interface ApiError {
    message?: string;
}

export interface CounselingSession {
  id: string;
  student_id: string;
  counselor_id: string | null;
  date: string;
  type: "academic" | "behavioral" | "career" | "personal" | "other";
  status: "scheduled" | "completed" | "cancelled" | "no_show";
  notes?: string | null;
  student?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
}

export interface WelfareRecord {
  id: string;
  student_id: string;
  category: "mental_health" | "family" | "financial" | "social" | "health" | "other";
  severity: "low" | "medium" | "high" | "critical";
  status: "open" | "monitoring" | "resolved" | "referred";
  description: string;
  reported_by?: string | null;
  reported_at: string;
  student?: {
    first_name: string;
    last_name: string;
    admission_number: string;
  };
}

export function useCounselingSessions() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["counseling_sessions", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("counseling_sessions")
        .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
        .eq("school_id", profile.school_id)
        .order("date", { ascending: false });

      if (error) {
        prodConsole.error("Failed to fetch sessions:", error);
        throw error;
      }

      return data as CounselingSession[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useWelfareRecords() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["welfare_records", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      const { data, error } = await supabase
        .from("student_welfare_records")
        .select(`
          *,
          student:students(first_name, last_name, admission_number)
        `)
        .eq("school_id", profile.school_id)
        .order("reported_at", { ascending: false });

      if (error) {
        prodConsole.error("Failed to fetch welfare records:", error);
        throw error;
      }

      return data as WelfareRecord[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateSession() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (session: Omit<CounselingSession, "id" | "status" | "student">) => {
      if (!profile?.school_id) throw new Error("No school ID found");

      const { data, error } = await supabase
        .from("counseling_sessions")
        .insert({
          ...session,
          school_id: profile.school_id,
          counselor_id: profile.id,
          status: "scheduled",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counseling_sessions"] });
      toast.success("Session scheduled successfully");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to schedule session: ${err.message}`);
    },
  });
}

export function useUpdateSessionStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: CounselingSession["status"] }) => {
      const { error } = await supabase
        .from("counseling_sessions")
        .update({ status })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["counseling_sessions"] });
      toast.success("Session status updated");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update session: ${err.message}`);
    },
  });
}

export function useCreateWelfareRecord() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (record: Omit<WelfareRecord, "id" | "status" | "reported_at" | "student">) => {
      if (!profile?.school_id) throw new Error("No school ID found");

      const { data, error } = await supabase
        .from("student_welfare_records")
        .insert({
          ...record,
          school_id: profile.school_id,
          status: "open",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["welfare_records"] });
      toast.success("Welfare concern reported");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to report concern: ${err.message}`);
    },
  });
}

export function useUpdateWelfareStatus() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: WelfareRecord["status"] }) => {
        
      const updatePayload: Record<string, unknown> = { status };
      if (status === 'resolved') {
          updatePayload.resolved_at = new Date().toISOString();
          updatePayload.resolved_by = profile?.id;
      }

      const { error } = await supabase
        .from("student_welfare_records")
        .update(updatePayload)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["welfare_records"] });
      toast.success("Status updated");
    },
    onError: (error: unknown) => {
      const err = error as ApiError;
      toast.error(`Failed to update status: ${err.message}`);
    },
  });
}
