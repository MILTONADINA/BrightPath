import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateExeatRequestDto } from '../../boarding/dto/boarding.dto';
import { CreateGuardianDto } from '../../guardians/dto/create-guardian.dto';
import { UpdateStaffDto } from '../../staff/dto/update-staff.dto';
import { CreateStudentDto } from '../../students/dto/create-student.dto';
import { ImportStudentRecordDto } from '../../students/dto/import-student-record.dto';
import { addressLines } from './family-label.decorator';

type Ctor = new () => object;

async function errorsFor(
  dto: Ctor,
  field: string,
  value: unknown,
): Promise<string[]> {
  const instance = plainToInstance(dto, { [field]: value });
  const errors = await validate(instance, { skipMissingProperties: true });
  const hit = errors.find((e) => e.property === field);
  return hit ? Object.keys(hit.constraints ?? {}) : [];
}

const LABEL_FIELDS: ReadonlyArray<[string, Ctor, string]> = [
  ['CreateStudentDto', CreateStudentDto, 'guardian_relationship'],
  ['ImportStudentRecordDto', ImportStudentRecordDto, 'guardian_relationship'],
  ['UpdateStaffDto', UpdateStaffDto, 'emergency_contact_relationship'],
  [
    'CreateExeatRequestDto',
    CreateExeatRequestDto,
    'pickup_person_relationship',
  ],
];

describe('FR-016 family labels and free-form addresses stay valid (BP-UX-PLAIN-CONTENT-001)', () => {
  describe.each(LABEL_FIELDS)('%s.%s', (_name, dto, field) => {
    it.each([
      'Aunt',
      'Grandmother',
      'Mama mdogo',
      'Shangazi',
      'عمة',
      'አክስት',
      'Guardian (church)',
    ])(
      'accepts the configurable family label %p (never an English-only enum)',
      async (label) => {
        expect(await errorsFor(dto, field, label)).not.toContain(
          'isFamilyLabel',
        );
      },
    );

    it('treats an empty string like an omitted optional field', async () => {
      expect(await errorsFor(dto, field, '')).not.toContain('isFamilyLabel');
    });

    it('rejects blank, over-long or control-character labels', async () => {
      expect(await errorsFor(dto, field, '   ')).toContain('isFamilyLabel');
      expect(await errorsFor(dto, field, 'x'.repeat(41))).toContain(
        'isFamilyLabel',
      );
      expect(await errorsFor(dto, field, 'Aunt\u0007')).toContain(
        'isFamilyLabel',
      );
    });
  });

  describe('CreateGuardianDto.address', () => {
    it.each([
      'Plot 12, behind the market, Gulu',
      'P.O. Box 44\nKisumu',
      'Near the mosque\r\nKano',
      'منزل ١٢، شارع النيل\nالخرطوم',
      'Single line without a postcode or street number',
    ])('accepts the non-Western free-form address %p', async (address) => {
      expect(
        await errorsFor(CreateGuardianDto, 'address', address),
      ).not.toContain('isFreeFormAddress');
    });

    it('needs no postal_code', async () => {
      const instance = plainToInstance(CreateGuardianDto, {
        address: 'Plot 12\nGulu',
      });
      const errors = await validate(instance, { skipMissingProperties: true });
      expect(errors.find((e) => e.property === 'postal_code')).toBeUndefined();
    });

    it('rejects too many lines, a blank inner line, an over-long line or control characters', async () => {
      expect(
        await errorsFor(
          CreateGuardianDto,
          'address',
          Array(7).fill('line').join('\n'),
        ),
      ).toContain('isFreeFormAddress');
      expect(await errorsFor(CreateGuardianDto, 'address', 'a\n\nb')).toContain(
        'isFreeFormAddress',
      );
      expect(
        await errorsFor(CreateGuardianDto, 'address', 'y'.repeat(121)),
      ).toContain('isFreeFormAddress');
      expect(
        await errorsFor(CreateGuardianDto, 'address', 'Plot\u000012'),
      ).toContain('isFreeFormAddress');
    });

    it('splits CRLF, LF and CR line breaks', () => {
      expect(addressLines('a\r\nb\nc\rd')).toEqual(['a', 'b', 'c', 'd']);
    });
  });

  it('messages do not blame the user', async () => {
    const instance = plainToInstance(CreateGuardianDto, { address: 'a\n\nb' });
    const errors = await validate(instance, { skipMissingProperties: true });
    const msg =
      errors.find((e) => e.property === 'address')?.constraints
        ?.isFreeFormAddress ?? '';
    expect(msg).not.toMatch(/invalid|wrong|you /i);
  });
});
