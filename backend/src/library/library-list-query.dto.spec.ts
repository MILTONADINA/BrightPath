import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { DECORATORS } from '@nestjs/swagger';
import {
  ListLegacyLibraryBorrowingsQueryDto,
  ListLegacyLibraryFinesQueryDto,
} from './dto/library-list-query.dto';
import {
  LibraryBorrowerType,
  LibraryBorrowingStatus,
  LibraryFineStatus,
} from './library-query.enums';

/**
 * The legacy list filters are enum-validated by the query DTOs (they replaced
 * the controller's inline ParseEnumPipe) and publish the same enums.
 */
describe('library list query enums', () => {
  const invalid = async (cls: any, plain: Record<string, unknown>) =>
    (await validate(plainToInstance(cls, plain))).map((e) => e.property);

  it('rejects a borrowerType or status outside the published enums', async () => {
    expect(
      await invalid(ListLegacyLibraryBorrowingsQueryDto, {
        borrowerType: 'invented',
        status: 'invented',
      }),
    ).toEqual(['borrowerType', 'status']);
    expect(
      await invalid(ListLegacyLibraryFinesQueryDto, { status: 'invented' }),
    ).toEqual(['status']);
  });

  it('accepts every published value and an omitted filter', async () => {
    for (const borrowerType of Object.values(LibraryBorrowerType)) {
      for (const status of Object.values(LibraryBorrowingStatus)) {
        expect(
          await invalid(ListLegacyLibraryBorrowingsQueryDto, {
            borrowerType,
            status,
          }),
        ).toEqual([]);
      }
    }
    for (const status of Object.values(LibraryFineStatus)) {
      expect(await invalid(ListLegacyLibraryFinesQueryDto, { status })).toEqual(
        [],
      );
    }
    expect(await invalid(ListLegacyLibraryBorrowingsQueryDto, {})).toEqual([]);
  });

  it('publishes the same enums that are enforced at runtime', () => {
    const published = (cls: any, property: string) =>
      Reflect.getMetadata(
        DECORATORS.API_MODEL_PROPERTIES,
        cls.prototype,
        property,
      ).enum;
    expect(
      published(ListLegacyLibraryBorrowingsQueryDto, 'borrowerType'),
    ).toEqual(Object.values(LibraryBorrowerType));
    expect(published(ListLegacyLibraryBorrowingsQueryDto, 'status')).toEqual(
      Object.values(LibraryBorrowingStatus),
    );
    expect(published(ListLegacyLibraryFinesQueryDto, 'status')).toEqual(
      Object.values(LibraryFineStatus),
    );
  });
});
