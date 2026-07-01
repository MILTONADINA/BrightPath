import { validate } from 'class-validator';
import { plainToInstance } from 'class-transformer';
import {
  CreateActivityDto,
  CreateHouseDto,
  UpdateHouseDto,
  AwardHousePointsDto,
} from './activities.dto';

const VALID_UUID = '11111111-2222-4333-8444-555555555555';

describe('CreateActivityDto', () => {
  it('should pass with valid data', async () => {
    // R51-02: schema-aligned required fields (activity_name + activity_type).
    const dto = plainToInstance(CreateActivityDto, {
      activity_name: 'Chess Club',
      activity_type: 'club',
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });

  it('should fail without activity_name/activity_type', async () => {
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

// Guard: house color/motto/name must cap at their VarChar bounds
// (color VarChar(50), motto/name VarChar(255)) so an oversized value yields a
// 400 validation error instead of a Postgres 22001 -> generic 500.
describe('House DTO length caps', () => {
  async function props(dto: object): Promise<string[]> {
    const errors = await validate(dto);
    return errors.map((e) => e.property);
  }

  it('CreateHouseDto rejects color > 50 chars', async () => {
    const dto = plainToInstance(CreateHouseDto, {
      name: 'Eagle House',
      color: 'a'.repeat(51),
    });
    expect(await props(dto)).toContain('color');
  });

  it('CreateHouseDto accepts color at 50 chars', async () => {
    const dto = plainToInstance(CreateHouseDto, {
      name: 'Eagle House',
      color: 'a'.repeat(50),
    });
    expect(await props(dto)).not.toContain('color');
  });

  it('CreateHouseDto rejects motto > 255 chars', async () => {
    const dto = plainToInstance(CreateHouseDto, {
      name: 'Eagle House',
      motto: 'm'.repeat(256),
    });
    expect(await props(dto)).toContain('motto');
  });

  it('UpdateHouseDto rejects name/color/motto over their caps', async () => {
    const dto = plainToInstance(UpdateHouseDto, {
      name: 'n'.repeat(256),
      color: 'c'.repeat(51),
      motto: 'm'.repeat(256),
    });
    const p = await props(dto);
    expect(p).toEqual(expect.arrayContaining(['name', 'color', 'motto']));
  });

  it('UpdateHouseDto accepts values at their caps', async () => {
    const dto = plainToInstance(UpdateHouseDto, {
      name: 'n'.repeat(255),
      color: 'c'.repeat(50),
      motto: 'm'.repeat(255),
    });
    expect(await props(dto)).toHaveLength(0);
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
      activity_name: 'Chess Club',
      activity_type: 'club',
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

  it('does not flag a valid coordinator uuid alongside bounded participants', async () => {
    const dto = plainToInstance(CreateActivityDto, {
      activity_name: 'Chess Club',
      activity_type: 'club',
      max_participants: 25,
      coordinator_id: VALID_UUID,
    });
    const errors = await validate(dto);
    expect(errors).toHaveLength(0);
  });
});
