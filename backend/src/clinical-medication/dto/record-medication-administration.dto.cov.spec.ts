import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import {
  MedicationSafetyCheckDto,
  RecordMedicationAdministrationDto,
} from './record-medication-administration.dto';

describe('medication administration checks', () => {
  it('builds each nested safety check', () => {
    const dto = plainToInstance(RecordMedicationAdministrationDto, {
      checks: [{ code: 'dose' }],
    });
    expect(dto.checks[0]).toBeInstanceOf(MedicationSafetyCheckDto);
  });
});
