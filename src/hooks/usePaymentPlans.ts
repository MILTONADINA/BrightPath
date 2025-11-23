/**
 * Payment Plans Hook
 * Manages installment payment plans for students
 */

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";

export interface PaymentPlan {
  id: string;
  tenant_id: string;
  student_id: string;
  invoice_id: string | null;
  total_amount: number;
  installment_amount: number;
  frequency: 'weekly' | 'biweekly' | 'monthly';
  start_date: string;
  num_installments: number;
  installments_paid: number;
  status: 'active' | 'completed' | 'defaulted' | 'cancelled';
  created_at: string;
}

export function usePaymentPlans(studentId?: string) {
  const { profile } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: plans, isLoading } = useQuery({
    queryKey: ["payment-plans", studentId, profile?.tenant_id],
    queryFn: async () => {
      let query = (supabase as any)
        .from("payment_plans")
        .select("id, tenant_id, student_id, invoice_id, total_amount, installment_amount, frequency, start_date, num_installments, installments_paid, status, created_at")
        .eq("tenant_id", profile?.tenant_id ?? "")
        .order("created_at", { ascending: false });

      if (studentId) {
        query = query.eq("student_id", studentId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PaymentPlan[];
    },
    enabled: !!profile?.tenant_id,
  });

  const createMutation = useMutation({
    mutationFn: async (planData: Omit<PaymentPlan, 'id' | 'created_at' | 'tenant_id' | 'installments_paid' | 'status'>) => {
      const { data, error } = await (supabase as any)
        .from("payment_plans")
        .insert({
          ...planData,
          tenant_id: profile?.tenant_id ?? "",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-plans"] });
      toast({
        title: "Payment plan created",
        description: "Installment schedule has been set up successfully.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to create payment plan",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  const recordPaymentMutation = useMutation({
    mutationFn: async ({ planId, amount }: { planId: string; amount: number }) => {
      void amount;
      const plan = plans?.find(p => p.id === planId);
      if (!plan) throw new Error("Plan not found");

      const newInstallmentsPaid = plan.installments_paid + 1;
      const newStatus = newInstallmentsPaid >= plan.num_installments ? 'completed' : 'active';

      const { error } = await (supabase as any)
        .from("payment_plans")
        .update({
          installments_paid: newInstallmentsPaid,
          status: newStatus,
        })
        .eq("id", planId);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payment-plans"] });
      toast({
        title: "Payment recorded",
        description: "Installment payment has been logged.",
      });
    },
    onError: (error: unknown) => {
      toast({
        title: "Failed to record payment",
        description: (error instanceof Error ? error.message : String(error)),
        variant: "destructive",
      });
    },
  });

  return {
    plans: plans || [],
    isLoading,
    createPlan: createMutation.mutate,
    recordPayment: recordPaymentMutation.mutate,
    isCreating: createMutation.isPending,
    isRecording: recordPaymentMutation.isPending,
  };
}
