import { DECORATORS } from '@nestjs/swagger';
import { ImportHistoryItemDto } from './import-history-item.dto';
import { ImportHistoryQueryDto } from './import-history-query.dto';

type PropertyMeta = { type?: unknown; nullable?: boolean };

const property = (dto: { prototype: object }, field: string) =>
  Reflect.getMetadata(
    DECORATORS.API_MODEL_PROPERTIES,
    dto.prototype,
    field,
  ) as PropertyMeta;

// Nullable unions (string | null, number | null) reflect as Object unless the
// Swagger type is explicit; Object exports as `type: object` in openapi.json.
describe('import-history Swagger scalar types', () => {
  it.each(['file_name'])(
    'ImportHistoryItemDto.%s publishes a String type, nullable',
    (field) => {
      const meta = property(ImportHistoryItemDto, field);
      expect(meta.type).toBe(String);
      expect(meta.nullable).toBe(true);
    },
  );

  it.each(['records_total', 'records_success', 'records_failed'])(
    'ImportHistoryItemDto.%s publishes an integer type, nullable',
    (field) => {
      const meta = property(ImportHistoryItemDto, field);
      expect(meta.type).toBe('integer');
      expect(meta.nullable).toBe(true);
    },
  );

  it.each(['page', 'limit'])(
    'ImportHistoryQueryDto.%s publishes an integer type, not Object',
    (field) => {
      expect(property(ImportHistoryQueryDto, field).type).toBe('integer');
    },
  );
});
