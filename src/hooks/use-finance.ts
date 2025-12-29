import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { backendApi } from '@/lib/backend-api';
import { toast } from 'sonner';

// Basic types needed for relations
interface Profile {
    full_name: string;
}

interface Student {
    id: string;
    admission_number: string;
    profiles: Profile;
}

interface GradeLevel {
    id: string;
    name: string;
}

export interface InvoiceItem {
    id: string;
    description: string;
    quantity: number;
    unit_price: number;
    amount: number;
    fee_profile_id?: string;
}

export interface InvoiceItemInput {
    description: string;
    amount: number;
    fee_profile_id?: string;
    quantity?: number;
    unit_price?: number;
}

export interface Invoice {
    id: string;
    student_id: string;
    invoice_number: string;
    amount: number; // This might be total_amount in DB? Check service.
    // In backend service it seems to map to 'invoices' model.
    // Prisma model usually has `total_amount` or `amount`. 
    // Checking InvoicesTable it uses `total_amount`.
    // Checking previous step, InvoicesService creates with `data`.
    // Let's assume the Prisma model has `total_amount` and `paid_amount` based on InvoicesTable usage.
    // I should check the Prisma schema or derived types, but for now I will trust the component usage.
    total_amount: number;
    paid_amount: number;
    due_date: string;
    status: 'pending' | 'paid' | 'overdue' | 'cancelled';
    description?: string;
    created_at: string;
    updated_at: string;
    students?: Student;
    invoice_items?: InvoiceItem[];
}

export interface Payment {
    id: string;
    invoice_id: string | null;
    amount: number;
    payment_date: string;
    payment_method: string;
    payment_reference?: string;
    receipt_number: string;
    status: string;
    created_at: string;
    updated_at: string;
    students?: Student;
    invoices?: Invoice;
}

export interface FeeStructure {
    id: string;
    name: string;
    amount: number;
    category: 'tuition' | 'boarding' | 'transport' | 'activity' | 'exam' | 'uniform' | 'books' | 'lunch' | 'miscellaneous';
    frequency: 'one_time' | 'per_term' | 'per_semester' | 'annual' | 'monthly';
    grade_level_id?: string;
    academic_year_id?: string;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    grade_levels?: GradeLevel;
}

export interface CreateInvoiceInput {
    student_id: string;
    invoice_number: string;
    total_amount: number; // Changed from amount to match
    due_date: string;
    status?: 'pending' | 'paid' | 'overdue' | 'cancelled';
    description?: string;
    items?: InvoiceItemInput[];
    school_id?: string;
    term_id?: string;
}

export interface CreatePaymentInput {
    invoice_id: string;
    amount: number;
    payment_date: string;
    method?: string;
    reference_number?: string;
}

export interface CreateFeeStructureInput {
    name: string;
    amount: number;
    category: 'tuition' | 'boarding' | 'transport' | 'activity' | 'exam' | 'uniform' | 'books' | 'lunch' | 'miscellaneous';
    frequency: 'one_time' | 'per_term' | 'per_semester' | 'annual' | 'monthly';
    grade_level_id?: string;
    academic_year_id?: string;
    is_active?: boolean;
}

// Invoices Hook
export function useInvoices(filters?: { student_id?: string; status?: string }) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['invoices', filters],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (filters?.student_id) params.append('student_id', filters.student_id);
            if (filters?.status) params.append('status', filters.status);

            const response = await backendApi.get<Invoice[]>(`/finance/invoices?${params.toString()}`);
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreateInvoiceInput) => {
            const response = await backendApi.post<Invoice>('/finance/invoices', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            toast.success('Invoice created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create invoice: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateInvoiceInput> }) => {
            const response = await backendApi.patch<Invoice>(`/finance/invoices/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            toast.success('Invoice updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update invoice: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/finance/invoices/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            toast.success('Invoice deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete invoice: ${error.message}`);
        },
    });

    return {
        invoices: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        createInvoice: createMutation.mutate,
        updateInvoice: updateMutation.mutate,
        deleteInvoice: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}

// Payments Hook
export function usePayments(filters?: { student_id?: string; status?: string; method?: string }) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['payments', filters],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (filters?.student_id) params.append('student_id', filters.student_id);
            if (filters?.status) params.append('status', filters.status);
            if (filters?.method) params.append('method', filters.method);

            const response = await backendApi.get<Payment[]>(`/finance/payments?${params.toString()}`);
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreatePaymentInput) => {
            const response = await backendApi.post<Payment>('/finance/payments', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            toast.success('Payment recorded successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to record payment: ${error.message}`);
        },
    });

    return {
        payments: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        recordPayment: createMutation.mutate,
        isRecording: createMutation.isPending,
    };
}

