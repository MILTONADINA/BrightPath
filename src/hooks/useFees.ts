import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { prodConsole } from "@/lib/production-logger";
import { Database } from "@/integrations/supabase/types";
import { toast } from "sonner";

type FeeProfile = Database["public"]["Tables"]["fee_profiles"]["Row"];
type FeeProfileInsert = Database["public"]["Tables"]["fee_profiles"]["Insert"];
type Invoice = Database["public"]["Tables"]["invoices"]["Row"];
type InvoiceInsert = Database["public"]["Tables"]["invoices"]["Insert"];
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
    queryKey: ["fee_profiles", profile?.tenant_id, profile?.school_id, classSectionId, termId],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      let query = supabase
        .from("fee_profiles")
        .select("*, class_sections(name), terms(name)")
        .eq("school_id", profile.school_id)
        .eq("tenant_id", profile.tenant_id);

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
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

export function useCreateFeeProfile() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (data: Omit<FeeProfileInsert, "tenant_id" | "school_id">) => {
      if (!profile?.tenant_id || !profile?.school_id || !profile?.id) {
        throw new Error("Missing tenant or school information");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "fee_profiles");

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

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_fee_profile",
        entity_type: "fee_profile",
        entity_id: result.id,
        description: `Fee profile created: ${data.name}`,
        metadata: {
          name: data.name,
          amount: data.amount,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<FeeProfile> }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "fee_profiles", id);

      // Get old values for audit log
      const { data: oldProfile } = await supabase
        .from("fee_profiles")
        .select("name, amount")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { data: result, error } = await supabase
        .from("fee_profiles")
        .update(data)
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .select()
        .maybeSingle();

      if (error) throw error;
      if (!result) throw new Error("Fee profile not found");

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_fee_profile",
        entity_type: "fee_profile",
        entity_id: id,
        description: `Fee profile updated: ${oldProfile?.name || 'Unknown'}`,
        old_values: oldProfile ? { name: oldProfile.name, amount: oldProfile.amount } : undefined,
        new_values: { name: result.name, amount: result.amount },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "fee_profiles", id);

      // Get fee profile data before deletion for audit
      const { data: feeProfile } = await supabase
        .from("fee_profiles")
        .select("name, amount")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("fee_profiles")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_fee_profile",
        entity_type: "fee_profile",
        entity_id: id,
        description: `Fee profile deleted: ${feeProfile?.name || 'Unknown'} (${feeProfile?.amount || 0} KES)`,
        metadata: {
          name: feeProfile?.name,
          amount: feeProfile?.amount,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
    queryKey: ["invoices", profile?.tenant_id, profile?.school_id, studentId, status],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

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
        .eq("tenant_id", profile.tenant_id)
        .eq("students.profiles.school_id", profile.school_id);

      if (studentId) {
        query = query.eq("student_id", studentId);
      }

      if (status) {
        query = query.eq("status", status as "draft" | "pending" | "paid" | "overdue" | "cancelled");
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data as InvoiceWithDetails[];
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

export function useInvoice(invoiceId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["invoice", invoiceId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return null;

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
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      if (error) throw error;
      if (!data) throw new Error("Invoice not found");
      return data;
    },
    enabled: !!invoiceId && !!profile?.tenant_id,
  });
}

