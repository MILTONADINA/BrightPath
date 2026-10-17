import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ChangeLibraryLicenceDto,
  CommitLibraryLoanDto,
  CreateReservationDto,
  RetireLibraryCopyDto,
  ReviewLibraryLossDto,
  ReviseLibraryTitleDto,
} from './library.dto';

const ID = '11111111-2222-4333-8444-555555555555';
const cases: Array<
  [
    string,
    new () => { expected_version?: number },
    Record<string, unknown>,
    boolean,
  ]
> = [
  ['title revision', ReviseLibraryTitleDto, { intent_id: ID }, true],
  [
    'copy retirement',
    RetireLibraryCopyDto,
    { intent_id: ID, reason: 'Damaged' },
    true,
  ],
  ['licence change', ChangeLibraryLicenceDto, { intent_id: ID }, true],
  [
    'reservation',
    CreateReservationDto,
    {
      intent_id: ID,
      target_kind: 'COPY',
      target_id: ID,
      expires_at: '2026-10-30T12:00:00Z',
    },
    false,
  ],
  [
    'loan',
    CommitLibraryLoanDto,
    {
      intent_id: ID,
      copy_id: ID,
      borrower_type: 'student',
      borrower_id: ID,
      due_on: '2026-10-30',
    },
    false,
  ],
  [
    'loss review',
    ReviewLibraryLossDto,
    {
      intent_id: ID,
      decision: 'CONFIRM',
      notes: 'Reviewed',
    },
    true,
  ],
];

describe.each(cases)(
  '%s expected_version int4 bounds',
  (_name, dtoType, base, required) => {
    it.each([1, 2147483647])(
      'accepts boundary %p',
      async (expected_version) => {
        expect(
          await validate(
            plainToInstance(dtoType, { ...base, expected_version }),
          ),
        ).toHaveLength(0);
      },
    );

    it.each([2147483648, Number.MAX_SAFE_INTEGER, 0, -1, 1.5, '1'])(
      'rejects %p',
      async (expected_version) => {
        const errors = await validate(
          plainToInstance(dtoType, { ...base, expected_version }),
        );
        expect(
          errors.some((error) => error.property === 'expected_version'),
        ).toBe(true);
        if (
          typeof expected_version === 'number' &&
          expected_version > 2147483647
        ) {
          expect(
            errors.find((error) => error.property === 'expected_version')
              ?.constraints,
          ).toHaveProperty('max');
        }
      },
    );

    it('preserves required versus optional omission', async () => {
      const errors = await validate(plainToInstance(dtoType, base));
      expect(
        errors.some((error) => error.property === 'expected_version'),
      ).toBe(required);
    });
  },
);
