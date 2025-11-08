import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client.ts";
import { useAuth } from "@/contexts/AuthContext";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type FeeProfile = Database["public"]["Tables"]["fee_profiles"]["Row"];
type FeeProfileInsert = Database["public"]["Tables"]["fee_profiles"]["Insert"];
type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
type InvoiceInsert = Database["public"]["Tables"]["invoices"]["Insert"];
type Payment = Database["public"]["Tables"]["payments"]["Row"];
type PaymentInsert = Database["public"]["Tables"]["payments"]["Insert"];

export interface InvoiceWithDetails extends Invoice {
  students: {
    id: string;
    admission_number: string;
    profiles: {
      full_name: string;
      email: string;
    } | null;
    guardian_name: string | null;
    guardian_phone: string | null;
  } | null;
  terms: {
    name: string;
    is_current: boolean;
  } | null;
  invoice_items: Array<{
    description: string;
    amount: number;
  }>;
  payments: Array<{
    id: string;
    amount: number;
    status: string;
    method: string;
    paid_at: string | null;
  }>;
}

// ============================================================================
// FEE PROFILES
// ============================================================================

export function useFeeProfiles(classSectionId?: string, termId?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee_profiles", profile?.school_id, classSectionId, termId],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("fee_profiles")
        .select("*, class_sections(name), terms(name)")
        .eq("school_id", profile.school_id);

      if (classSectionId) {
        query = query.eq("class_section_id", classSectionId);
      }

      if (termId) {
        query = query.eq("term_id", termId);
      }

      const { data, error } = await query.order("name", { ascending: true });

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.school_id,
  });
}

export function useCreateFeeProfile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<FeeProfileInsert, "tenant_id" | "school_id">) => {
      if (!profile?.tenant_id || !profile?.school_id) {
        throw new Error("Missing tenant or school information");
      }

      const { data: result, error } = await supabase
        .from("fee_profiles")
        .insert({
          ...data,
          tenant_id: profile.tenant_id,
          school_id: profile.school_id,
        })
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Failed to create fee profile");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee_profiles"] });
      toast.success("Fee profile created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create fee profile: ${error.message}`);
    },
  });
}

export function useUpdateFeeProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<FeeProfile> }) => {
      const { data: result, error } = await supabase
        .from("fee_profiles")
        .update(data)
        .eq("id", id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Fee profile not found");
      return result;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee_profiles"] });
      toast.success("Fee profile updated successfully");
    },
    onError: (error) => {
      toast.error(`Failed to update fee profile: ${error.message}`);
    },
  });
}

export function useDeleteFeeProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("fee_profiles").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["fee_profiles"] });
      toast.success("Fee profile deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete fee profile: ${error.message}`);
    },
  });
}

// ============================================================================
// INVOICES
// ============================================================================

export function useInvoices(studentId?: string, status?: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["invoices", profile?.school_id, studentId, status],
    queryFn: async () => {
      if (!profile?.school_id) return [];

      let query = supabase
        .from("invoices")
        .select(`
          *,
          students!inner(
            id,
            admission_number,
            profiles!inner(full_name, email, school_id),
            guardian_name,
            guardian_phone
          ),
          terms(name, is_current),
          invoice_items(description, amount),
          payments(id, amount, status, method, paid_at)
        `)
        .eq("students.profiles.school_id", profile.school_id);

      if (studentId) {
        query = query.eq("student_id", studentId);
      }

      if (status) {
        query = query.eq("status", status as "draft" | "pending" | "paid" | "overdue" | "cancelled");
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data as unknown as InvoiceWithDetails[];
    },
    enabled: !!profile?.school_id,
  });
}

export function useInvoice(invoiceId: string) {
  return useQuery({
    queryKey: ["invoice", invoiceId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          students(
            admission_number,
            profiles(full_name, email, phone),
            guardian_name,
            guardian_phone,
            guardian_email
          ),
          terms(name, is_current),
          invoice_items(id, description, amount, fee_profile_id),
          payments(id, amount, status, method, payment_reference, paid_at, created_at)
        `)
        .eq("id", invoiceId)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Invoice not found");
      return data;
    },
    enabled: !!invoiceId,
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      invoice,
      items,
    }: {
      invoice: Omit<InvoiceInsert, "created_by">;
      items: Array<{ description: string; amount: number; fee_profile_id?: string }>;
    }) => {
      // Create invoice
      const { data: newInvoice, error: invoiceError } = await supabase
        .from("invoices")
        .insert({
          ...invoice,
          created_by: profile?.id,
        })
        .select()
        .maybeSingle();

      if (invoiceError) throw invoiceError;
      if (!newInvoice) throw new Error("Failed to create invoice");

      // Create invoice items
      const invoiceItems = items.map((item) => ({
        invoice_id: newInvoice.id,
        description: item.description,
        amount: item.amount,
        fee_profile_id: item.fee_profile_id || null,
      }));

      const { error: itemsError } = await supabase
        .from("invoice_items")
        .insert(invoiceItems);

      if (itemsError) throw itemsError;

      return newInvoice;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice created successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to create invoice: ${error.message}`);
    },
  });
}

