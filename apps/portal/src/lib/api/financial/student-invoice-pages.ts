import { backendApi } from '../backendApi';
import { fetchAllRows } from '../pagination';

const STUDENT_INVOICE_PAGE_SIZE = 100;

/** Fetch a student's complete invoice history from bounded backend pages. */
export function fetchAllStudentInvoiceRows<T>(studentId: string): Promise<T[]> {
  return fetchAllRows<T>((after) =>
    backendApi.get<T[]>(`/finance/students/${studentId}/invoices`, {
      params: {
        limit: STUDENT_INVOICE_PAGE_SIZE,
        ...(after ? { after } : {}),
      },
    })
  );
}
