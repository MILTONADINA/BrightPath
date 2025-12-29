import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { logPaymentProcessing } from '@/lib/audit/auditLogger';
import { Database } from '@/integrations/supabase/types';
import { prodConsole } from '@/lib/production-logger';

// Use actual Supabase types
type FeeStructureRow = Database['public']['Tables']['fee_structures']['Row'];
type FeeStructureInsert = Database['public']['Tables']['fee_structures']['Insert'];

export interface Fee {
    id: string;
    name: string;
    amount: number;
    category: string;
    [key: string]: unknown;
}

export interface CreateInvoiceInput {
    invoice: {
        student_id: string;
        due_date: string;
        tenant_id: string;
        school_id: string;
        term_id?: string;
        academic_year_id: string;
    };
    items: Array<{
        description: string;
        amount: number;
        quantity: number;
        fee_id?: string;
    }>;
}

export interface RecordPaymentInput {
    invoice_id: string;
    student_id: string;
    amount: number;
    payment_method: string;
    status?: string;
    payment_reference?: string;
}

// Interface extending the actual database schema
export interface FeeStructure extends FeeStructureRow {
    description?: string; // UI convenience field (not in DB)
}

// Interface for Academic Year for selection
export interface AcademicYear {
    id: string;
    name: string;
    is_current: boolean;
}

// Fee statistics interface
export interface FeeStats {
    totalInvoiced: number;
    totalCollected: number;
    totalOutstanding: number;
    collectionRate: number;
    invoiceCount: number;
    paidInvoices: number;
    pendingInvoices: number;
    overdueInvoices: number;
}

// ============================================================================
// ACADEMIC YEARS
// ============================================================================

export function useAcademicYearsDirect() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['academic-years-direct', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            const { data, error } = await supabase
                .from('academic_years')
                .select('id, name, is_current')
                .eq('tenant_id', profile.tenant_id)
                .order('start_date', { ascending: false });
            
            if (error) {
                prodConsole.error("Error fetching academic years:", error);
                return [];
            }
            return (data || []) as AcademicYear[];
        },
        enabled: !!profile?.tenant_id,
    });
}

// ============================================================================
// FEE STRUCTURES
// ============================================================================