export function useUpdateInvoiceStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "pending" | "paid" | "overdue" | "cancelled";
    }) => {
      const { error } = await supabase
        .from("invoices")
        .update({ status })
        .eq("id", id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice status updated");
    },
    onError: (error) => {
      toast.error(`Failed to update status: ${error.message}`);
    },
  });
}

export function useDeleteInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("invoices").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Invoice deleted successfully");
    },
    onError: (error) => {
      toast.error(`Failed to delete invoice: ${error.message}`);
    },
  });
}

// ============================================================================
// PAYMENTS
// ============================================================================

export function usePayments(invoiceId?: string) {
  return useQuery({
    queryKey: ["payments", invoiceId],
    queryFn: async () => {
      let query = supabase
        .from("payments")
        .select(`
          *,
          invoices(
            invoice_number,
            students(
              id,
              admission_number,
              profiles(full_name)
            )
          )
        `);

      if (invoiceId) {
        query = query.eq("invoice_id", invoiceId);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: PaymentInsert) => {
      try {
        // 1. Insert payment record
        const { data: paymentDataArray, error: paymentError } = await supabase
          .from("payments")
          .insert(data)
          .select();

        if (paymentError) throw paymentError;
        const paymentData = paymentDataArray?.[0];
        if (!paymentData) throw new Error("Failed to create payment record.");

        // 2. Update invoice balances
        const { data: invoice, error: invoiceError } = await supabase
          .from("invoices")
          .select("paid_amount, total_amount")
          .eq("id", data.invoice_id)
          .single();

        if (invoiceError) throw invoiceError;
        if (!invoice) throw new Error("Invoice not found");

        const newPaidAmount = (invoice.paid_amount || 0) + data.amount;
        const newStatus =
          newPaidAmount >= invoice.total_amount ? "paid" : "pending";

        const { error: updateError } = await supabase
          .from("invoices")
          .update({
            paid_amount: newPaidAmount,
            status: newStatus,
          })
          .eq("id", data.invoice_id);

        if (updateError) throw updateError;

        // Create receipt if payment is completed
        if (data.status === "completed") {
          const receiptNumber = `REC-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

          await supabase.from("receipts").insert({
            receipt_number: receiptNumber,
            payment_id: paymentData.id,
          });
        }

        return paymentData;
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
        toast.error(`Failed to record payment: ${errorMessage}`);
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      queryClient.invalidateQueries({ queryKey: ["invoices"] });
      toast.success("Payment recorded successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to record payment: ${error.message}`);
    },
  });
}

// ============================================================================
// M-PESA INTEGRATION
// ============================================================================

export function useInitiateMpesaPayment() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      invoiceId,
      phoneNumber,
      amount,
    }: {
      invoiceId: string;
      phoneNumber: string;
      amount: number;
    }) => {
      // Call Supabase Edge Function for M-Pesa STK Push
      const { data, error } = await supabase.functions.invoke("initiate-mpesa-payment", {
        body: {
          invoice_id: invoiceId,
          phone_number: phoneNumber,
          amount,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["payments"] });
      toast.success("M-Pesa payment request sent! Please check your phone.");
    },
    onError: (error: Error) => {
      toast.error(`Failed to initiate M-Pesa payment: ${error.message}`);
    },
  });
}

// ============================================================================
// STATISTICS
// ============================================================================

export function useFeeStats() {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["fee_stats", profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id) return null;

      // Get all invoices for the school
      const { data: invoices, error } = await supabase
        .from("invoices")
        .select(`
          total_amount,
          paid_amount,
          status,
          students!inner(profiles!inner(school_id))
        `)
        .eq("students.profiles.school_id", profile.school_id);

      if (error) throw error;

      const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total_amount, 0);
      const totalCollected = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
      const totalPending = totalInvoiced - totalCollected;
      const paidCount = invoices.filter((inv) => inv.status === "paid").length;
      const pendingCount = invoices.filter((inv) => inv.status === "pending").length;
      const overdueCount = invoices.filter((inv) => inv.status === "overdue").length;

      return {
        totalInvoiced,
        totalCollected,
        totalPending,
        paidCount,
        pendingCount,
        overdueCount,
        totalInvoices: invoices.length,
      };
    },
    enabled: !!profile?.school_id,
  });
}
