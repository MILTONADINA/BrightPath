import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBookDto } from './dto/library.dto';
import { LibraryFineObligationDto } from './dto/library-fine-obligation-response.dto';
import {
  LibraryBookResponseDto,
  LibraryBorrowingResponseDto,
  LibraryFineResponseDto,
} from './dto/library-money-response.dto';
import {
  LibraryAllocationReadDto,
  LibraryCustodyTransitionDto,
  LibraryDeskLoanDto,
  LibraryFineAppealReadDto,
  LibraryFineObligationReadDto,
  LibraryLossRecordDto,
  LibraryLossVersionDto,
} from './dto/library-reads-response.dto';

/**
 * features/feature-23 FR-006 (BP-GLOBAL-AC-008, and the BP-GLOBAL-AC-009 wording
 * clause it names). The screens themselves are portal surfaces (MUI v7, WCAG 2.2 AA
 * states, keyboard and screen-reader behaviour, contrast, 48px targets) and are not
 * reachable from backend/src, so the row is NOT_PROVEN here. What this spec does
 * assert is the half the backend owns: the contract those screens render carries no
 * host-locale formatting — money is an exact decimal/minor-unit STRING with an ISO
 * 4217 currency, timestamps are ISO date-times, and the transport accepts no JSON
 * number for a decimal column.
 */

type SwaggerProperty = {
  type?: unknown;
  pattern?: string;
  format?: string;
  description?: string;
  minLength?: number;
  maxLength?: number;
};

/** The @ApiProperty metadata of one field: the published contract the screen reads. */
function property(
  dto: { prototype: object },
  name: string,
): SwaggerProperty | undefined {
  return Reflect.getMetadata(
    'swagger/apiModelProperties',
    dto.prototype,
    name,
  ) as SwaggerProperty | undefined;
}

const MONEY_DECIMAL = '^\\d+\\.\\d{2}$';

const contractFields = (dto: { prototype: object }): string[] =>
  (
    Reflect.getMetadata(
      'swagger/apiModelPropertiesArray',
      dto.prototype,
    ) as string[]
  ).map((entry) => entry.replace(/^:/, ''));

