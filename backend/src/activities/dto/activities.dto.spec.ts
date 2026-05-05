import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import { CreateActivityDto, CreateHouseDto } from './activities.dto';

describe('CreateActivityDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateActivityDto, { name: 'Chess Club' });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without name', async () => {
    const dto = plainToInstance(CreateActivityDto, {});
    const errors = await validate(dto);
    expect(errors.length).toBeGreaterThan(0);
  });
});

describe('CreateHouseDto', () => {
  it('should pass with valid data', async () => {
    const dto = plainToInstance(CreateHouseDto, {
      name: 'Eagle House',
      color: 'blue',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should validate RecordSessionAttendanceDto', async () => {
    const { plainToInstance } = require('class-transformer');
    const { validate } = require('class-validator');
    const { RecordSessionAttendanceDto } = require('./activities.dto');
    const dto = plainToInstance(RecordSessionAttendanceDto, { attendees: [] });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