export function useCreateInvoice() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      invoice,
      items,
      sendNotification = false,
      sendEmail = false,
      sendSMS = false,
    }: {
      invoice: Omit<InvoiceInsert, "created_by" | "tenant_id">;
      items: Array<{ description: string; amount: number; fee_profile_id?: string }>;
      sendNotification?: boolean;
      sendEmail?: boolean;
      sendSMS?: boolean;
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "create", "invoices");

      // Use transaction-like behavior for atomic invoice creation
      // First, create invoice
      const { data: newInvoice, error: invoiceError } = await supabase
        .from("invoices")
        .insert({
          ...invoice,
          tenant_id: profile.tenant_id,
          created_by: profile.id,
        })
        .select(`
          *,
          students(
            profiles(id, email, full_name),
            guardian_email,
            guardian_phone,
            guardian_name
          ),
          terms(name)
        `)
        .maybeSingle();

      if (invoiceError) throw invoiceError;
      if (!newInvoice) throw new Error("Failed to create invoice");

      // Create invoice items - if this fails, we need to rollback invoice
      try {
        const invoiceItems = items.map((item) => ({
          invoice_id: newInvoice.id,
          description: item.description,
          amount: item.amount,
          fee_profile_id: item.fee_profile_id || null,
        }));

        const { error: itemsError } = await supabase
          .from("invoice_items")
          .insert(invoiceItems);

        if (itemsError) {
          // Rollback: delete the invoice if items creation fails
          await supabase
            .from("invoices")
            .delete()
            .eq("id", newInvoice.id)
            .eq("tenant_id", profile.tenant_id);
          throw itemsError;
        }
      } catch (itemsError) {
        // Ensure invoice is deleted if items creation failed
        await supabase
          .from("invoices")
          .delete()
          .eq("id", newInvoice.id)
          .eq("tenant_id", profile.tenant_id)
          .catch(() => {
            // Log but don't throw - invoice deletion failure is logged
            prodConsole.error("Failed to rollback invoice after items creation failure");
          });
        throw itemsError;
      }

      // Send notifications if requested
      if (sendNotification && newInvoice) {
        try {
          type StudentWithProfile = {
            profiles?: { id: string; email?: string; full_name?: string } | null;
            guardian_email?: string | null;
            guardian_phone?: string | null;
            guardian_name?: string | null;
          };
          type TermData = { name?: string } | null;

          const student = newInvoice.students as StudentWithProfile | null;
          const parentEmail = student?.guardian_email || student?.profiles?.email;
          const parentPhone = student?.guardian_phone;
          const parentProfileId = student?.profiles?.id;
          const studentName = student?.profiles?.full_name || "Student";
          const termName = (newInvoice.terms as TermData)?.name || "";

          // Send email notification
          if (sendEmail && parentEmail && parentProfileId) {
            try {
              await supabase.functions.invoke("send-email", {
                body: {
                  recipientId: parentProfileId,
                  templateName: "invoice_created",
                  variables: {
                    student_name: studentName,
                    invoice_number: newInvoice.invoice_number,
                    total_amount: newInvoice.total_amount.toLocaleString(),
                    due_date: newInvoice.due_date ? new Date(newInvoice.due_date).toLocaleDateString() : "N/A",
                    term_name: termName,
                    school_name: "School",
                  },
                },
              });
            } catch (emailError) {
              prodConsole.error("Failed to send invoice email:", emailError);
            }
          }

          // Send SMS notification
          if (sendSMS && parentPhone) {
            try {
              await supabase.functions.invoke("send-sms", {
                body: {
                  to: parentPhone,
                  message: `New invoice ${newInvoice.invoice_number} for ${studentName}. Amount: ${newInvoice.total_amount.toLocaleString()} KES. Due: ${newInvoice.due_date ? new Date(newInvoice.due_date).toLocaleDateString() : "N/A"}`,
                },
              });
            } catch (smsError) {
              prodConsole.error("Failed to send invoice SMS:", smsError);
            }
          }
        } catch (notificationError) {
          prodConsole.error("Failed to send notifications:", notificationError);
          // Don't fail invoice creation if notifications fail
        }
      }

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "create_invoice",
        entity_type: "invoice",
        entity_id: newInvoice.id,
        description: `Invoice created: ${newInvoice.invoice_number} for ${items.length} item(s)`,
        metadata: {
          invoice_number: newInvoice.invoice_number,
          total_amount: newInvoice.total_amount,
          item_count: items.length,
          student_id: invoice.student_id,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });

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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async ({
      id,
      status,
    }: {
      id: string;
      status: "draft" | "pending" | "paid" | "overdue" | "cancelled";
    }) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("User profile is not fully loaded");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "update", "invoices", id);

      // Get old values for audit log
      const { data: oldInvoice } = await supabase
        .from("invoices")
        .select("status, invoice_number")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("invoices")
        .update({ status })
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "update_invoice_status",
        entity_type: "invoice",
        entity_id: id,
        description: `Invoice status changed: ${oldInvoice?.invoice_number || 'Unknown'} from ${oldInvoice?.status} to ${status}`,
        old_values: oldInvoice ? { status: oldInvoice.status } : undefined,
        new_values: { status },
        metadata: {
          invoice_number: oldInvoice?.invoice_number,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (id: string) => {
      if (!profile?.tenant_id || !profile?.id) {
        throw new Error("No tenant ID");
      }

      // Check authorization
      const { requirePermission } = await import("@/lib/authorization/checkPermissions");
      await requirePermission(profile.id, "delete", "invoices", id);

      // Get invoice data before deletion for audit
      const { data: invoice } = await supabase
        .from("invoices")
        .select("invoice_number, total_amount")
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id)
        .maybeSingle();

      const { error } = await supabase
        .from("invoices")
        .delete()
        .eq("id", id)
        .eq("tenant_id", profile.tenant_id);
      if (error) throw error;

      // Log audit event
      const { logAuditEvent } = await import("@/lib/audit/auditLogger");
      await logAuditEvent({
        action: "delete_invoice",
        entity_type: "invoice",
        entity_id: id,
        description: `Invoice deleted: ${invoice?.invoice_number || 'Unknown'} (${invoice?.total_amount || 0} KES)`,
        metadata: {
          invoice_number: invoice?.invoice_number,
          total_amount: invoice?.total_amount,
        },
        user_id: profile.id,
        tenant_id: profile.tenant_id,
      }).catch((err) => {
        prodConsole.error("Failed to log audit event:", err);
      });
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
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["payments", invoiceId, profile?.tenant_id],
    queryFn: async () => {
      if (!profile?.tenant_id) return [];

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
        `)
        .eq("tenant_id", profile.tenant_id);

      if (invoiceId) {
        query = query.eq("invoice_id", invoiceId);
      }

      const { data, error } = await query.order("created_at", { ascending: false });

      if (error) throw error;
      return data;
    },
    enabled: !!profile?.tenant_id,
  });
}

export function useRecordPayment() {
  const queryClient = useQueryClient();
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (paymentData: Omit<PaymentInsert, "tenant_id">) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      try {
        // Generate idempotency key if transaction_id provided
        const idempotencyKey = paymentData.transaction_id
          ? `payment_${paymentData.transaction_id}_${paymentData.invoice_id}`
          : `payment_${Date.now()}_${Math.random().toString(36).substring(7)}`;

        // Check for duplicate payment using idempotency key
        const { data: existingPayment } = await supabase
          .from("payments")
          .select("*")
          .eq("idempotency_key", idempotencyKey)
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        if (existingPayment) {
          // Payment already exists (idempotent)
          return existingPayment;
        }

        // Verify invoice exists and get current state
        const { data: invoice, error: invoiceError } = await supabase
          .from("invoices")
          .select("id, total_amount, paid_amount, status, tenant_id")
          .eq("id", paymentData.invoice_id)
          .eq("tenant_id", profile.tenant_id)
          .maybeSingle();

        if (invoiceError) throw invoiceError;
        if (!invoice) throw new Error("Invoice not found");

        // Check if payment would exceed total amount
        const newPaidAmount = (invoice.paid_amount || 0) + paymentData.amount;
        if (newPaidAmount > invoice.total_amount) {
          throw new Error(`Payment amount (${paymentData.amount}) would exceed remaining balance (${invoice.total_amount - (invoice.paid_amount || 0)})`);
        }

        // Create payment record with all required fields
        const { data: newPayment, error: paymentError } = await supabase
          .from("payments")
          .insert({
            invoice_id: paymentData.invoice_id,
            amount: paymentData.amount,
            method: paymentData.method || "unknown",
            payment_reference: paymentData.reference || "",
            transaction_ref: paymentData.transaction_id || null,
            phone_number: paymentData.phone_number || null,
            idempotency_key: idempotencyKey,
            tenant_id: profile.tenant_id,
            status: "completed",
            paid_at: new Date().toISOString(),
            processed_at: new Date().toISOString(),
          })
          .select("*")
          .maybeSingle();

        if (paymentError) throw paymentError;
        if (!newPayment) throw new Error("Failed to create payment record");

        // Update invoice with new paid amount
        const updatedStatus = newPaidAmount >= invoice.total_amount ? "paid" : "pending";
        const { error: updateError } = await supabase
          .from("invoices")
          .update({
            paid_amount: newPaidAmount,
            status: updatedStatus,
            paid_at: updatedStatus === "paid" ? new Date().toISOString() : null,
          })
          .eq("id", paymentData.invoice_id)
          .eq("tenant_id", profile.tenant_id);

        if (updateError) {
          // Rollback: delete the payment record
          await supabase
            .from("payments")
            .delete()
            .eq("id", newPayment.id)
            .eq("tenant_id", profile.tenant_id);

          throw new Error(`Failed to update invoice: ${updateError.message}`);
        }

        const paymentResult = newPayment;

        if (!paymentResult) {
          throw new Error("Failed to retrieve payment record");
        }

        // Log audit event for payment processing
        const { logPaymentProcessing } = await import("@/lib/audit/auditLogger");
        await logPaymentProcessing(
          paymentResult.id,
          paymentData.invoice_id,
          paymentData.amount,
          paymentData.method || "unknown",
          paymentData.transaction_id || paymentData.reference || undefined
        );

        // Create receipt if payment is completed
        if (paymentResult.status === "completed") {
          const receiptNumber = `REC-${new Date().getFullYear()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

          // Get tenant_id from invoice if receipts table requires it
          const { data: invoiceForReceipt } = await supabase
            .from("invoices")
            .select("tenant_id")
            .eq("id", paymentResult.invoice_id)
            .eq("tenant_id", profile.tenant_id)
            .single();

          const receiptData: Record<string, unknown> = {
            receipt_number: receiptNumber,
            payment_id: paymentResult.id,
            issued_by: profile?.id || null,
          };

          // Add tenant_id if receipts table has this column (check via try-catch or type check)
          if (invoiceForReceipt?.tenant_id) {
            receiptData.tenant_id = invoiceForReceipt.tenant_id;
          }

          await supabase.from("receipts").insert(receiptData);
        }

        return paymentResult;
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
    queryKey: ["fee_stats", profile?.tenant_id, profile?.school_id],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return null;

      // Get all invoices for the school
      const { data: invoices, error } = await supabase
        .from("invoices")
        .select(`
          total_amount,
          paid_amount,
          status,
          students!inner(profiles!inner(school_id))
        `)
        .eq("tenant_id", profile.tenant_id)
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
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

// ============================================================================
// RECENT INVOICES & PAYMENTS
// ============================================================================

export function useRecentInvoices(limit: number = 10) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_invoices", profile?.tenant_id, profile?.school_id, limit],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          students!inner(
            id,
            admission_number,
            profiles!inner(
              id,
              full_name,
              email
            )
          ),
          terms(
            name,
            is_current
          )
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("students.profiles.school_id", profile.school_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return (data || []) as InvoiceWithDetails[];
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

export function useRecentPayments(limit: number = 10) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["recent_payments", profile?.tenant_id, profile?.school_id, limit],
    queryFn: async () => {
      if (!profile?.school_id || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("payments")
        .select(`
          *,
          invoices!inner(
            id,
            invoice_number,
            students!inner(
              id,
              profiles!inner(
                id,
                full_name,
                school_id
              )
            )
        `)
        .eq("tenant_id", profile.tenant_id)
        .eq("invoices.students.profiles.school_id", profile.school_id)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    },
    enabled: !!profile?.school_id && !!profile?.tenant_id,
  });
}

