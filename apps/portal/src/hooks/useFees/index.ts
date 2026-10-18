/**
 * Fees hooks (barrel)
 */

// Re-export finance dashboard hooks for backwards compatibility
export { useFinanceStats, useRecentInvoices, useRecentPayments } from '../useFinance';
export { useStudentFeeSummaryDashboard as useStudentFeeSummary } from '../useStudents';
// Re-export PDF generation hook for backwards compatibility
export { useGenerateReceiptPDF } from '../usePdf';

export type {
    Fee,
    CreateInvoiceInput,
    InvoiceItemInput,
    RecordPaymentInput,
    FeeStructure,
    AcademicYear,
    FeeStats,
} from './types';
export type { Payment } from '@/lib/api/financial';

export {
    useAcademicYearsDirect,
    useFeeStructures,
    useCreateFeeStructure,
    useUpdateFeeStructure,
    useDeleteFeeStructure,
    useFeeProfiles,
    useCreateFeeProfile,
    useUpdateFeeProfile,
    useDeleteFeeProfile,
    useFees,
    useFeeStats,
} from './fee-structures';

export {
    useReconcilePayment,
    useCreateInvoice,
    useInvoice,
    useInvoices,
    useDeleteInvoice,
    usePayments,
    useRecordPayment,
    useSendReceiptEmail,
} from './invoices-payments';

export {
    useFinanceExportInvoices,
    useFinanceExportPayments,
    useStudentStatement,
    useStudentsForStatements,
} from './exports-statements';