describe('feature-23 library screen contract', () => {
  it('BP-GLOBAL-AC-008 and BP-GLOBAL-AC-009 FR-006 NOT_PROVEN (WCAG 2.2 AA screen states, keyboard operation, screen-reader names, MUI v7 styling and the recorded accessibility pass are portal surfaces outside backend/src): the library contract those screens render is data-only and locale-neutral — money is an exact decimal or minor-unit string with an ISO currency, never a JSON number or host-formatted label, and every timestamp is an ISO date-time', async () => {
    // Money stays an exact string on the response DTOs the library screens read.
    // A JSON number would be parsed through IEEE-754 before any client can format
    // it, which is the Western-format/locale assumption AC-009 forbids.
    for (const [dto, field] of [
      [LibraryBookResponseDto, 'purchase_price'],
      [LibraryBorrowingResponseDto, 'fine_amount'],
      [LibraryFineResponseDto, 'amount'],
    ] as const) {
      expect({ field, ...property(dto, field) }).toMatchObject({
        field,
        pattern: MONEY_DECIMAL,
      });
      expect({ field, type: property(dto, field)?.type }).toEqual({
        field,
        type: String,
      });
    }

    // The obligation fact the fine screen shows is exact minor units plus one
    // ISO 4217 currency code and a bound policy version: no formatted amount.
    expect(property(LibraryFineObligationDto, 'amount_minor')).toMatchObject({
      pattern: '^[1-9]\\d*$',
    });
    expect(property(LibraryFineObligationDto, 'currency')).toMatchObject({
      minLength: 3,
      maxLength: 3,
    });
    expect(property(LibraryFineObligationDto, 'amount_minor')?.type).toBe(
      String,
    );

    // Every timestamp field the screens render is an ISO date-time string, so the
    // client (not the server) decides how a date is displayed.
    for (const [dto, field] of [
      [LibraryBookResponseDto, 'created_at'],
      [LibraryBookResponseDto, 'updated_at'],
      [LibraryBorrowingResponseDto, 'borrowed_date'],
      [LibraryBorrowingResponseDto, 'due_date'],
    ] as const) {
      expect({ field, ...property(dto, field) }).toMatchObject({
        field,
        format: 'date-time',
      });
    }

    // No screen contract field is a pre-formatted display string.
    for (const dto of [
      LibraryBookResponseDto,
      LibraryBorrowingResponseDto,
      LibraryFineResponseDto,
    ]) {
      expect(
        contractFields(dto).filter((name) =>
          /^(formatted|display|localised|localized)_/.test(name),
        ),
      ).toEqual([]);
    }

    // The write transport mirrors that: a decimal column accepts only the exact
    // decimal string, and a raw JSON number is refused before any handler runs.
    const base = {
      organization_id: '11111111-2222-4333-8444-555555555555',
      title: 'Introduction to Algorithms',
      category: 'textbook',
    };
    const moneyErrors = async (value: unknown) =>
      (
        await validate(
          plainToInstance(CreateBookDto, { ...base, purchase_price: value }),
        )
      ).filter((error) => error.property === 'purchase_price');
    expect(await moneyErrors(12.5)).not.toHaveLength(0);
    expect(await moneyErrors('12.50')).toHaveLength(0);
  });

  it('BP-GLOBAL-AC-008 FR-006 NOT_PROVEN (WCAG 2.2 AA screen states, keyboard operation, screen-reader names and MUI v7 styling are portal surfaces outside backend/src; see the sibling title): the paged read contracts behind the desk, fines, appeals, loss and custody screens publish money as an exact string beside its own currency and every day or instant as an ISO date or date-time, with no pre-formatted display field', () => {
    // Every exact-money field on a read page: a string with the exact decimal
    // pattern, so no client parses it through a float or a host number format.
    for (const [dto, field] of [
      [LibraryFineObligationReadDto, 'amount'],
      [LibraryFineObligationReadDto, 'remaining_headroom'],
      [LibraryFineAppealReadDto, 'disputed_amount'],
    ] as const) {
      expect({ field, ...property(dto, field) }).toMatchObject({
        field,
        pattern: MONEY_DECIMAL,
      });
      expect({ field, type: property(dto, field)?.type }).toEqual({
        field,
        type: String,
      });
    }
    // The amount travels with its own ISO 4217 code, never a symbol or default.
    expect(property(LibraryFineObligationReadDto, 'currency')).toMatchObject({
      minLength: 3,
      maxLength: 3,
    });
    expect(property(LibraryFineAppealReadDto, 'currency')?.type).toBe(String);

    // School-local calendar days are ISO dates; instants are ISO date-times.
    // Neither is a host-ordered "dd/mm" or "mm/dd" label.
    for (const [dto, field, format] of [
      [LibraryFineAppealReadDto, 'filed_on', 'date'],
      [LibraryFineAppealReadDto, 'decided_on', 'date'],
      [LibraryFineAppealReadDto, 'appeal_window_ends_on', 'date'],
      [LibraryDeskLoanDto, 'borrowed_date', 'date'],
      [LibraryDeskLoanDto, 'due_date', 'date'],
      [LibraryDeskLoanDto, 'returned_date', 'date'],
      [LibraryDeskLoanDto, 'created_at', 'date-time'],
      [LibraryAllocationReadDto, 'expiry_date', 'date-time'],
      [LibraryCustodyTransitionDto, 'created_at', 'date-time'],
      [LibraryLossVersionDto, 'created_at', 'date-time'],
      [LibraryFineObligationReadDto, 'created_at', 'date-time'],
    ] as const) {
      expect({ field, format: property(dto, field)?.format }).toEqual({
        field,
        format,
      });
    }

    for (const dto of [
      LibraryFineObligationReadDto,
      LibraryFineAppealReadDto,
      LibraryDeskLoanDto,
      LibraryAllocationReadDto,
      LibraryCustodyTransitionDto,
      LibraryLossVersionDto,
      LibraryLossRecordDto,
    ]) {
      expect(
        contractFields(dto).filter((name) =>
          /^(formatted|display|localised|localized)_/.test(name),
        ),
      ).toEqual([]);
    }
  });
});
