/**
 * Feature 79 FR-001 (group g2, modules i..z): request DTOs are bounded and
 * validated at the backend. Oversized strings and arrays are rejected by
 * class-validator before any domain logic; in-bound values still pass.
 */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateClubDto, AppointPrefectDto } from './institution.dto';
import { CreateTradeDto, UpdatePartnerDto } from '../../tvet/dto/tvet.dto';
import { CreateStudentDto } from '../../students/dto/create-student.dto';
import { GetParentsByIdsDto } from '../../teacher/dto/get-parents-by-ids.dto';
// Feature 65 retired lms/dto/submit-assignment.dto (legacy free-text submit);
// the bounded free-text submission body is now CreateSubmissionDto.text_content.
import { CreateSubmissionDto } from '../../assignments/dto/create-submission.dto';
import { SearchAuditLogsDto } from '../../platform/dto/search-audit-logs.dto';

async function errorsOn<T extends object>(
  cls: new () => T,
  body: object,
  field: string,
) {
  const errors = await validate(plainToInstance(cls, body) as object);
  return errors.filter((e) => e.property === field);
}

describe('FR-001 bounded DTOs (institution..users)', () => {
  it('rejects a club name over 255 characters and accepts 255', async () => {
    expect(
      await errorsOn(CreateClubDto, { name: 'x'.repeat(256) }, 'name'),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(CreateClubDto, { name: 'x'.repeat(255) }, 'name'),
    ).toHaveLength(0);
  });

  it('rejects more than 100 prefect responsibilities and over-long items', async () => {
    const base = {
      student_id: '00000000-0000-4000-8000-000000000001',
      position: 'Head',
    };
    const tooMany = Array.from({ length: 101 }, () => 'duty');
    expect(
      await errorsOn(
        AppointPrefectDto,
        { ...base, responsibilities: tooMany },
        'responsibilities',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(
        AppointPrefectDto,
        { ...base, responsibilities: ['x'.repeat(256)] },
        'responsibilities',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(
        AppointPrefectDto,
        { ...base, responsibilities: ['duty'] },
        'responsibilities',
      ),
    ).toHaveLength(0);
  });

  it('caps TVET trade codes at the sibling 50-character code bound', async () => {
    expect(
      await errorsOn(
        CreateTradeDto,
        { name: 'Welding', code: 'C'.repeat(51) },
        'code',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(CreateTradeDto, { name: 'Welding', code: 'WLD' }, 'code'),
    ).toHaveLength(0);
  });

  it('caps partner phone at the 20-character phone column bound', async () => {
    expect(
      await errorsOn(
        UpdatePartnerDto,
        { contact_phone: '1'.repeat(21) },
        'contact_phone',
      ),
    ).not.toHaveLength(0);
  });

  it('caps student medical free text at 2000 and phone at 20', async () => {
    expect(
      await errorsOn(
        CreateStudentDto,
        { known_allergies: 'a'.repeat(2001) },
        'known_allergies',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(
        CreateStudentDto,
        { phone: '+2547'.padEnd(21, '0') },
        'phone',
      ),
    ).not.toHaveLength(0);
  });

  it('caps id lists at 100 entries', async () => {
    const ids = Array.from({ length: 101 }, (_, i) => `id-${i}`);
    expect(await errorsOn(GetParentsByIdsDto, { ids }, 'ids')).not.toHaveLength(
      0,
    );
    expect(
      await errorsOn(GetParentsByIdsDto, { ids: ids.slice(0, 100) }, 'ids'),
    ).toHaveLength(0);
  });

  it('bounds LMS submission text and audit-log search filters', async () => {
    expect(
      await errorsOn(
        CreateSubmissionDto,
        { text_content: 's'.repeat(50_001) },
        'text_content',
      ),
    ).not.toHaveLength(0);
    expect(
      await errorsOn(SearchAuditLogsDto, { search: 'q'.repeat(256) }, 'search'),
    ).not.toHaveLength(0);
  });
});
