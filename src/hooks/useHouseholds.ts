/**
 * Households Hook
 * Manages household groupings for family billing statements
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface Household {
  id: string;
  tenant_id: string;
  school_id: string;
  primary_guardian_id: string | null;
  household_name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  created_at: string;
}

export function useHouseholds() {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: households, isLoading } = useQuery({
    queryKey: ["households", profile?.tenant_id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("households")
        .select("id, tenant_id, school_id, primary_guardian_id, household_name, phone, email, address, created_at")
        .eq("tenant_id", profile?.tenant_id ?? "")
        .order("household_name", { ascending: true });

      if (error) throw error;
      return data as unknown as Household[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (householdData: Omit<Household, 'id' | 'created_at' | 'tenant_id'>) => {
      const { data, error } = await supabase
        .from("households")
        .insert({
          ...householdData,
          tenant_id: profile?.tenant_id ?? "",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      toast({
        title: "Household created",
        description: "You can now link students to this household.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create household",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Household> & { id: string }) => {
      const { error } = await supabase
        .from("households")
        .update(updates)
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["households"] });
      toast({
        title: "Household updated",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to update household",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const linkStudentMutation = useMutation({
    mutationFn: async ({ studentId, householdId }: { studentId: string; householdId: string }) => {
      const { error } = await supabase
        .from("students")
        .update({ household_id: householdId } as Record<string, unknown>)
        .eq("id", studentId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["students"] });
      toast({
        title: "Student linked to household",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to link student",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  return {
    households: households || [],
    isLoading,
    createHousehold: createMutation.mutate,
    updateHousehold: updateMutation.mutate,
    linkStudent: linkStudentMutation.mutate,
    isCreating: createMutation.isPending,
    isUpdating: updateMutation.isPending,
    isLinking: linkStudentMutation.isPending,
  };
}
