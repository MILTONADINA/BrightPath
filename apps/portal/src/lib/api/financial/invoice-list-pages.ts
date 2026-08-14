import { backendApi } from '../backend-api-client';
import { fetchAllRows, unwrapPage } from '../pagination';
import type { RawInvoiceWireRow } from './invoice-row-mapper';

export interface InvoiceListParams {
  status?: string;
  student_id?: string;
  start_date?: string;
  end_date?: string;
  term_id?: string;
  limit?: number;
  after?: string;
}

const COMPLETE_LIST_PAGE_SIZE = 100;

/**
 * Load a complete invoice list by default. An explicit limit remains a
 * deliberate one-page request for callers such as compact dashboard widgets.
 */
export async function fetchInvoiceRows(
  params?: InvoiceListParams,
): Promise<RawInvoiceWireRow[]> {
  if (params?.limit !== undefined) {
    const page = unwrapPage(
      await backendApi.get<RawInvoiceWireRow[]>('/finance/invoices', { params }),
    );
    return page.data;
  }

  return fetchAllRows<RawInvoiceWireRow>((after) =>
    backendApi.get<RawInvoiceWireRow[]>('/finance/invoices', {
      params: {
        ...params,
        limit: COMPLETE_LIST_PAGE_SIZE,
        ...(after ? { after } : {}),
      },
    })
  );
}