export function useStudentInvoices(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_invoices", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) return [];

      const { data, error } = await supabase
        .from("invoices")
        .select(`
          *,
          students!inner(
            id,
            profiles(
              id,
              full_name
            )
          ),
          terms(
            name,
            is_current
          ),
          invoice_items(
            description,
            amount
          ),
          payments(
            id,
            amount,
            status,
            method,
            paid_at
          )
        `)
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      // Calculate balance for each invoice
      return (data || []).map((inv) => ({
        ...inv,
        balance: (inv.total_amount || 0) - (inv.paid_amount || 0),
      })) as InvoiceWithDetails[];
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

export function useStudentFeeSummary(studentId: string) {
  const { profile } = useAuth();

  return useQuery({
    queryKey: ["student_fee_summary", studentId],
    queryFn: async () => {
      if (!studentId || !profile?.tenant_id) {
        return {
          totalOutstanding: 0,
          totalPaid: 0,
          totalInvoiced: 0,
          invoiceCount: 0,
        };
      }

      const { data: invoices, error } = await supabase
        .from("invoices")
        .select("total_amount, paid_amount")
        .eq("student_id", studentId)
        .eq("tenant_id", profile.tenant_id);

      if (error) throw error;

      if (!invoices || invoices.length === 0) {
        return {
          totalOutstanding: 0,
          totalPaid: 0,
          totalInvoiced: 0,
          invoiceCount: 0,
        };
      }

      const totalInvoiced = invoices.reduce((sum, inv) => sum + inv.total_amount, 0);
      const totalPaid = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
      const totalOutstanding = totalInvoiced - totalPaid;

      return {
        totalOutstanding,
        totalPaid,
        totalInvoiced,
        invoiceCount: invoices.length,
      };
    },
    enabled: !!studentId && !!profile?.tenant_id,
  });
}

// ============================================================================
// RECEIPT GENERATION
// ============================================================================

export function useGenerateReceiptPDF() {
  return useMutation({
    mutationFn: async ({ paymentId, email }: { paymentId: string; email?: string }) => {
      const { data, error } = await supabase.functions.invoke("generate-receipt-pdf", {
        body: {
          paymentId,
          email,
        },
      });

      if (error) throw error;
      return data;
    },
    onSuccess: (data) => {
      if (data?.download_url) {
        window.open(data.download_url, "_blank");
        toast.success("Receipt PDF generated successfully");
      } else if (data?.success) {
        toast.success("Receipt generated successfully");
      }
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate receipt: ${error.message}`);
    },
  });
}

export function useSendReceiptEmail() {
  return useMutation({
    mutationFn: async ({ paymentId, recipientId }: { paymentId: string; recipientId: string }) => {
      // First generate the receipt, then send via email
      const { data: receiptData, error: receiptError } = await supabase.functions.invoke("generate-receipt-pdf", {
        body: {
          paymentId,
        },
      });

      if (receiptError) throw receiptError;

      // Send email with receipt
      const { data: emailData, error: emailError } = await supabase.functions.invoke("send-email", {
        body: {
          recipientId,
          templateName: "payment_receipt",
          variables: {
            receipt_number: receiptData?.receipt?.receipt_number || "N/A",
            payment_amount: receiptData?.receipt?.amount?.toLocaleString() || "N/A",
            payment_date: receiptData?.receipt?.payment_date || new Date().toLocaleDateString(),
          },
        },
      });

      if (emailError) throw emailError;
      return emailData;
    },
    onSuccess: () => {
      toast.success("Receipt sent via email");
    },
    onError: (error: Error) => {
      toast.error(`Failed to send receipt email: ${error.message}`);
    },
  });
}

export function useGenerateInvoicePDF() {
  const { profile } = useAuth();

  return useMutation({
    mutationFn: async (invoiceId: string) => {
      if (!profile?.tenant_id) {
        throw new Error("User profile is not fully loaded");
      }

      // Fetch invoice details
      const { data: invoice, error: invoiceError } = await supabase
        .from("invoices")
        .select(`
          *,
          students (
            admission_number,
            profiles (full_name, email)
          ),
          invoice_items (*)
        `)
        .eq("id", invoiceId)
        .eq("tenant_id", profile.tenant_id)
        .single();

      if (invoiceError) throw invoiceError;
      if (!invoice) throw new Error("Invoice not found");

      // Generate PDF using edge function or client-side
      // For now, we'll use a simple approach: generate HTML and convert to PDF
      // In production, this should call an edge function
      try {
        const { data, error } = await supabase.functions.invoke("generate-pdf-report", {
          body: {
            type: "invoice",
            invoiceId: invoice.id,
          },
        });

        if (error) {
          // Fallback: generate simple PDF client-side
          const htmlContent = generateInvoiceHTML(invoice);
          const blob = new Blob([htmlContent], { type: "text/html" });
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
          return { success: true, url };
        }

        if (data?.pdfUrl) {
          window.open(data.pdfUrl, "_blank");
        } else if (data?.pdf) {
          // Base64 PDF
          const byteCharacters = atob(data.pdf);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: "application/pdf" });
          const url = URL.createObjectURL(blob);
          window.open(url, "_blank");
        }

        return data;
      } catch (err) {
        // Fallback: generate simple HTML invoice
        const htmlContent = generateInvoiceHTML(invoice);
        const blob = new Blob([htmlContent], { type: "text/html" });
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
        return { success: true, url };
      }
    },
    onSuccess: () => {
      toast.success("Invoice PDF generated successfully");
    },
    onError: (error: Error) => {
      toast.error(`Failed to generate invoice PDF: ${error.message}`);
    },
  });
}

type InvoiceItem = Database["public"]["Tables"]["invoice_items"]["Row"];

interface InvoiceForHTML extends Invoice {
  invoice_number: string;
  created_at: string;
  due_date?: string | null;
  total_amount: number;
  paid_amount: number;
  students?: {
    admission_number: string;
    profiles?: {
      full_name: string;
    } | null;
  } | null;
  invoice_items?: InvoiceItem[];
}

function generateInvoiceHTML(invoice: InvoiceForHTML): string {
  const studentName = invoice.students?.profiles?.full_name || "N/A";
  const admissionNumber = invoice.students?.admission_number || "N/A";
  const items = invoice.invoice_items || [];
  const total = invoice.total_amount || 0;
  const paid = invoice.paid_amount || 0;
  const balance = total - paid;

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Invoice ${invoice.invoice_number}</title>
  <style>
    body { font-family: Arial, sans-serif; padding: 20px; }
    .header { text-align: center; margin-bottom: 30px; }
    .invoice-info { margin-bottom: 20px; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; }
    th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
    th { background-color: #f2f2f2; }
    .total { text-align: right; font-weight: bold; }
    .footer { margin-top: 30px; text-align: center; color: #666; }
  </style>
</head>
<body>
  <div class="header">
    <h1>INVOICE</h1>
    <h2>${invoice.invoice_number}</h2>
  </div>
  <div class="invoice-info">
    <p><strong>Student:</strong> ${studentName}</p>
    <p><strong>Admission Number:</strong> ${admissionNumber}</p>
    <p><strong>Date:</strong> ${new Date(invoice.created_at).toLocaleDateString()}</p>
    ${invoice.due_date ? `<p><strong>Due Date:</strong> ${new Date(invoice.due_date).toLocaleDateString()}</p>` : ""}
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th>Amount</th>
      </tr>
    </thead>
    <tbody>
      ${items.map((item: InvoiceItem) => `
        <tr>
          <td>${item.description || "N/A"}</td>
          <td>$${Number(item.amount || 0).toLocaleString()}</td>
        </tr>
      `).join("")}
    </tbody>
    <tfoot>
      <tr>
        <td class="total">Total Amount:</td>
        <td class="total">$${total.toLocaleString()}</td>
      </tr>
      <tr>
        <td class="total">Amount Paid:</td>
        <td class="total">$${paid.toLocaleString()}</td>
      </tr>
      <tr>
        <td class="total">Balance Due:</td>
        <td class="total">$${balance.toLocaleString()}</td>
      </tr>
    </tfoot>
  </table>
  <div class="footer">
    <p>Thank you for your business!</p>
  </div>
</body>
</html>
  `;
}