export function useFeeStructures() {
    const { profile } = useAuth();
    return useQuery({
        queryKey: ['fee-structures', profile?.tenant_id],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            const { data, error } = await supabase
                .from('fee_structures')
                .select('*')
                .eq('tenant_id', profile.tenant_id);
            if (error) {
                prodConsole.error("Supabase Error fetching fee_structures:", error);
                throw error;
            }
            // Add description field for UI convenience (not in DB)
            return (data || []).map(d => ({
                ...d,
                description: d.name // Use name as description fallback
            })) as FeeStructure[];
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useCreateFeeStructure() {
    const queryClient = useQueryClient();
    const { profile } = useAuth();

    return useMutation({
        mutationFn: async (data: Omit<FeeStructureInsert, 'tenant_id'>) => {
            if (!profile?.tenant_id) throw new Error("No tenant ID");
            if (!data.academic_year_id) throw new Error("Academic Year ID is required");

            const payload: FeeStructureInsert = {
                ...data,
                tenant_id: profile.tenant_id
            };

            const { data: newStructure, error } = await supabase
                .from('fee_structures')
                .insert(payload)
                .select()
                .single();
            
            if (error) throw error;
            return newStructure;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useUpdateFeeStructure() {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<FeeStructureRow> }) => {
            const { data: updated, error } = await supabase
                .from('fee_structures')
                .update(data)
                .eq('id', id)
                .select()
                .single();
            
            if (error) throw error;
            return updated;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

export function useDeleteFeeStructure() {
    const queryClient = useQueryClient();
    
    return useMutation({
        mutationFn: async (id: string) => {
            const { error } = await supabase
                .from('fee_structures')
                .delete()
                .eq('id', id);
            
            if (error) throw error;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
        }
    });
}

// Aliases for backwards compatibility
export const useFeeProfiles = useFeeStructures;
export const useCreateFeeProfile = useCreateFeeStructure;
export const useUpdateFeeProfile = useUpdateFeeStructure;
export const useDeleteFeeProfile = useDeleteFeeStructure;
export const useFees = useFeeStructures;

// ============================================================================
// FEE STATISTICS - Real Implementation
// ============================================================================

export function useFeeStats() {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['fee-stats', profile?.tenant_id],
        queryFn: async (): Promise<FeeStats> => {
            if (!profile?.tenant_id) {
                return {
                    totalInvoiced: 0,
                    totalCollected: 0,
                    totalOutstanding: 0,
                    collectionRate: 0,
                    invoiceCount: 0,
                    paidInvoices: 0,
                    pendingInvoices: 0,
                    overdueInvoices: 0,
                };
            }

            // Fetch all invoices for this tenant
            const { data: invoices, error } = await supabase
                .from('invoices')
                .select('id, total_amount, amount_paid, status, due_date')
                .eq('tenant_id', profile.tenant_id);

            if (error) {
                prodConsole.error("Error fetching invoice stats:", error);
                throw error;
            }

            const now = new Date();
            let totalInvoiced = 0;
            let totalCollected = 0;
            let paidInvoices = 0;
            let pendingInvoices = 0;
            let overdueInvoices = 0;

            (invoices || []).forEach(inv => {
                totalInvoiced += inv.total_amount || 0;
                totalCollected += inv.amount_paid || 0;

                if (inv.status === 'paid') {
                    paidInvoices++;
                } else if (inv.status === 'pending' || inv.status === 'partial') {
                    pendingInvoices++;
                    // Check if overdue
                    if (inv.due_date && new Date(inv.due_date) < now) {
                        overdueInvoices++;
                    }
                }
            });

            const totalOutstanding = totalInvoiced - totalCollected;
            const collectionRate = totalInvoiced > 0 ? (totalCollected / totalInvoiced) * 100 : 0;

            return {
                totalInvoiced,
                totalCollected,
                totalOutstanding,
                collectionRate: Math.round(collectionRate * 100) / 100,
                invoiceCount: invoices?.length || 0,
                paidInvoices,
                pendingInvoices,
                overdueInvoices,
            };
        },
        enabled: !!profile?.tenant_id,
    });
}

// ============================================================================
// INVOICES
// ============================================================================

export function useCreateInvoice() {
    const queryClient = useQueryClient();
    const { profile, user } = useAuth();

    return useMutation({
        mutationFn: async (input: CreateInvoiceInput) => {
            const { invoice, items } = input;

            if (!profile?.tenant_id || !user?.id) {
                throw new Error("User not authenticated");
            }

            // Calculate total from items
            const totalAmount = items.reduce((sum, item) => sum + (item.amount * item.quantity), 0);

            // Generate invoice number
            const invoiceNumber = `INV-${Date.now()}`;

            // Create invoice with correct schema
            const { data: invoiceData, error: invoiceError } = await supabase
                .from('invoices')
                .insert({
                    student_id: invoice.student_id,
                    due_date: invoice.due_date,
                    tenant_id: profile.tenant_id,
                    organization_id: invoice.school_id,
                    term_id: invoice.term_id,
                    academic_year_id: invoice.academic_year_id,
                    total_amount: totalAmount,
                    subtotal: totalAmount,
                    amount_paid: 0,
                    balance: totalAmount,
                    status: 'pending',
                    invoice_number: invoiceNumber,
                    issue_date: new Date().toISOString().split('T')[0],
                    created_by: user.id,
                })
                .select('id, total_amount, invoice_number')
                .maybeSingle();

            if (invoiceError || !invoiceData) {
                throw new Error(invoiceError?.message || 'Failed to create invoice');
            }

            // Create invoice items with correct schema
            const invoiceItems = items.map(item => ({
                invoice_id: invoiceData.id,
                description: item.description,
                unit_price: item.amount,
                quantity: item.quantity,
                fee_structure_id: item.fee_id,
                tenant_id: profile.tenant_id,
            }));

            const { error: itemsError } = await supabase
                .from('invoice_items')
                .insert(invoiceItems);

            if (itemsError) {
                // Rollback invoice creation
                await supabase
                    .from('invoices')
                    .delete()
                    .eq('id', invoiceData.id)
                    .eq('tenant_id', profile.tenant_id);
                throw new Error(itemsError.message);
            }

            return invoiceData;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
        },
    });
}

export function useInvoice(id: string) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['invoice', id, profile?.tenant_id],
        queryFn: async () => {
            if (!id || !profile?.tenant_id) return null;
            
            const { data, error } = await supabase
                .from('invoices')
                .select(`
                    *,
                    students(id, first_name, last_name, admission_number),
                    invoice_items(id, description, unit_price, quantity, fee_structure_id)
                `)
                .eq('id', id)
                .eq('tenant_id', profile.tenant_id)
                .maybeSingle();
            
            if (error) {
                prodConsole.error("Error fetching invoice:", error);
                throw error;
            }
            
            return data;
        },
        enabled: !!id && !!profile?.tenant_id,
    });
}

export function useInvoices(filters?: { status?: string; student_id?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['invoices', profile?.tenant_id, filters],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            
            let query = supabase
                .from('invoices')
                .select(`
                    *,
                    students(id, first_name, last_name, admission_number)
                `)
                .eq('tenant_id', profile.tenant_id)
                .order('created_at', { ascending: false });
            
            if (filters?.status) {
                query = query.eq('status', filters.status);
            }
            if (filters?.student_id) {
                query = query.eq('student_id', filters.student_id);
            }
            
            const { data, error } = await query;
            
            if (error) {
                prodConsole.error("Error fetching invoices:", error);
                throw error;
            }
            
            return data || [];
        },
        enabled: !!profile?.tenant_id,
    });
}

