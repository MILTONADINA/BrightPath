import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateActivityDto,
  CreateHouseDto,
  AwardHousePointsDto,
} from './activities.dto';

const VALID_UUID = '11111111-2222-4333-8444-555555555555';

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

// R8-26: house-points award/deduct must carry an upper bound so a teacher
// cannot award 1e308 points and corrupt the leaderboard sum.
describe('AwardHousePointsDto.points bounds (R8-26)', () => {
  async function pointErrors(value: unknown) {
    const dto = plainToInstance(AwardHousePointsDto, {
      points: value,
      reason: 'Sports day win',
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'points');
  }

  it('accepts a normal award', async () => {
    expect(await pointErrors(10)).toBe(false);
  });

  it('rejects 0 points (must be at least 1)', async () => {
    expect(await pointErrors(0)).toBe(true);
  });

  it('rejects an award above the 10,000 cap', async () => {
    expect(await pointErrors(10_001)).toBe(true);
  });

  it('rejects an absurd 1e308 award', async () => {
    expect(await pointErrors(1e308)).toBe(true);
  });

  it('accepts the boundary value of exactly 10,000', async () => {
    expect(await pointErrors(10_000)).toBe(false);
  });
});

// Sibling sweep: CreateActivityDto.max_participants must also be bounded.
describe('CreateActivityDto.max_participants bounds (R8-26 sweep)', () => {
  async function maxErrors(value: unknown) {
    const dto = plainToInstance(CreateActivityDto, {
      name: 'Chess Club',
      max_participants: value,
    });
    const errors = await validate(dto);
    return errors.some((e) => e.property === 'max_participants');
  }

  it('accepts a sensible cap', async () => {
    expect(await maxErrors(30)).toBe(false);
  });

  it('rejects 0 participants', async () => {
    expect(await maxErrors(0)).toBe(true);
  });

  it('rejects above the 100,000 ceiling', async () => {
    expect(await maxErrors(100_001)).toBe(true);
  });

  it('does not flag a valid uuid patron alongside bounded participants', async () => {
    const dto = plainToInstance(CreateActivityDto, {
      name: 'Chess Club',
      max_participants: 25,
      patron_id: VALID_UUID,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
