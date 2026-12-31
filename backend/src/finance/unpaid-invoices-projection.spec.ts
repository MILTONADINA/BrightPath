import { firstValueFrom, of } from 'rxjs';
import type { ExecutionContext } from '@nestjs/common';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import {
  projectResponse,
  RESPONSE_DTO_KEY,
} from '../common/validation/response-projection';
import { StudentOutstandingInvoicePageResponseDto } from './dto/student-outstanding-invoice-page-response.dto';
import { FinanceStudentUnpaidInvoicesController } from './finance-student-unpaid-invoices.controller';

/**
 * B1231: the outstanding-invoice page returns exactly its response DTO
 * (Feature 53 projection), so the stored invoice row's other columns and the
 * joined learner never travel, and the fields both portal readers use do.
 */
describe('outstanding invoice page projection', () => {
  const handler = (name: string) =>
    Object.getOwnPropertyDescriptor(
      FinanceStudentUnpaidInvoicesController.prototype,
      name,
    )?.value as object;

  it('is the response DTO of the route', () => {
    expect(
      Reflect.getMetadata(
        RESPONSE_DTO_KEY,
        handler('getStudentUnpaidInvoices'),
      ),
    ).toBe(StudentOutstandingInvoicePageResponseDto);
  });

  it('keeps the declared fields and drops every other column', () => {
    const row = {
      id: 'i-1',
      invoice_number: 'INV-1',
      total_amount: '100.00',
      balance: '40.00',
      amount_paid: '60.00',
      currency: 'KES',
      due_date: '2026-01-31T00:00:00.000Z',
      status: 'partial',
    };
    const meta = { total: 1, limit: 100, hasMore: false, nextCursor: null };
    expect(
      projectResponse(StudentOutstandingInvoicePageResponseDto, {
        data: [{ ...row, tenant_id: 't', students: { first_name: 'x' } }],
        meta,
        pagination: 'LIVE_KEYSET',
      }),
    ).toStrictEqual({ data: [row], meta, pagination: 'LIVE_KEYSET' });
  });

  it('keeps the pagination mode through the global response envelope', async () => {
    const page = {
      data: [],
      meta: { total: 0, limit: 100, hasMore: false, nextCursor: null },
      pagination: 'LIVE_KEYSET',
    };
    const context = {
      getHandler: () => handler('getStudentUnpaidInvoices'),
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', headers: {} }),
        getResponse: () => ({ statusCode: 200 }),
      }),
    } as ExecutionContext;
    const body = await firstValueFrom(
      new ResponseInterceptor().intercept(context, {
        handle: () => of(page),
      }),
    );
    expect(body).toMatchObject({ success: true, data: page });
  });
});