// ============================================================================
// PAYMENTS
// ============================================================================

export function usePayments(filters?: { invoice_id?: string; payment_method?: string }) {
    const { profile } = useAuth();
    
    return useQuery({
        queryKey: ['payments', profile?.tenant_id, filters],
        queryFn: async () => {
            if (!profile?.tenant_id) return [];
            
            let query = supabase
                .from('payments')
                .select(`
                    *,
                    invoices(id, invoice_number, student_id),
                    students(first_name, last_name)
                `)
                .eq('tenant_id', profile.tenant_id)
                .order('created_at', { ascending: false });
            
            if (filters?.invoice_id) {
                query = query.eq('invoice_id', filters.invoice_id);
            }
            if (filters?.payment_method) {
                query = query.eq('payment_method', filters.payment_method);
            }
            
            const { data, error } = await query;
            
            if (error) {
                prodConsole.error("Error fetching payments:", error);
                throw error;
            }
            
            return data || [];
        },
        enabled: !!profile?.tenant_id,
    });
}

export function useRecordPayment() {
    const queryClient = useQueryClient();
    const { profile, user } = useAuth();

    return useMutation({
        mutationFn: async (input: RecordPaymentInput) => {
            const { invoice_id, student_id, amount, payment_method, status = 'completed', payment_reference } = input;

            if (!profile?.tenant_id) {
                throw new Error("No tenant context");
            }

            // Check for idempotency if reference provided
            if (payment_reference) {
                const { data: existingPayment } = await supabase
                    .from('payments')
                    .select('id')
                    .eq('payment_reference', payment_reference)
                    .maybeSingle();

                if (existingPayment) {
                    throw new Error('Payment with this reference already exists');
                }
            }

            // Fetch invoice for validation
            const { data: invoice, error: invoiceError } = await supabase
                .from('invoices')
                .select('id, total_amount, amount_paid, tenant_id')
                .eq('id', invoice_id)
                .maybeSingle();

            if (invoiceError || !invoice) {
                throw new Error('Invoice not found');
            }

            // Validate payment amount
            const remainingBalance = invoice.total_amount - (invoice.amount_paid || 0);
            if (amount > remainingBalance) {
                throw new Error(`Payment amount (${amount}) would exceed remaining balance (${remainingBalance})`);
            }

            // Generate receipt number
            const receiptNumber = `RCP-${Date.now()}`;

            // Record payment with correct schema
            const { data: payment, error: paymentError } = await supabase
                .from('payments')
                .insert({
                    invoice_id,
                    student_id,
                    amount,
                    payment_method,
                    status,
                    payment_reference,
                    payment_date: new Date().toISOString().split('T')[0],
                    receipt_number: receiptNumber,
                    tenant_id: profile.tenant_id,
                    processed_by: user?.id,
                })
                .select()
                .maybeSingle();

            if (paymentError) {
                throw new Error(paymentError.message);
            }

            // Update invoice amount_paid and balance
            const newAmountPaid = (invoice.amount_paid || 0) + amount;
            const newBalance = invoice.total_amount - newAmountPaid;
            const newStatus = newBalance <= 0 ? 'paid' : 'partial';

            await supabase
                .from('invoices')
                .update({
                    amount_paid: newAmountPaid,
                    balance: newBalance,
                    status: newStatus,
                })
                .eq('id', invoice_id)
                .eq('tenant_id', invoice.tenant_id);

            // Log audit event
            if (profile && payment) {
                await logPaymentProcessing(
                    payment.id,
                    invoice_id,
                    amount,
                    payment_method
                );
            }

            return payment;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['fee-stats'] });
        },
    });
}

// ============================================================================
// RECEIPT EMAIL - Uses existing edge functions
// ============================================================================

export function useSendReceiptEmail() {
    return useMutation({
        mutationFn: async ({ paymentId, email }: { paymentId: string; email: string }) => {
            // First generate the receipt PDF
            const { data: pdfData, error: pdfError } = await supabase.functions.invoke('generate-receipt-pdf', {
                body: { paymentId }
            });
            
            if (pdfError) {
                prodConsole.error("Error generating receipt PDF:", pdfError);
                throw new Error('Failed to generate receipt PDF');
            }

            // Then send the email with the PDF attachment
            const { data, error } = await supabase.functions.invoke('send-email', {
                body: { 
                    to: email,
                    subject: 'Your Payment Receipt',
                    html: `<p>Thank you for your payment. Please find your receipt attached.</p>`,
                    attachments: pdfData?.pdfUrl ? [{ 
                        filename: 'receipt.pdf',
                        path: pdfData.pdfUrl 
                    }] : undefined
                }
            });
            
            if (error) {
                prodConsole.error("Error sending receipt email:", error);
                throw error;
            }
            return data;
        },
    });
}

// Re-export PDF generation hook for backwards compatibility
export { useGenerateReceiptPDF } from './use-pdf';
