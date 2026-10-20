import { PaginationQueryDto } from '../../common/dto/pagination.dto';

/**
 * GET /admin/import-history paging (INV-TRUTH-022): validated `limit` (1-100)
 * and `page`; a malformed value is a 400, never a silent default.
 */
export class ImportHistoryQueryDto extends PaginationQueryDto {}
