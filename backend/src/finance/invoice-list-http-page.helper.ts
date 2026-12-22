import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { InvoicesQueryDto } from './dto/invoices-query.dto';
import type { InvoicesService } from './invoices.service';

/** Keep the internal generation-bound page, but publish the API section 1
 * envelope once, with traversal metadata beside (not inside) its row array. */
export async function findInvoiceHttpPage(
  invoices: Pick<InvoicesService, 'findAll'>,
  userId: string,
  query: InvoicesQueryDto,
  scope?: ActorOrganizationScope,
) {
  const page = await invoices.findAll(
    userId,
    query.student_id,
    query.status,
    {
      startDate: query.start_date,
      endDate: query.end_date,
      termId: query.term_id,
    },
    { limit: query.limit ?? 25, after: query.after },
    scope,
  );
  return {
    success: true,
    data: page.data,
    meta: {
      has_more: page.meta.hasMore,
      next_cursor: page.meta.nextCursor,
      // Compatibility for the existing portal traversal adapter during regen.
      hasMore: page.meta.hasMore,
      nextCursor: page.meta.nextCursor,
      prev_cursor: null,
      limit: page.meta.limit,
      timestamp: new Date().toISOString(),
      generation: page.meta.generation,
    },
  };
}