// Fee Structures Hook
export function useFeeStructures(filters?: { academic_year_id?: string }) {
    const queryClient = useQueryClient();

    const query = useQuery({
        queryKey: ['fee-structures', filters],
        queryFn: async () => {
            const params = new URLSearchParams();
            if (filters?.academic_year_id) params.append('academic_year_id', filters.academic_year_id);

            const response = await backendApi.get<FeeStructure[]>(`/finance/fee-structures?${params.toString()}`);
            return response.data;
        },
    });

    const createMutation = useMutation({
        mutationFn: async (data: CreateFeeStructureInput) => {
            const response = await backendApi.post<FeeStructure>('/finance/fee-structures', data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
            toast.success('Fee structure created successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to create fee structure: ${error.message}`);
        },
    });

    const updateMutation = useMutation({
        mutationFn: async ({ id, data }: { id: string; data: Partial<CreateFeeStructureInput> }) => {
            const response = await backendApi.patch<FeeStructure>(`/finance/fee-structures/${id}`, data);
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
            toast.success('Fee structure updated successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to update fee structure: ${error.message}`);
        },
    });

    const deleteMutation = useMutation({
        mutationFn: async (id: string) => {
            await backendApi.delete(`/finance/fee-structures/${id}`);
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
            toast.success('Fee structure deleted successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to delete fee structure: ${error.message}`);
        },
    });

    return {
        feeStructures: Array.isArray(query.data) ? query.data : [],
        isLoading: query.isLoading,
        createFeeStructure: createMutation.mutate,
        updateFeeStructure: updateMutation.mutate,
        deleteFeeStructure: deleteMutation.mutate,
        isCreating: createMutation.isPending,
        isUpdating: updateMutation.isPending,
        isDeleting: deleteMutation.isPending,
    };
}

// Alias for compatibility with legacy components
export const useFeeProfiles = useFeeStructures;

// Finance Stats Hook
export function useFinanceStats() {
    return useQuery({
        queryKey: ['finance-stats'],
        queryFn: async () => {
            const response = await backendApi.get<{
                totalInvoiced: number;
                totalCollected: number;
                totalPending: number;
                totalInvoices: number;
                paidCount: number;
                pendingCount: number;
            }>('/finance/stats');
            return response.data;
        },
    });
}

// Reconciliation Hook
export function useReconcilePayment() {
    const queryClient = useQueryClient();

    return useMutation({
        mutationFn: async ({ paymentId, receiptNumber }: { paymentId: string; receiptNumber: string }) => {
            const response = await backendApi.post(`/finance/payments/${paymentId}/reconcile`, { receiptNumber });
            return response.data;
        },
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['payments'] });
            queryClient.invalidateQueries({ queryKey: ['invoices'] });
            queryClient.invalidateQueries({ queryKey: ['finance-stats'] });
            toast.success('Payment reconciled successfully');
        },
        onError: (error: Error) => {
            toast.error(`Failed to reconcile payment: ${error.message}`);
        },
    });
}

// Recent Items Hooks (Wrappers for now)
export function useRecentInvoices(limit: number = 5) {
    const { invoices, isLoading, ...rest } = useInvoices();
    // Assuming backend returns sorted by created_at desc, if not we sort here
    // InvoicesService.findAll orders by issue_date desc.
    const data = invoices?.slice(0, limit);
    return { data, isLoading, ...rest };
}

export function useRecentPayments(limit: number = 5) {
    const { payments, isLoading, ...rest } = usePayments();
    // PaymentsService.findAll orders by payment_date desc.
    const data = payments?.slice(0, limit);
    return { data, isLoading, ...rest };
}

// Student Fee Summary Hook (Aggregated from Invoices)
export function useStudentFeeSummary(studentId: string) {
    const { invoices, isLoading } = useInvoices({ student_id: studentId });

    // Ensure invoices is an array before processing
    // This prevents "invoices.reduce is not a function" errors when API fails
    if (!studentId || isLoading || !invoices || !Array.isArray(invoices)) {
        return {
            totalOutstanding: 0,
            totalPaid: 0,
            totalInvoiced: 0,
            invoiceCount: 0,
            isLoading,
        };
    }

    const totalInvoiced = invoices.reduce((sum, inv) => sum + (inv.total_amount || 0), 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + (inv.paid_amount || 0), 0);
    const totalOutstanding = totalInvoiced - totalPaid;

    return {
        totalOutstanding,
        totalPaid,
        totalInvoiced,
        invoiceCount: invoices.length,
        isLoading,
    };
}

